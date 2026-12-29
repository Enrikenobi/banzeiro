import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { hasDb, query } from "./db";
import { forecast } from "./forecast";
import type { Oni } from "./oni";
import { outlook } from "./outlook";
import { buildSeries, despike, toDay, type Series } from "./series";
import { STATIONS, type Station } from "./stations";
import type { Hour, Kind } from "./weather";

const EMPTY: Series = { start: 0, v: [] };

/** Leitura direta do banco, sem cache entre requisições. Usada logo após a coleta (alertas e registro de previsões). */
export async function fetchSeries(code: string): Promise<Series> {
  if (!hasDb()) return EMPTY;
  const [r] = await query<{ txt: string | null }>(
    `SELECT string_agg(day::text || ':' || round(level_cm)::text, ',' ORDER BY day) AS txt FROM daily_levels
     WHERE station_code = $1 AND day >= $2::date`, [code, STATIONS.find((s) => s.code === code)?.since ?? "1900-01-01"]);
  if (!r?.txt) return EMPTY;
  return despike(buildSeries(r.txt.split(",").map((x) => { const [day, cm] = x.split(":"); return { day, cm: Number(cm) }; })));
}

const cachedSeries = unstable_cache(fetchSeries, ["series"], { revalidate: 900, tags: ["series"] });

export const getSeries = cache(async (code: string): Promise<Series> => {
  if (!hasDb()) return EMPTY;
  return cachedSeries(code);
});

export type StationSummary = { code: string; first: number | null; last: number | null; days: number };

const cachedSummaries = unstable_cache(async (): Promise<StationSummary[]> => {
  const rows = await query<{ code: string; first: string | null; last: string | null; days: number }>(
    `SELECT s.code, min(d.day)::text AS first, max(d.day)::text AS last, count(d.day)::int AS days
     FROM unnest($1::text[], $2::date[]) AS s(code, since)
     LEFT JOIN daily_levels d ON d.station_code = s.code AND d.day >= s.since
     GROUP BY s.code`,
    [STATIONS.map((s) => s.code), STATIONS.map((s) => s.since ?? "1900-01-01")],
  );
  return rows.map((r) => ({ code: r.code, first: r.first ? toDay(r.first) : null, last: r.last ? toDay(r.last) : null, days: Number(r.days) }));
}, ["station-summaries"], { revalidate: 900, tags: ["series"] });

/** Resumo leve por estação (primeiro dia, último dia e total), sem carregar o histórico inteiro. */
export const getStationSummaries = cache(async (): Promise<Map<string, StationSummary>> => {
  if (!hasDb()) return new Map();
  return new Map((await cachedSummaries()).map((r) => [r.code, r]));
});

/** A estação e, depois dela, as que ficam rio acima, da mais perto à mais longe. */
const withUpstream = async (station: Station) => {
  const up = STATIONS.filter((s) => station.upstream?.includes(s.slug)).sort((a, b) => station.upstream!.indexOf(a.slug) - station.upstream!.indexOf(b.slug));
  const [own, ...rest] = await getAll([station, ...up]);
  return [station, own.series, rest] as const;
};
export const getForecast = cache(async (station: Station) => (station.dammed ? null : forecast(...(await withUpstream(station)))));

const cachedOni = unstable_cache(async (): Promise<[number, number][]> => {
  const rows = await query<{ month: number; value: number }>(`SELECT month, value FROM oni`);
  return rows.map((r) => [Number(r.month), Number(r.value)]);
}, ["oni"], { revalidate: 3600, tags: ["oni"] });

const getOni = cache(async (): Promise<Oni> => {
  if (!hasDb()) return new Map();
  return new Map(await cachedOni());
});
export const getOutlook = cache(async (station: Station) => {
  if (station.dammed) return null;
  const [args, oni] = await Promise.all([withUpstream(station), getOni()]);
  return outlook(...args, oni);
});

/** Horas da previsão do tempo, das últimas 24 h em diante. Uma falha aqui não derruba a página: ela só sai sem o tempo. */
export const getWeather = cache(async (): Promise<Hour[]> => {
  if (!hasDb()) return [];
  try {
    const rows = await query<Record<string, string | number>>(`SELECT round(extract(epoch FROM at) / 3600)::int AS at, span, temp, lo, hi, rain, kind FROM weather WHERE at > now() - interval '24 hours' AND updated_at > now() - interval '2 days' ORDER BY at`);
    return rows.map((r) => ({ at: Number(r.at), span: Number(r.span), temp: Number(r.temp), lo: Number(r.lo), hi: Number(r.hi), rain: Number(r.rain), kind: r.kind as Kind }));
  } catch (e) { console.error("tempo", e); return []; }
});

export type Reading = { at: string; cm: number };

/** Última leitura automática com hora, por estação, desde que seja do dia mais recente da série. */
export const getLatestReadings = cache(async (): Promise<Record<string, Reading>> => {
  if (!hasDb()) return {};
  const rows = await query<{ station_code: string; at: Date | string; cm: number }>(
    `SELECT DISTINCT ON (station_code) station_code, measured_at AS at, level_cm AS cm FROM readings ORDER BY station_code, measured_at DESC`);
  return Object.fromEntries(rows.map((r) => [r.station_code, { at: new Date(r.at).toISOString(), cm: Number(r.cm) }]));
});

export const getAll = async (list: Station[] = STATIONS) =>
  Promise.all(list.map(async (station) => ({ station, series: await getSeries(station.code) })));
