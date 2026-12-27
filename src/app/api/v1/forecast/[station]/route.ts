import { droughtLimit, riseLimit } from "@/lib/alerts";
import { today } from "@/lib/analysis";
import { getForecast, getOutlook, getSeries } from "@/lib/data";
import { daysToThreshold } from "@/lib/scenarios";
import { isoDay } from "@/lib/series";
import { stationBySlug } from "@/lib/stations";

export const revalidate = 900;

const HEADERS = {
  "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: HEADERS });
}

/** API pública v1: previsão de 1 a 30 dias, tendência sazonal e dias até cotas críticas de uma estação. */
export async function GET(_req: Request, { params }: { params: Promise<{ station: string }> }) {
  const { station: slug } = await params;
  const st = stationBySlug(slug);
  if (!st) return Response.json({ error: "Estação não encontrada" }, { status: 404, headers: HEADERS });

  const [s, fc, ol] = await Promise.all([getSeries(st.code), getForecast(st), getOutlook(st)]);
  const now = today(s);
  const drought = droughtLimit(s);
  const rise = riseLimit(s);

  const fcPoints = fc?.points.map((p) => ({
    h: p.h,
    day: isoDay(fc.day + p.h),
    cm: Math.round(p.cm),
    m: Number((p.cm / 100).toFixed(2)),
    lo: Math.round(p.lo),
    hi: Math.round(p.hi),
    lo50: Math.round(p.lo50),
    hi50: Math.round(p.hi50),
    mae: Math.round(p.mae),
  })) ?? [];

  const thresholds = fc ? {
    flood: st.flood ? daysToThreshold(fc.cm, fc.points, st.flood, "above") : null,
    severeFlood: st.severeFlood ? daysToThreshold(fc.cm, fc.points, st.severeFlood, "above") : null,
    drought: drought !== null ? daysToThreshold(fc.cm, fc.points, drought, "below") : null,
  } : null;

  return Response.json({
    api: "banzeiro/v1",
    unit: "cm",
    generatedAt: new Date().toISOString(),
    station: {
      slug: st.slug,
      code: st.code,
      name: st.name,
      river: st.river,
      lat: st.lat,
      lng: st.lng,
      references: { flood: st.flood ?? null, severeFlood: st.severeFlood ?? null, droughtP10: drought, riseP99: rise },
    },
    latest: now ? {
      day: isoDay(now.day),
      cm: Math.round(now.cm),
      m: Number((now.cm / 100).toFixed(2)),
      d1: now.d1 === null ? null : Math.round(now.d1),
      d7: now.d7 === null ? null : Math.round(now.d7),
      d30: now.d30 === null ? null : Math.round(now.d30),
      vsMean: Math.round(now.cm - now.dateMean),
      state: now.state,
    } : null,
    forecast: fc ? {
      day: isoDay(fc.day),
      cm: Math.round(fc.cm),
      years: fc.years,
      from: fc.from,
      points: fcPoints,
    } : null,
    outlook: ol ? {
      kind: ol.kind,
      year: ol.year,
      cm: Math.round(ol.cm),
      m: Number((ol.cm / 100).toFixed(2)),
      lo: Math.round(ol.lo),
      hi: Math.round(ol.hi),
      mae: Math.round(ol.mae),
      r2: Number(ol.r2.toFixed(3)),
    } : null,
    thresholds,
  }, { headers: HEADERS });
}
