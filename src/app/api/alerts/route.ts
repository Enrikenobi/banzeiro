import { dicts, isLang } from "@/i18n";
import { fill } from "@/i18n/format";
import { parseRules } from "@/lib/alerts";
import { query } from "@/lib/db";
import { parseSub, publicKey, replaceCustomRules, send } from "@/lib/push";
import { allowRequest, clientIp, sameOrigin } from "@/lib/rateLimit";
import { stationBySlug } from "@/lib/stations";
import { claimOwner, moveOwner } from "@/lib/watch";

export const dynamic = "force-dynamic";
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: { "Cache-Control": "no-store" } });
const read = async (req: Request) => { const t = await req.text(); if (t.length > 8000) return null; try { return JSON.parse(t); } catch { return null; } };

/** Chave pública para o navegador criar a inscrição. */
export async function GET() {
  try { return json({ key: await publicKey() }); }
  catch (e) { console.error(e); return json({ error: "Indisponível" }, 503); }
}

/** Liga ou muda os alertas de um aparelho. Inscrição nova só é guardada se a notificação de boas-vindas for aceita. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Origem inválida" }, 403);
  if (!allowRequest(`alerts-post:${clientIp(req)}`, 12, 10 * 60_000)) return json({ error: "Muitas tentativas" }, 429);
  const b = await read(req);
  const sub = parseSub(b?.subscription);
  const stations = [...new Set(Array.isArray(b?.stations) ? b.stations : [])].flatMap((s) => (typeof s === "string" ? stationBySlug(s) ?? [] : []));
  const rules = parseRules(b?.rules);
  if (!sub || (!stations.length && !rules.length) || !isLang(String(b?.lang))) return json({ error: "Pedido inválido" }, 400);
  const lang = b.lang as keyof typeof dicts, slugs = stations.map((s) => s.slug);
  try {
    const old = await query(`UPDATE push_subs SET lang = $4, stations = $5::text[] WHERE endpoint = $1 AND p256dh = $2 AND auth = $3 RETURNING 1`, [sub.endpoint, sub.p256dh, sub.auth, lang, slugs]);
    if (old.length) {
      await replaceCustomRules(sub.endpoint, rules);
      return json({ ok: true });
    }
    if (!allowRequest(`alerts-welcome:${sub.endpoint}`, 3, 15 * 60_000)) return json({ error: "Muitas tentativas" }, 429);
    const t = dicts[lang].alerts.push;
    const allNames = [...new Set([...stations.map((s) => s.name), ...rules.flatMap((r) => stationBySlug(r.slug)?.name ?? [])])];
    const names = new Intl.ListFormat(lang, { type: "conjunction" }).format(allNames);
    const r = await send(sub, { title: t.welcomeT, body: fill(t.welcome, { s: names }), url: `/${lang}/alertas`, tag: "alertas" });
    if (r !== "ok") return json({ error: "O navegador recusou a notificação" }, 502);
    await query(
      `INSERT INTO push_subs (endpoint, p256dh, auth, lang, stations, last_alert) VALUES ($1, $2, $3, $4, $5::text[], (SELECT coalesce(max(id), 0) FROM alerts))
       ON CONFLICT (endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, lang = EXCLUDED.lang, stations = EXCLUDED.stations`,
      [sub.endpoint, sub.p256dh, sub.auth, lang, slugs]);
    await replaceCustomRules(sub.endpoint, rules);
    if (typeof b.previous === "string" && b.previous !== sub.endpoint) {
      await moveOwner(b.previous, sub.endpoint);
      await query(`DELETE FROM push_subs WHERE endpoint = $1`, [b.previous]);
    }
    return json({ ok: true });
  } catch (e) { console.error(e); return json({ error: "Falha ao guardar" }, 500); }
}

/** Marca este aparelho, já inscrito, como o que recebe os avisos de falha da coleta. O código vale uma vez. */
export async function PUT(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Origem inválida" }, 403);
  if (!allowRequest(`alerts-put:${clientIp(req)}`, 5, 15 * 60_000)) return json({ error: "Muitas tentativas" }, 429);
  const b = await read(req);
  const sub = parseSub(b?.subscription);
  if (!sub || typeof b?.code !== "string") return json({ error: "Pedido inválido" }, 400);
  try {
    if (!(await claimOwner(b.code, sub.endpoint))) return json({ error: "Código inválido" }, 403);
    await send(sub, { title: "Aviso da coleta ligado", body: "Este aparelho recebe um aviso se a coleta de cotas falhar.", url: "/pt/sobre", tag: "coleta" });
    return json({ ok: true });
  } catch (e) { console.error(e); return json({ error: "Falha ao guardar" }, 500); }
}

/** Desliga e apaga a inscrição. O endereço é secreto do aparelho, então basta ele. */
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Origem inválida" }, 403);
  const endpoint = (await read(req))?.endpoint;
  if (typeof endpoint !== "string") return json({ error: "Pedido inválido" }, 400);
  try { await query(`DELETE FROM push_subs WHERE endpoint = $1`, [endpoint]); return json({ ok: true }); }
  catch (e) { console.error(e); return json({ error: "Falha ao apagar" }, 500); }
}
