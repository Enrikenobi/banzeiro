import { RateLimited, cleanReadings, dailyFromReadings, fetchHistory, fetchTelemetry, type DailyRow, type Reading } from "./ana";
import { query } from "./db";
import { isoDay, toDay } from "./series";
import { STATIONS, type Station } from "./stations";

export type SyncResult = { key: string; rows: number; error?: string; limited?: boolean };

/** Reserva a tarefa se ela não rodou há pouco. A trava mora no banco: visitas simultâneas não repetem a coleta. */
async function claim(key: string, everyMinutes: number, retryMinutes: number) {
  const rows = await query(
    `INSERT INTO sync_jobs (key, last_started) VALUES ($1, now())
     ON CONFLICT (key) DO UPDATE SET last_started = now()
     WHERE sync_jobs.last_started < now() - make_interval(mins => $3::int)
       AND (sync_jobs.last_success IS NULL OR sync_jobs.last_success < now() - make_interval(mins => $2::int))
     RETURNING key`,
    [key, everyMinutes, retryMinutes],
  );
  return rows.length > 0;
}

async function run(key: string, work: () => Promise<number>): Promise<SyncResult> {
  try {
    const rows = await work();
    await query(`UPDATE sync_jobs SET last_success = now(), last_error = NULL, rows_written = $2 WHERE key = $1`, [key, rows]);
    return { key, rows };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.error(`sync ${key}: ${error}`);
    await query(`UPDATE sync_jobs SET last_error = $2 WHERE key = $1`, [key, error.slice(0, 500)]);
    return { key, rows: 0, error, limited: e instanceof RateLimited };
  }
}

export async function saveDaily(code: string, rows: DailyRow[]): Promise<number> {
  let written = 0;
  for (let i = 0; i < rows.length; i += 5000) {
    const part = rows.slice(i, i + 5000);
    const r = await query(
      `INSERT INTO daily_levels AS d (station_code, day, level_cm, source)
       SELECT $1, * FROM unnest($2::date[], $3::real[], $4::text[])
       ON CONFLICT (station_code, day) DO UPDATE
         SET level_cm = EXCLUDED.level_cm, source = EXCLUDED.source, updated_at = now()
         WHERE array_position(ARRAY['telemetria','bruta','consistida'], EXCLUDED.source)
            >= array_position(ARRAY['telemetria','bruta','consistida'], d.source)
           AND (d.level_cm, d.source) IS DISTINCT FROM (EXCLUDED.level_cm, EXCLUDED.source)
       RETURNING 1`,
      [code, part.map((x) => x.day), part.map((x) => x.cm), part.map((x) => x.source)],
    );
    written += r.length;
  }
  return written;
}

export async function saveReadings(code: string, rows: Reading[]) {
  if (!rows.length) return;
  await query(
    `INSERT INTO readings (station_code, measured_at, level_cm)
     SELECT $1, * FROM unnest($2::timestamptz[], $3::real[])
     ON CONFLICT (station_code, measured_at) DO UPDATE SET level_cm = EXCLUDED.level_cm`,
    [code, rows.map((r) => r.at), rows.map((r) => r.cm)],
  );
  await query(`DELETE FROM readings WHERE station_code = $1 AND measured_at < now() - interval '15 days'`, [code]);
}

async function syncHistory(st: Station) {
  // Na primeira vez traz tudo; depois só relê os últimos 3 anos, que ainda são revisados.
  const [{ n }] = await query<{ n: string }>(`SELECT count(*) AS n FROM daily_levels WHERE station_code = $1 AND source <> 'telemetria'`, [st.code]);
  const from = Number(n) > 0 ? isoDay(Math.floor(Date.now() / 86_400_000) - 1095) : "1900-01-01";
  const rows = await fetchHistory(st.code, from);
  if (!rows.length && Number(n) === 0) throw new Error("A ANA não devolveu nenhuma cota histórica");
  return saveDaily(st.code, rows);
}

async function syncLive(st: Station) {
  const [info] = await query<{ last: string | null; min: number | null; max: number | null; n: string }>(
    `SELECT max(day)::text AS last, min(level_cm) FILTER (WHERE source <> 'telemetria') AS min,
            max(level_cm) FILTER (WHERE source <> 'telemetria') AS max, count(*) AS n
     FROM daily_levels WHERE station_code = $1`, [st.code]);
  const now = Math.floor((Date.now() - 3 * 3_600_000) / 86_400_000);
  // Cobre o intervalo entre o fim da série histórica e hoje, em janelas de 30 dias.
  let from = info.last ? Math.max(toDay(info.last) - 2, now - 540) : now - 540;
  const range = Number(info.n) > 365 && info.min !== null ? { min: Number(info.min), max: Number(info.max) } : null;
  const windows: [number, number][] = [];
  for (; from <= now; from += 31) windows.push([from, Math.min(from + 30, now)]);
  let written = 0;
  // Da mais antiga para a mais nova: se a ANA interromper, a próxima rodada continua do ponto certo.
  for (const [a, b] of windows) {
    const clean = cleanReadings(await fetchTelemetry(st.code, isoDay(a), isoDay(b)), range);
    written += await saveDaily(st.code, dailyFromReadings(clean));
    await saveReadings(st.code, clean.filter((r) => toDay(r.at) >= now - 14));
  }
  return written;
}

/**
 * Atualiza o que estiver vencido: leituras a cada 20 min, série histórica a cada 7 dias.
 * Uma estação por vez, na ordem de importância, parando antes do limite da função ou se a ANA pedir pausa.
 */
export async function syncAll(budgetMs = 200_000): Promise<SyncResult[]> {
  const started = Date.now();
  const out: SyncResult[] = [];
  const paused = () => Date.now() - started > budgetMs || out.some((r) => r.limited);
  for (const st of STATIONS) {
    // O histórico vem antes: ele define a faixa usada para filtrar o sensor.
    if (paused()) break;
    if (await claim(`history:${st.code}`, 7 * 1440, 60)) out.push(await run(`history:${st.code}`, () => syncHistory(st)));
    if (paused()) break;
    if (await claim(`live:${st.code}`, 20, 10)) out.push(await run(`live:${st.code}`, () => syncLive(st)));
  }
  return out;
}
