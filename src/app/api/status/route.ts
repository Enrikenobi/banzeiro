import { query } from "@/lib/db";
import { health, type Job, type Last } from "@/lib/health";

export const dynamic = "force-dynamic";

/** Situação da coleta, lida de hora em hora pelo GitHub Actions. */
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    const [jobs, last] = await Promise.all([
      query<Job>(`SELECT key, last_success FROM sync_jobs`),
      query<Last>(`SELECT station_code AS code, max(day)::text AS day FROM daily_levels GROUP BY 1`),
    ]);
    return Response.json(health(jobs, last), { headers });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false, problems: ["O banco de dados não respondeu"], stations: [] }, { status: 503, headers });
  }
}
