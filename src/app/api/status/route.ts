import { readHealth } from "@/lib/watch";

export const dynamic = "force-dynamic";

/** Situação da coleta. */
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    return Response.json(await readHealth(), { headers });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false, problems: ["O banco de dados não respondeu"], stations: [] }, { status: 503, headers });
  }
}
