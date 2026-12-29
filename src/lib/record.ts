import "server-only";
import { fetchSeries } from "./data";
import { query } from "./db";
import { forecast, MAX_LAG, rowsToLog } from "./forecast";
import { todayBr } from "./late";
import { at, isoDay, lastDay, toDay, type Series } from "./series";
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
    if (!st || st.dammed) continue;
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
export type SavedForecast = { day: string; h: number; base: number; cm: number; lo: number; hi: number };

/** Conferência sobre a série já filtrada por despike, ignorando o dia de hoje e picos isolados do sensor. */
export function scoreForecasts(rows: SavedForecast[], series: Series, today = todayBr()): { since: number; scores: Score[] } | null {
  if (!rows.length) return null;
  let since = Infinity;
  const byH = new Map<number, { n: number; err: number; naive: number; inside: number }>();
  for (const r of rows) {
    const made = toDay(r.day);
    if (made < since) since = made;
    const target = made + r.h;
    if (target >= today) continue;
    const real = at(series, target);
    if (real === null) continue;
    const acc = byH.get(r.h) ?? { n: 0, err: 0, naive: 0, inside: 0 };
    acc.n++;
    acc.err += Math.abs(real - r.cm);
    acc.naive += Math.abs(real - r.base);
    if (real >= r.lo && real <= r.hi) acc.inside++;
    byH.set(r.h, acc);
  }
  const scores = [...byH.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([h, a]) => ({ h, n: a.n, err: a.err / a.n, naive: a.naive / a.n, inside: a.inside }));
  return { since, scores };
}

/** Desde quando as previsões são guardadas e, por prazo, como elas se saíram nos dias que já passaram (com despike). */
export async function getRecord(code: string, series?: Series | Promise<Series>): Promise<{ since: number; scores: Score[] } | null> {
  const [rows, s] = await Promise.all([
    query<{ day: string; h: number; base: number; cm: number; lo: number; hi: number }>(
      `SELECT made_day::text AS day, horizon AS h, base_cm AS base, cm, lo, hi FROM forecasts WHERE station_code = $1 ORDER BY made_day, horizon`, [code]),
    series ? Promise.resolve(series) : fetchSeries(code),
  ]);
  return scoreForecasts(rows.map((r) => ({ day: r.day, h: Number(r.h), base: Number(r.base), cm: Number(r.cm), lo: Number(r.lo), hi: Number(r.hi) })), s);
}
