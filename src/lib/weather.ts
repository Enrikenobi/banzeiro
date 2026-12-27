import { SITE } from "./site";

/** Previsão do tempo em Manaus, do instituto norueguês (MET Norway), com licença CC BY 4.0. */
const URL_MET = "https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=-3.12&lon=-60.02";

export type Kind = "clear" | "partly" | "cloudy" | "rain" | "storm";
/** "at" é a hora em horas desde 1970; "span", quantas horas a chuva cobre (1 nos primeiros dias, 6 depois). */
export type Hour = { at: number; span: number; temp: number; lo: number; hi: number; rain: number; kind: Kind };
export type Day = { day: number; lo: number; hi: number; rain: number; kind: Kind };

export function kindOf(symbol: string): Kind {
  if (symbol.includes("thunder")) return "storm";
  if (/rain|sleet|snow/.test(symbol)) return "rain";
  if (symbol.startsWith("partlycloudy")) return "partly";
  return symbol.startsWith("clearsky") || symbol.startsWith("fair") ? "clear" : "cloudy";
}

type Next = { summary?: { symbol_code?: string }; details?: { precipitation_amount?: number; air_temperature_max?: number; air_temperature_min?: number } };
type Step = { time: string; data: { instant: { details: { air_temperature?: number } }; next_1_hours?: Next; next_6_hours?: Next } };

export function parseWeather(body: unknown): Hour[] {
  const steps = (body as { properties?: { timeseries?: Step[] } })?.properties?.timeseries ?? [];
  const byHour = new Map<number, Hour>();
  for (const { time, data } of steps) {
    const next = data.next_1_hours ?? data.next_6_hours, temp = data.instant.details.air_temperature, symbol = next?.summary?.symbol_code;
    if (!next || !symbol || temp === undefined || temp < 5 || temp > 50) continue;
    const wide = !data.next_1_hours;
    const at = Math.round(Date.parse(time) / 3_600_000);
    if (!Number.isFinite(at)) continue;
    const prev = byHour.get(at);
    if (prev && prev.span <= (wide ? 6 : 1)) continue;
    byHour.set(at, { at, span: wide ? 6 : 1, temp, lo: Math.min(temp, (wide && next.details?.air_temperature_min) || temp), hi: Math.max(temp, (wide && next.details?.air_temperature_max) || temp), rain: next.details?.precipitation_amount ?? 0, kind: kindOf(symbol) });
  }
  if (byHour.size < 24) throw new Error("A previsão do MET Norway mudou de formato");
  return [...byHour.values()].sort((a, b) => a.at - b.at);
}

export async function fetchWeather() {
  // O serviço exige que cada site se identifique. Vai só o endereço do site: nada que leve a uma pessoa.
  const r = await fetch(URL_MET, { headers: { "User-Agent": `Banzeiro/1.0 ${SITE.replace("https://", "")}` }, signal: AbortSignal.timeout(15_000), cache: "no-store" });
  if (!r.ok) throw new Error(`MET Norway respondeu ${r.status}`);
  return parseWeather(await r.json());
}

/** Resumo por dia no horário de Manaus. Vale a chuva somada e, sem ela, o céu mais comum entre 6 h e 18 h. */
export function byDay(hours: Hour[], from: number, count: number): Day[] {
  return Array.from({ length: count }, (_, i) => from + i).flatMap((day): Day[] => {
    const own = hours.filter((h) => Math.floor((h.at - 4) / 24) === day);
    if (!own.length) return [];
    const rain = own.reduce((a, h) => a + h.rain, 0);
    const light = own.filter((h) => { const l = (((h.at - 4) % 24) + 24) % 24; return l >= 6 && l < 18; });
    const seen = (light.length ? light : own).map((h) => (h.kind === "rain" || h.kind === "storm" ? "cloudy" : h.kind));
    const common = (["cloudy", "partly", "clear"] as const).reduce((a, k) => (seen.filter((x) => x === k).length > seen.filter((x) => x === a).length ? k : a));
    const kind: Kind = rain < 1 ? common : own.some((h) => h.kind === "storm") ? "storm" : "rain";
    return [{ day, lo: Math.min(...own.map((h) => h.lo)), hi: Math.max(...own.map((h) => h.hi)), rain, kind }];
  });
}

/** A hora atual e a próxima chuva nas 12 horas seguintes. Chuvisco abaixo de 0,3 mm não conta. */
export function outlookNow(hours: Hour[], at: number): { now: Hour; next: number | null; wet: boolean } | null {
  const now = hours.find((h) => at >= h.at && at < h.at + h.span);
  if (!now) return null;
  const isWet = (h: Hour) => h.rain / h.span >= 0.3;
  const next = hours.find((h) => h.at > at && h.at <= at + 12 && isWet(h));
  return { now, wet: isWet(now), next: next?.at ?? null };
}
