import "server-only";
import { cache } from "react";
import { hasDb, query } from "./db";
import { forecast } from "./forecast";
import { buildSeries, despike, type Series } from "./series";
import { STATIONS, type Station } from "./stations";

const EMPTY: Series = { start: 0, v: [] };

export const getSeries = cache(async (code: string): Promise<Series> => {
  if (!hasDb()) return EMPTY;
  const [r] = await query<{ txt: string | null }>(
    `SELECT string_agg(day::text || ':' || round(level_cm)::text, ',' ORDER BY day) AS txt FROM daily_levels
     WHERE station_code = $1 AND day >= $2::date`, [code, STATIONS.find((s) => s.code === code)?.since ?? "1900-01-01"]);
  if (!r?.txt) return EMPTY;
  return despike(buildSeries(r.txt.split(",").map((x) => { const [day, cm] = x.split(":"); return { day, cm: Number(cm) }; })));
});

/** Previsão da estação com as leituras das que ficam rio acima. */
export const getForecast = cache(async (station: Station) => {
  const up = STATIONS.filter((s) => station.upstream?.includes(s.slug)).sort((a, b) => station.upstream!.indexOf(a.slug) - station.upstream!.indexOf(b.slug));
  const [own, ...rest] = await getAll([station, ...up]);
  return forecast(station, own.series, rest);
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
