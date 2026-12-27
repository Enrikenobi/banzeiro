import { droughtLimit, riseLimit } from "@/lib/alerts";
import { today } from "@/lib/analysis";
import { getAll, getLatestReadings } from "@/lib/data";
import { isoDay } from "@/lib/series";

export const revalidate = 900;

const HEADERS = {
  "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: HEADERS });
}

/** API pública v1: resumo de todas as 12 estações para painéis, ERPs, Defesa Civil e pesquisas. */
export async function GET() {
  const [all, readings] = await Promise.all([getAll(), getLatestReadings()]);
  const stations = all.map(({ station: s, series }) => {
    const now = today(series);
    const live = readings[s.code];
    const drought = droughtLimit(series);
    const rise = riseLimit(series);
    return {
      slug: s.slug,
      code: s.code,
      name: s.name,
      river: s.river,
      lat: s.lat,
      lng: s.lng,
      latest: now ? {
        day: isoDay(now.day),
        cm: Math.round(now.cm),
        m: Number((now.cm / 100).toFixed(2)),
        d1: now.d1 === null ? null : Math.round(now.d1),
        d7: now.d7 === null ? null : Math.round(now.d7),
        d30: now.d30 === null ? null : Math.round(now.d30),
        vsMean: Math.round(now.cm - now.dateMean),
        state: now.state,
        measuredAt: live?.at ?? null,
      } : null,
      references: {
        flood: s.flood ?? null,
        severeFlood: s.severeFlood ?? null,
        droughtP10: drought,
        riseP99: rise,
        recordMax: now ? { cm: Math.round(now.recordMax.max), day: isoDay(now.recordMax.maxDay) } : null,
        recordMin: now ? { cm: Math.round(now.recordMin.min), day: isoDay(now.recordMin.minDay) } : null,
      },
      links: {
        forecast: `/api/v1/forecast/${s.slug}`,
        series: `/api/series/${s.slug}`,
      },
    };
  });
  return Response.json({ api: "banzeiro/v1", unit: "cm", generatedAt: new Date().toISOString(), stations }, { headers: HEADERS });
}
