import { RateLimited, cleanReadings, dailyFromReadings, fetchHistory, fetchTelemetry, type DailyRow, type Reading } from "./ana";
import { query } from "./db";
import { todayBr } from "./late";
import { alignToPorto, fetchPorto } from "./porto";
import { fetchBulletin, listBulletins, readingsFrom, type BulletinRow } from "./sgb";
import { fetchOni } from "./oni";
import { fetchWeather } from "./weather";
import { isoDay, toDay } from "./series";
import { NEGRO, STATIONS, type Station } from "./stations";

export type SyncResult = { key: string; rows: number; error?: string; limited?: boolean };

/** Reserva a tarefa se ela não rodou há pouco. A trava mora no banco: visitas simultâneas não repetem a coleta. */
async function claim(key: string, everyMinutes: number, retryMinutes: number) {
  const rows = await query(
    `INSERT INTO sync_jobs (key, last_started) VALUES ($1, now())
     ON CONFLICT (key) DO UPDATE SET last_started = now()
     WHERE (sync_jobs.last_started IS NULL OR sync_jobs.last_started < now() - make_interval(mins => $3::int))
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

const SOURCE_RANK: Record<DailyRow["source"], number> = { sgb: 1, telemetria: 2, bruta: 3, porto: 4, consistida: 5 };

export async function saveDaily(code: string, rows: DailyRow[]): Promise<number> {
  // Evita erro 21000 do Postgres caso um lote traga dois valores para o mesmo dia.
  const uniq = new Map<string, DailyRow>();
  for (const r of rows) {
    const old = uniq.get(r.day);
    if (!old || SOURCE_RANK[r.source] >= SOURCE_RANK[old.source]) uniq.set(r.day, r);
  }
  const list = [...uniq.values()];
  let written = 0;
  for (let i = 0; i < list.length; i += 5000) {
    const part = list.slice(i, i + 5000);
    const r = await query(
      `INSERT INTO daily_levels AS d (station_code, day, level_cm, source)
       SELECT $1, * FROM unnest($2::date[], $3::real[], $4::text[])
       ON CONFLICT (station_code, day) DO UPDATE
         SET level_cm = EXCLUDED.level_cm, source = EXCLUDED.source, updated_at = now()
         WHERE array_position(ARRAY['sgb','telemetria','bruta','porto','consistida'], EXCLUDED.source)
            >= array_position(ARRAY['sgb','telemetria','bruta','porto','consistida'], d.source)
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
  const uniq = new Map<string, Reading>();
  for (const r of rows) uniq.set(r.at, r);
  const list = [...uniq.values()];
  await query(
    `INSERT INTO readings (station_code, measured_at, level_cm)
     SELECT $1, * FROM unnest($2::timestamptz[], $3::real[])
     ON CONFLICT (station_code, measured_at) DO UPDATE SET level_cm = EXCLUDED.level_cm`,
    [code, list.map((r) => r.at), list.map((r) => r.cm)],
  );
  await query(`DELETE FROM readings WHERE station_code = $1 AND measured_at < now() - interval '15 days'`, [code]);
}

async function syncHistory(st: Station) {
  // Na primeira vez traz tudo; depois só relê os últimos 3 anos, que ainda são revisados.
  const [{ n }] = await query<{ n: string }>(`SELECT count(*) AS n FROM daily_levels WHERE station_code = $1 AND source NOT IN ('telemetria', 'sgb')`, [st.code]);
  const from = Number(n) > 0 ? isoDay(todayBr() - 1095) : "1900-01-01";
  const rows = await fetchHistory(st.code, from);
  if (!rows.length && Number(n) === 0) throw new Error("A ANA não devolveu nenhuma cota histórica");
  return saveDaily(st.code, rows);
}

/** Faixa das cotas da régua atual. Ignora os extremos de 1 em 2 mil, onde ficam erros como 77,33 m em Arumã. */
async function rangeOf({ code, since }: Station) {
  const [r] = await query<{ min: number | null; max: number | null; n: string; last: string | null }>(
    `SELECT percentile_disc(0.0005) WITHIN GROUP (ORDER BY level_cm) AS min, percentile_disc(0.9995) WITHIN GROUP (ORDER BY level_cm) AS max, count(*) AS n, max(day)::text AS last
     FROM daily_levels WHERE station_code = $1 AND source IN ('bruta', 'consistida') AND day >= $2::date`, [code, since ?? "1900-01-01"]);
  return { last: r.last, range: Number(r.n) > 365 ? { min: Number(r.min), max: Number(r.max) } : null };
}

async function syncLive(st: Station) {
  const now = todayBr();
  const { range } = await rangeOf(st);
  const clean = cleanReadings(await fetchTelemetry(st.code, isoDay(now - 14), isoDay(now)), range);
  await saveReadings(st.code, clean);
  const porto = await query<{ day: string; cm: number }>(
    `SELECT day::text AS day, level_cm AS cm FROM daily_levels WHERE station_code = $1 AND source = 'porto' AND day >= $2::date ORDER BY day`,
    [st.code, isoDay(now - 14)]);
  return saveDaily(st.code, alignToPorto(dailyFromReadings(clean), porto.map((p) => ({ day: p.day, cm: Number(p.cm) }))));
}

/**
 * Preenche com telemetria o vazio entre o fim da série histórica e as leituras recentes.
 * Anda mês a mês e guarda onde parou, para continuar na próxima rodada.
 */
async function syncGap(st: Station, paused: () => boolean) {
  const key = `gap:${st.code}`;
  const end = todayBr() - 14;
  const { last, range } = await rangeOf(st);
  const [job] = await query<{ c: string | null }>(`SELECT cursor_day::text AS c FROM sync_jobs WHERE key = $1`, [key]);
  let from = Math.max(job?.c ? toDay(job.c) : 0, last ? toDay(last) + 1 : end - 730);
  let written = 0;
  while (from < end && !paused()) {
    const to = Math.min(from + 30, end);
    const clean = cleanReadings(await fetchTelemetry(st.code, isoDay(from), isoDay(to)), range);
    written += await saveDaily(st.code, dailyFromReadings(clean));
    from = to + 1;
    await query(`UPDATE sync_jobs SET cursor_day = $2 WHERE key = $1`, [key, isoDay(from)]);
  }
  if (from < end) throw new Error("continua na próxima rodada");
  return written;
}

/**
 * Boletim semanal do SGB, para as estações que pararam de chegar pela ANA.
 * Relê os três últimos quando sai um novo; na primeira vez, traz os últimos 40.
 */
async function syncSgb() {
  const list = await listBulletins();
  const key = "sgb:amazonas", newest = list[list.length - 1];
  const [job] = await query<{ c: string | null }>(`SELECT cursor_day::text AS c FROM sync_jobs WHERE key = $1`, [key]);
  if (job?.c && job.c >= newest.day) return 0;
  const parts: BulletinRow[][] = [];
  for (const b of list.slice(job?.c ? -3 : -40)) {
    try { parts.push(await fetchBulletin(b.url)); }
    catch (e) { if (b === newest) throw e; console.error(`sgb ${b.day}: ${e}`); }
  }
  let written = 0;
  for (const st of STATIONS) if (st.sgb) written += await saveDaily(st.code, readingsFrom(parts, st.sgb));
  await query(`UPDATE sync_jobs SET cursor_day = $2 WHERE key = $1`, [key, newest.day]);
  return written;
}

/** El Niño: a NOAA publica um valor por mês e às vezes revisa os últimos. */
async function syncOni() {
  const rows = await fetchOni();
  const changed = await query(
    `INSERT INTO oni (month, value) SELECT * FROM unnest($1::int[], $2::real[])
     ON CONFLICT (month) DO UPDATE SET value = EXCLUDED.value WHERE oni.value <> EXCLUDED.value RETURNING 1`,
    [rows.map((r) => r.month), rows.map((r) => r.value)]);
  return changed.length;
}

/** Tempo em Manaus. A previsão nova substitui a anterior nas horas que ainda não passaram. */
async function syncWeather() {
  const h = await fetchWeather();
  await query(
    `WITH fresh AS (SELECT to_timestamp(a * 3600.0) AS at, s, t, lo, hi, r, k FROM unnest($1::int[], $2::int[], $3::real[], $4::real[], $5::real[], $6::real[], $7::text[]) AS x(a, s, t, lo, hi, r, k)),
     old AS (DELETE FROM weather WHERE at < now() - interval '2 days' OR (at >= (SELECT min(at) FROM fresh) AND at NOT IN (SELECT at FROM fresh)))
     INSERT INTO weather (at, span, temp, lo, hi, rain, kind) SELECT * FROM fresh
     ON CONFLICT (at) DO UPDATE SET span = EXCLUDED.span, temp = EXCLUDED.temp, lo = EXCLUDED.lo, hi = EXCLUDED.hi, rain = EXCLUDED.rain, kind = EXCLUDED.kind, updated_at = now()`,
    [h.map((x) => x.at), h.map((x) => x.span), h.map((x) => x.temp), h.map((x) => x.lo), h.map((x) => x.hi), h.map((x) => x.rain), h.map((x) => x.kind)]);
  return h.length;
}

/**
 * Atualiza o que estiver vencido: leituras a cada 20 min, série histórica e lacunas a cada 7 dias.
 * Uma estação por vez, na ordem de importância, parando antes do limite da função ou se a ANA pedir pausa.
 */
export async function syncAll(budgetMs = 200_000): Promise<SyncResult[]> {
  const started = Date.now();
  const out: SyncResult[] = [];
  // Lê o estado de todas as tarefas em uma consulta só, evitando dezenas de idas ao banco quando nada venceu.
  const jobs = new Map(
    (await query<{ key: string; started: number | null; success: number | null }>(
      `SELECT key, extract(epoch FROM now() - last_started)::float8 AS started, extract(epoch FROM now() - last_success)::float8 AS success FROM sync_jobs`,
    )).map((r) => [r.key, { started: r.started === null ? null : Number(r.started), success: r.success === null ? null : Number(r.success) }]),
  );
  const due = (key: string, every: number, retry: number) => {
    const j = jobs.get(key);
    if (!j) return true;
    return (j.started === null || j.started >= retry * 60) && (j.success === null || j.success >= every * 60);
  };
  const paused = () => Date.now() - started > budgetMs || out.some((r) => r.limited);
  const step = async (key: string, every: number, retry: number, work: () => Promise<number>) => {
    if (!paused() && due(key, every, retry) && (await claim(key, every, retry))) out.push(await run(key, work));
  };
  // O histórico vem antes: ele define a faixa usada para filtrar o sensor.
  for (const st of STATIONS) await step(`history:${st.code}`, 7 * 1440, 60, () => syncHistory(st));
  await step(`porto:${NEGRO.code}`, 60, 10, async () => saveDaily(NEGRO.code, await fetchPorto()));
  // Antes das leituras da ANA, para não ficar sem vez quando ela está lenta.
  await step("sgb:amazonas", 360, 60, syncSgb);
  await step("oni:noaa", 1440, 60, syncOni);
  await step("weather:manaus", 55, 10, syncWeather);
  for (const st of STATIONS) if (!st.manual) await step(`live:${st.code}`, 20, 10, () => syncLive(st));
  for (const st of STATIONS) if (!st.manual) await step(`gap:${st.code}`, 7 * 1440, 1, () => syncGap(st, paused));
  return out;
}
