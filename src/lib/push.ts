import { generateVAPIDKeys, sendNotification } from "web-push";
import { dicts, isLang, type Lang } from "@/i18n";
import { fill, formatter } from "@/i18n/format";
import { evaluate, type Alert, type Kind } from "./alerts";
import { getSeries } from "./data";
import { query } from "./db";
import { toDay } from "./series";
import { STATIONS, type Station } from "./stations";

export type Sub = { endpoint: string; p256dh: string; auth: string };
const SITE = "https://banzeiro-am.vercel.app";

/** Só os serviços de notificação dos navegadores: o servidor nunca chama um endereço qualquer. */
const HOSTS = /^(fcm\.googleapis\.com|android\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/;

export function parseSub(x: unknown): Sub | null {
  const s = x as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  const { endpoint } = s ?? {}, { p256dh, auth } = s?.keys ?? {};
  if (typeof endpoint !== "string" || endpoint.length > 1000 || typeof p256dh !== "string" || typeof auth !== "string") return null;
  if (!/^[\w-]{80,100}=*$/.test(p256dh) || !/^[\w-]{20,30}=*$/.test(auth)) return null;
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && !u.username && HOSTS.test(u.hostname) ? { endpoint, p256dh, auth } : null;
  } catch { return null; }
}

/** Par de chaves do site, criado na primeira vez e guardado no banco. */
async function keys(): Promise<{ publicKey: string; privateKey: string }> {
  const read = () => query<{ value: string }>(`SELECT value FROM app_keys WHERE name = 'vapid'`);
  let [row] = await read();
  if (!row) {
    await query(`INSERT INTO app_keys (name, value) VALUES ('vapid', $1) ON CONFLICT DO NOTHING`, [JSON.stringify(generateVAPIDKeys())]);
    [row] = await read();
  }
  return JSON.parse(row.value);
}
export const publicKey = async () => (await keys()).publicKey;

type Message = { title: string; body: string; url: string; tag: string };

/** "gone": o aparelho cancelou a inscrição. */
export async function send(sub: Sub, msg: Message): Promise<"ok" | "gone" | "fail"> {
  try {
    await sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(msg),
      { vapidDetails: { subject: SITE, ...(await keys()) }, TTL: 86_400, urgency: "high", timeout: 15_000 });
    return "ok";
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) return "gone";
    console.error(`push: ${code ?? e}`);
    return "fail";
  }
}

export function message(lang: Lang, st: Station, a: Alert): Message {
  const t = dicts[lang].alerts, f = formatter(lang);
  const v = { s: st.name, cm: f.m(a.cm), v: f.diff(a.kind === "near" ? st.flood! - a.cm : (a.change ?? 0)), date: f.dayMonth(a.day), ref: f.m((a.kind === "severe" ? st.severeFlood : st.flood) ?? 0) };
  return { title: fill(t.push[a.kind], v), body: fill(a.kind === "rise" ? t.push.bodyRise : t.push.body, v), url: `/${lang}/previsao/${st.slug}`, tag: `${st.slug}-${a.kind}` };
}

export type Past = { slug: string; name: string } & Alert;
export async function recent(limit = 8): Promise<Past[]> {
  const rows = await query<{ station_code: string; kind: Kind; day: string; level_cm: number; change_cm: number | null }>(
    `SELECT station_code, kind, day::text AS day, level_cm, change_cm FROM alerts ORDER BY id DESC LIMIT $1`, [limit]);
  return rows.flatMap((r) => {
    const st = STATIONS.find((s) => s.code === r.station_code);
    return st ? [{ slug: st.slug, name: st.name, kind: r.kind, day: toDay(r.day), cm: Number(r.level_cm), change: r.change_cm === null ? null : Number(r.change_cm) }] : [];
  });
}

/** Avalia as regras com as cotas do banco. A mudança de estado e o aviso são gravados juntos, uma vez só. */
export async function checkAlerts() {
  const today = Math.floor((Date.now() - 4 * 3_600_000) / 86_400_000);
  const rows = await query<{ station_code: string; kind: Kind }>(`SELECT station_code, kind FROM alert_state`);
  for (const st of STATIONS) {
    const active = new Set(rows.filter((r) => r.station_code === st.code).map((r) => r.kind));
    const { fire, on, off } = evaluate(st, await getSeries(st.code), active, today);
    if (off.length) await query(`DELETE FROM alert_state WHERE station_code = $1 AND kind = ANY($2::text[])`, [st.code, off]);
    for (const a of fire)
      await query(
        `WITH s AS (INSERT INTO alert_state (station_code, kind) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING 1)
         INSERT INTO alerts (station_code, kind, day, level_cm, change_cm) SELECT $1, $2, date '1970-01-01' + $3::int, $4::real, $5::real FROM s`,
        [st.code, a.kind, a.day, a.cm, a.change]);
    const quiet = on.filter((k) => !fire.some((a) => a.kind === k));
    if (quiet.length) await query(`INSERT INTO alert_state (station_code, kind) SELECT $1, unnest($2::text[]) ON CONFLICT DO NOTHING`, [st.code, quiet]);
  }
}

/** Entrega os avisos das últimas 24 h a quem ainda não recebeu. O que sobrar fica para a próxima rodada. */
export async function deliver(budgetMs = 60_000): Promise<number> {
  const started = Date.now();
  const alerts = await query<{ id: number; station_code: string; kind: Kind; day: string; level_cm: number; change_cm: number | null }>(
    `SELECT id, station_code, kind, day::text AS day, level_cm, change_cm FROM alerts WHERE created_at > now() - interval '24 hours' ORDER BY id`);
  let sent = 0, firstFail = 0;
  const failed = new Set<string>();
  for (const a of alerts) {
    const st = STATIONS.find((s) => s.code === a.station_code);
    if (!st) continue;
    const alert: Alert = { kind: a.kind, day: toDay(a.day), cm: Number(a.level_cm), change: a.change_cm === null ? null : Number(a.change_cm) };
    while (Date.now() - started < budgetMs) {
      // Marca antes de enviar: duas rodadas ao mesmo tempo não repetem o aviso.
      const subs = await query<Sub & { lang: string; stations: string[] }>(
        `UPDATE push_subs SET last_alert = $1 WHERE endpoint IN (SELECT endpoint FROM push_subs WHERE last_alert < $1 LIMIT 100 FOR UPDATE SKIP LOCKED)
         RETURNING endpoint, p256dh, auth, lang, stations`, [a.id]);
      if (!subs.length) break;
      const out = await Promise.all(subs.filter((s) => s.stations.includes(st.slug)).map(async (s) => ({ s, r: await send(s, message(isLang(s.lang) ? s.lang : "pt", st, alert)) })));
      sent += out.filter((o) => o.r === "ok").length;
      for (const o of out) if (o.r === "fail") { failed.add(o.s.endpoint); firstFail ||= a.id; }
      const gone = out.filter((o) => o.r === "gone").map((o) => o.s.endpoint);
      if (gone.length) await query(`DELETE FROM push_subs WHERE endpoint = ANY($1::text[])`, [gone]);
    }
  }
  // Falha passageira: desfaz a marca para tentar de novo na próxima rodada.
  if (failed.size) await query(`UPDATE push_subs SET last_alert = $1 WHERE endpoint = ANY($2::text[])`, [firstFail - 1, [...failed]]);
  return sent;
}
