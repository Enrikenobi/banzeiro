import { quantile, yearly } from "./analysis";
import { at, lastDay, near, type Series } from "./series";
import { stationBySlug, type Station } from "./stations";

/** near: faltam 50 cm para a inundação. rise: subida rápida em 7 dias. drought: entre as 10% piores secas. */
export type Kind = "near" | "flood" | "severe" | "rise" | "drought";
export type Alert = { kind: Kind; day: number; cm: number; change: number | null };
export type CustomDir = "above" | "below";
export type CustomRule = { slug: string; dir: CustomDir; cm: number };

export const MAX_CUSTOM_RULES = 10;
export const NEAR = 50;
/** Depois de avisar, só volta a avisar se o rio baixar isto da referência. */
const REARM = 30;
/** Leitura mais velha que isto não gera aviso: já não é novidade. */
const FRESH_DAYS = 4;

export const levels = (s: Station): [Kind, number][] => [
  ...(s.flood ? [["near", s.flood - NEAR], ["flood", s.flood]] as [Kind, number][] : []),
  ...(s.severeFlood ? [["severe", s.severeFlood]] as [Kind, number][] : []),
];

/**
 * Subida em 7 dias que só 1% das semanas da estação superou. Testado no histórico:
 * dá menos de um aviso por ano em cada estação.
 */
export function riseLimit(s: Series): number | null {
  const up: number[] = [];
  s.v.forEach((x, i) => { const y = s.v[i - 7]; if (x !== null && y != null) up.push(x - y); });
  return up.length < 3650 ? null : Math.round(quantile(up.sort((a, b) => a - b), 0.99));
}

/**
 * Cota que separa as 10% piores mínimas anuais já medidas na estação (só anos completos).
 * Exige ao menos 10 anos completos de medição.
 */
export function droughtLimit(s: Series): number | null {
  const mins = yearly(s).filter((y) => y.complete).map((y) => y.min).sort((a, b) => a - b);
  return mins.length < 10 ? null : Math.round(quantile(mins, 0.1));
}

/** Compara a última cota com as regras. `active` são os avisos já dados e ainda valendo. */
export function evaluate(st: Station, s: Series, active: Set<Kind>, today: number): { fire: Alert[]; on: Kind[]; off: Kind[] } {
  if (st.dammed) return { fire: [], on: [], off: [] };
  const none = { fire: [], on: [], off: [] };
  const day = lastDay(s), cm = at(s, day);
  if (cm === null || today - day > FRESH_DAYS) return none;
  let gap = 1;
  while (gap <= 8 && at(s, day - gap) === null) gap++;
  const prev = at(s, day - gap);
  // Um salto grande demais costuma ser defeito do sensor. Espera a leitura seguinte confirmar.
  if (prev === null || Math.abs(cm - prev) > 75 * gap) return none;
  const before = near(s, day - 7, 1), change = before === null ? null : cm - before;
  const on: Kind[] = [], off: Kind[] = [];
  for (const [kind, ref] of levels(st)) {
    if (cm >= ref && prev >= ref - 40 * gap && !active.has(kind)) on.push(kind);
    else if (cm < ref - REARM && active.has(kind)) off.push(kind);
  }
  const fire: Alert[] = on.length ? [{ kind: on[on.length - 1], day, cm, change }] : [];
  const limit = riseLimit(s);
  if (limit !== null && change !== null) {
    const p7 = near(s, day - gap - 7, 1), prevChange = p7 === null ? null : prev - p7;
    if (!active.has("rise") && change >= limit && (st.weekly || (prevChange !== null && prevChange >= 0.8 * limit))) {
      on.push("rise");
      fire.push({ kind: "rise", day, cm, change });
    } else if (active.has("rise") && change < 0.6 * limit) off.push("rise");
  }
  const drought = droughtLimit(s);
  if (drought !== null) {
    if (cm <= drought && prev <= drought + 40 * gap && !active.has("drought")) {
      on.push("drought");
      fire.push({ kind: "drought", day, cm, change });
    } else if (cm > drought + REARM && active.has("drought")) off.push("drought");
  }
  return { fire, on, off };
}

/** Valida e deduplica limiares personalizados enviados pelo navegador (até 10 por aparelho). */
export function parseRules(raw: unknown): CustomRule[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>(), out: CustomRule[] = [];
  for (const x of raw) {
    if (!x || typeof x !== "object") continue;
    const { slug, dir, cm } = x as { slug?: unknown; dir?: unknown; cm?: unknown };
    if (typeof slug !== "string" || !stationBySlug(slug)) continue;
    if (dir !== "above" && dir !== "below") continue;
    if (typeof cm !== "number" || !Number.isFinite(cm) || cm < -500 || cm > 4000) continue;
    const rounded = Math.round(cm);
    const key = `${slug}:${dir}:${rounded}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ slug, dir, cm: rounded });
    if (out.length >= MAX_CUSTOM_RULES) break;
  }
  return out;
}

/** Avalia uma regra personalizada com confirmação na leitura anterior e histerese de 30 cm. */
export function evaluateCustom(s: Series, rule: { dir: CustomDir; targetCm: number; armed: boolean }, today: number): { action: "fire" | "rearm" | "keep"; day: number; cm: number } {
  const day = lastDay(s), cm = at(s, day);
  if (cm === null || today - day > FRESH_DAYS) return { action: "keep", day, cm: cm ?? 0 };
  let gap = 1;
  while (gap <= 8 && at(s, day - gap) === null) gap++;
  const prev = at(s, day - gap);
  if (prev === null || Math.abs(cm - prev) > 75 * gap) return { action: "keep", day, cm };
  if (rule.dir === "above") {
    if (rule.armed && cm >= rule.targetCm && prev >= rule.targetCm - 40 * gap) return { action: "fire", day, cm };
    if (!rule.armed && cm < rule.targetCm - REARM) return { action: "rearm", day, cm };
  } else {
    if (rule.armed && cm <= rule.targetCm && prev <= rule.targetCm + 40 * gap) return { action: "fire", day, cm };
    if (!rule.armed && cm > rule.targetCm + REARM) return { action: "rearm", day, cm };
  }
  return { action: "keep", day, cm };
}
