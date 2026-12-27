import { generateVAPIDKeys, sendNotification } from "web-push";
import { dicts, isLang, type Lang } from "@/i18n";
import { fill, formatter } from "@/i18n/format";
import { evaluate, evaluateCustom, type Alert, type CustomDir, type CustomRule, type Kind } from "./alerts";
import { fetchSeries } from "./data";
import { query } from "./db";
import { todayBr } from "./late";
import { toDay, type Series } from "./series";
import { SITE } from "./site";
import { STATIONS, stationBySlug, type Station } from "./stations";

export type Sub = { endpoint: string; p256dh: string; auth: string };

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
  const body = a.kind === "rise" ? t.push.bodyRise : a.kind === "drought" ? t.push.bodyDrought : t.push.body;
  return { title: fill(t.push[a.kind], v), body: fill(body, v), url: `/${lang}/previsao/${st.slug}`, tag: `${st.slug}-${a.kind}` };
}

export function customMessage(lang: Lang, st: Station, dir: CustomDir, targetCm: number, day: number, cm: number): Message {
  const t = dicts[lang].alerts, f = formatter(lang);
  const v = { s: st.name, cm: f.m(cm), ref: f.m(targetCm), date: f.dayMonth(day) };
  return {
    title: fill(dir === "above" ? t.push.customAbove : t.push.customBelow, v),
    body: fill(t.push.bodyCustom, v),
    url: `/${lang}/previsao/${st.slug}`,
    tag: `${st.slug}-custom-${dir}-${Math.round(targetCm)}`,
  };
}

let customTableReady = false;
/** Garante a tabela de alertas por cota personalizada mesmo em bancos já existentes antes desta versão. */
export async function ensureCustomTable() {
  if (customTableReady) return;
  await query(
    `CREATE TABLE IF NOT EXISTS custom_alerts (
      id serial PRIMARY KEY,
      endpoint text NOT NULL REFERENCES push_subs(endpoint) ON DELETE CASCADE,
      station_code text NOT NULL REFERENCES stations(code),
      dir text NOT NULL CHECK (dir IN ('above', 'below')),
      target_cm real NOT NULL,
      armed boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (endpoint, station_code, dir, target_cm)
    )`,
  );
  await query(`CREATE INDEX IF NOT EXISTS custom_alerts_station_idx ON custom_alerts (station_code)`);
  customTableReady = true;
}

/** Substitui as regras personalizadas de um aparelho, mantendo o estado "armed" das que não mudaram. */
export async function replaceCustomRules(endpoint: string, rules: CustomRule[]) {
  await ensureCustomTable();
  const prev = await query<{ station_code: string; dir: CustomDir; target_cm: number; armed: boolean }>(
    `SELECT station_code, dir, target_cm, armed FROM custom_alerts WHERE endpoint = $1`,
    [endpoint],
  );
  const prevArmed = new Map(prev.map((r) => [`${r.station_code}:${r.dir}:${Math.round(Number(r.target_cm))}`, Boolean(r.armed)]));
  await query(`DELETE FROM custom_alerts WHERE endpoint = $1`, [endpoint]);
  for (const r of rules) {
    const st = stationBySlug(r.slug);
    if (!st) continue;
    const armed = prevArmed.get(`${st.code}:${r.dir}:${r.cm}`) ?? true;
    await query(
      `INSERT INTO custom_alerts (endpoint, station_code, dir, target_cm, armed) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
      [endpoint, st.code, r.dir, r.cm, armed],
    );
  }
}

export type Past = { id: number; slug: string; name: string } & Alert;
export async function recent(limit = 8): Promise<Past[]> {
  const rows = await query<{ id: number; station_code: string; kind: Kind; day: string; level_cm: number; change_cm: number | null }>(
    `SELECT id, station_code, kind, day::text AS day, level_cm, change_cm FROM alerts ORDER BY id DESC LIMIT $1`, [limit]);
  return rows.flatMap((r) => {
    const st = STATIONS.find((s) => s.code === r.station_code);
    return st ? [{ id: Number(r.id), slug: st.slug, name: st.name, kind: r.kind, day: toDay(r.day), cm: Number(r.level_cm), change: r.change_cm === null ? null : Number(r.change_cm) }] : [];
  });
}

/** Avalia as regras com as cotas do banco. A mudança de estado e o aviso são gravados juntos, uma vez só. */
export async function checkAlerts() {
  const today = todayBr();
  const rows = await query<{ station_code: string; kind: Kind }>(`SELECT station_code, kind FROM alert_state`);
  for (const st of STATIONS) {
    const active = new Set(rows.filter((r) => r.station_code === st.code).map((r) => r.kind));
    const { fire, on, off } = evaluate(st, await fetchSeries(st.code), active, today);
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
export async function deliver(budgetMs = 60_000, push: typeof send = send): Promise<number> {
  const started = Date.now();
  const alerts = await query<{ id: number; station_code: string; kind: Kind; day: string; level_cm: number; change_cm: number | null }>(
    `SELECT id, station_code, kind, day::text AS day, level_cm, change_cm FROM alerts WHERE created_at > now() - interval '24 hours' ORDER BY id`);
  let sent = 0;
  // Guarda por aparelho qual foi o primeiro aviso que falhou, para não repetir avisos já entregues nem enviar os seguintes antes do retry.
  const failed = new Map<string, number>();
  for (const a of alerts) {
    const st = STATIONS.find((s) => s.code === a.station_code);
    if (!st) continue;
    const alertId = Number(a.id);
    const alert: Alert = { kind: a.kind, day: toDay(a.day), cm: Number(a.level_cm), change: a.change_cm === null ? null : Number(a.change_cm) };
    while (Date.now() - started < budgetMs) {
      // Marca antes de enviar: duas rodadas ao mesmo tempo não repetem o aviso.
      const subs = await query<Sub & { lang: string; stations: string[] }>(
        `UPDATE push_subs SET last_alert = $1
         WHERE endpoint IN (
           SELECT endpoint FROM push_subs
           WHERE last_alert < $1 AND $2 = ANY(stations) AND NOT (endpoint = ANY($3::text[]))
           LIMIT 100 FOR UPDATE SKIP LOCKED
         )
         RETURNING endpoint, p256dh, auth, lang, stations`,
        [alertId, st.slug, [...failed.keys()]],
      );
      if (!subs.length) break;
      const out = await Promise.all(subs.map(async (s) => ({ s, r: await push(s, message(isLang(s.lang) ? s.lang : "pt", st, alert)) })));
      sent += out.filter((o) => o.r === "ok").length;
      for (const o of out) if (o.r === "fail" && !failed.has(o.s.endpoint)) failed.set(o.s.endpoint, alertId);
      const gone = out.filter((o) => o.r === "gone").map((o) => o.s.endpoint);
      if (gone.length) await query(`DELETE FROM push_subs WHERE endpoint = ANY($1::text[])`, [gone]);
    }
  }
  // Falha passageira: volta a marca de cada aparelho individualmente para o aviso que falhou.
  if (failed.size) {
    await query(
      `UPDATE push_subs AS p SET last_alert = x.v
       FROM unnest($1::text[], $2::int[]) AS x(endpoint, v)
       WHERE p.endpoint = x.endpoint`,
      [[...failed.keys()], [...failed.values()].map((id) => id - 1)],
    );
  }
  const remain = budgetMs - (Date.now() - started);
  if (remain > 2000) sent += await deliverCustom(remain, push);
  return sent;
}

/** Avalia e entrega alertas por cota personalizada configurados em cada aparelho. */
export async function deliverCustom(budgetMs = 30_000, push: typeof send = send): Promise<number> {
  const started = Date.now();
  await ensureCustomTable();
  const rows = await query<{
    id: number; endpoint: string; p256dh: string; auth: string; lang: string;
    station_code: string; dir: CustomDir; target_cm: number; armed: boolean;
  }>(
    `SELECT c.id, c.endpoint, p.p256dh, p.auth, p.lang, c.station_code, c.dir, c.target_cm, c.armed
     FROM custom_alerts c JOIN push_subs p ON p.endpoint = c.endpoint
     ORDER BY c.station_code, c.id`,
  );
  if (!rows.length) return 0;
  const today = todayBr();
  const seriesCache = new Map<string, Series>();
  let sent = 0;
  const gone = new Set<string>();
  const rearmIds: number[] = [];
  for (const r of rows) {
    if (Date.now() - started >= budgetMs) break;
    if (gone.has(r.endpoint)) continue;
    const st = STATIONS.find((s) => s.code === r.station_code);
    if (!st) continue;
    let s = seriesCache.get(st.code);
    if (!s) { s = await fetchSeries(st.code); seriesCache.set(st.code, s); }
    const ev = evaluateCustom(s, { dir: r.dir, targetCm: Number(r.target_cm), armed: Boolean(r.armed) }, today);
    if (ev.action === "rearm") { rearmIds.push(Number(r.id)); continue; }
    if (ev.action !== "fire") continue;
    // Desarma atomicamente antes de enviar para evitar duplicidade entre rodadas concorrentes.
    const claimed = await query(`UPDATE custom_alerts SET armed = false WHERE id = $1 AND armed = true RETURNING id`, [Number(r.id)]);
    if (!claimed.length) continue;
    const res = await push(
      { endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth },
      customMessage(isLang(r.lang) ? r.lang : "pt", st, r.dir, Number(r.target_cm), ev.day, ev.cm),
    );
    if (res === "ok") sent++;
    else if (res === "gone") gone.add(r.endpoint);
    else await query(`UPDATE custom_alerts SET armed = true WHERE id = $1`, [Number(r.id)]);
  }
  if (rearmIds.length) await query(`UPDATE custom_alerts SET armed = true WHERE id = ANY($1::int[])`, [rearmIds]);
  if (gone.size) await query(`DELETE FROM push_subs WHERE endpoint = ANY($1::text[])`, [[...gone]]);
  return sent;
}
