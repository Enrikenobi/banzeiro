import { revalidatePath } from "next/cache";
import { hasDb } from "@/lib/db";
import { checkAlerts, deliver } from "@/lib/push";
import { syncAll } from "@/lib/sync";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * Busca cotas novas na ANA. Chamado pelo cron diário e por quem abre o site.
 * Pode ficar público: a trava em sync_jobs limita o quanto cada tarefa roda.
 */
export async function GET() {
  if (!hasDb()) return Response.json({ error: "Banco não configurado" }, { status: 503 });
  try {
    const jobs = await syncAll();
    const updated = jobs.some((j) => j.rows > 0);
    if (updated) revalidatePath("/", "layout");
    // Um defeito nos alertas não pode derrubar a coleta.
    let alerts = 0;
    try { if (updated) await checkAlerts(); alerts = await deliver(); } catch (e) { console.error("alertas", e); }
    return Response.json({ updated, jobs, alerts }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Falha ao sincronizar" }, { status: 500 });
  }
}
export const POST = GET;
