import { revalidatePath } from "next/cache";
import { hasDb } from "@/lib/db";
import { checkAlerts, deliver } from "@/lib/push";
import { logForecasts } from "@/lib/record";
import { syncAll } from "@/lib/sync";
import { watch } from "@/lib/watch";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * Busca cotas novas na ANA. Chamado de hora em hora pela Vercel e por quem abre o site.
 * O cron diário do vercel.json é uma reserva, porque os agendamentos de hora em hora ainda estão em beta.
 * Pode ficar público: a trava em sync_jobs limita o quanto cada tarefa roda.
 */
export async function GET(req: Request) {
  if (!hasDb()) return Response.json({ error: "Banco não configurado" }, { status: 503 });
  try {
    const jobs = await syncAll();
    const cron = req.headers.get("x-vercel-cron-schedule");
    if (cron) console.log(`coleta agendada (${cron}): ${jobs.length} tarefas, ${jobs.reduce((n, j) => n + j.rows, 0)} cotas`);
    const updated = jobs.some((j) => j.rows > 0);
    // Antes de renovar as páginas, para a previsão guardada ser a que elas vão mostrar.
    if (updated) try { await logForecasts(); } catch (e) { console.error("registro da previsão", e); }
    if (updated) revalidatePath("/", "layout");
    // Confere mesmo sem cota nova, para recuperar uma rodada interrompida. Um defeito aqui não derruba a coleta.
    let alerts = 0;
    try { if (jobs.length) await checkAlerts(); alerts = await deliver(); } catch (e) { console.error("alertas", e); }
    try { await watch(); } catch (e) { console.error("aviso da coleta", e); }
    return Response.json({ updated, jobs, alerts }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Falha ao sincronizar" }, { status: 500 });
  }
}
export const POST = GET;
