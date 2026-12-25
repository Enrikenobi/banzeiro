import { getSeries } from "@/lib/data";
import { stationBySlug } from "@/lib/stations";

/** Série diária completa: { start: dia inicial em dias desde 1970, v: cotas em cm }. */
export async function GET(_: Request, { params }: { params: Promise<{ station: string }> }) {
  const st = stationBySlug((await params).station);
  if (!st) return Response.json({ error: "Estação desconhecida" }, { status: 404 });
  const s = await getSeries(st.code);
  return Response.json(s, { headers: { "Cache-Control": s.v.length ? "public, s-maxage=900, stale-while-revalidate=86400" : "no-store" } });
}
