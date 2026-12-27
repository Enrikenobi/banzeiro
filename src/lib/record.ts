import "server-only";
import { fetchSeries } from "./data";
import { query } from "./db";
import { forecast, MAX_LAG, rowsToLog } from "./forecast";
import { isoDay, lastDay, toDay, type Series } from "./series";
import { STATIONS } from "./stations";

const KEY = (code: string) => `forecast:${code}`;

/**
 * Guarda a primeira previsão de cada dia, por estação. Ela não é refeita depois: é a que o site mostrou.
 * Só calcula quando chega um dia novo de leitura.
 */
export async function logForecasts(): Promise<number> {
  const rows = await query<{ code: string; day: string }>(
    `SELECT d.station_code AS code, max(d.day)::text AS day FROM daily_levels d
     LEFT JOIN sync_jobs j ON j.key = 'forecast:' || d.station_code
     GROUP BY d.station_code, j.cursor_day
     HAVING max(d.day) > coalesce(j.cursor_day, '1900-01-01') AND max(d.day) >= (now() AT TIME ZONE 'America/Sao_Paulo')::date - $1::int`, [MAX_LAG]);
  const loaded = new Map<string, Promise<Series>>();
  const load = (code: string) => { let s = loaded.get(code); if (!s) loaded.set(code, (s = fetchSeries(code))); return s; };
  let saved = 0;
  for (const { code } of rows) {
    const st = STATIONS.find((s) => s.code === code);
    if (!st) continue;
    const s = await load(code);
    const up = await Promise.all((st.upstream ?? []).map(async (slug) => { const u = STATIONS.find((x) => x.slug === slug)!; return { station: u, series: await load(u.code) }; }));
    const fc = forecast(st, s, up);
    if (fc) {
      const r = rowsToLog(fc);
      saved += (await query(
        `INSERT INTO forecasts (station_code, made_day, horizon, base_cm, cm, lo, hi)
         SELECT $1, $2::date, * FROM unnest($3::int[], $4::real[], $5::real[], $6::real[], $7::real[]) ON CONFLICT DO NOTHING RETURNING 1`,
        [code, isoDay(fc.day), r.map((x) => x.horizon), r.map((x) => x.base), r.map((x) => x.cm), r.map((x) => x.lo), r.map((x) => x.hi)])).length;
    }
    if (s.v.length) await query(`INSERT INTO sync_jobs (key, cursor_day) VALUES ($1, $2::date) ON CONFLICT (key) DO UPDATE SET cursor_day = EXCLUDED.cursor_day`, [KEY(code), isoDay(lastDay(s))]);
  }
  return saved;
}

export type Score = { h: number; n: number; err: number; naive: number; inside: number };
/** Desde quando as previsões são guardadas e, por prazo, como elas se saíram nos dias que já passaram. */
export async function getRecord(code: string): Promise<{ since: number; scores: Score[] } | null> {
  // O dia de hoje fica de fora: a cota dele ainda pode mudar.
  const [[first], rows] = await Promise.all([
    query<{ day: string | null }>(`SELECT min(made_day)::text AS day FROM forecasts WHERE station_code = $1`, [code]),
    query<Record<"h" | "n" | "err" | "naive" | "inside", string | number>>(
      `SELECT f.horizon AS h, count(*) AS n, avg(abs(d.level_cm - f.cm)) AS err, avg(abs(d.level_cm - f.base_cm)) AS naive,
              count(*) FILTER (WHERE d.level_cm BETWEEN f.lo AND f.hi) AS inside
       FROM forecasts f JOIN daily_levels d ON d.station_code = f.station_code AND d.day = f.made_day + f.horizon
       WHERE f.station_code = $1 AND d.day < (now() AT TIME ZONE 'America/Sao_Paulo')::date GROUP BY f.horizon ORDER BY f.horizon`, [code]),
  ]);
  if (!first?.day) return null;
  return { since: toDay(first.day), scores: rows.map((r) => ({ h: Number(r.h), n: Number(r.n), err: Number(r.err), naive: Number(r.naive), inside: Number(r.inside) })) };
}
