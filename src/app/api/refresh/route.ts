import { revalidatePath, revalidateTag } from "next/cache";
import { authorizedCron } from "@/lib/cron";
import { hasDb } from "@/lib/db";
import { checkAlerts, deliver } from "@/lib/push";
import { logForecasts } from "@/lib/record";
import { syncAll } from "@/lib/sync";
import { watch } from "@/lib/watch";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

let lastWatch = 0;
/** Uma prévia pode ter uma cópia dos aparelhos inscritos: ela nunca avisa ninguém. */
const quiet = process.env.VERCEL_ENV === "preview" || Boolean(process.env.SEM_AVISOS);

/**
 * Busca cotas novas na ANA. Chamado de hora em hora pela Vercel e por quem abre o site.
 * O cron diário do vercel.json é uma reserva, porque os agendamentos de hora em hora ainda estão em beta.
 * Pode ficar público: a trava em sync_jobs limita o quanto cada tarefa roda.
 */
export async function GET(req: Request) {
  if (!authorizedCron(req.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "Não autorizado" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  if (!hasDb()) return Response.json({ error: "Banco não configurado" }, { status: 503 });
  try {
    const jobs = await syncAll();
    const cron = req.headers.get("x-vercel-cron-schedule");
    if (cron) console.log(`coleta agendada (${cron}): ${jobs.length} tarefas, ${jobs.reduce((n, j) => n + j.rows, 0)} cotas`);
    const updated = jobs.some((j) => j.rows > 0);
    // Antes de renovar as páginas, para a previsão guardada ser a que elas vão mostrar.
    if (updated) try { await logForecasts(); } catch (e) { console.error("registro da previsão", e); }
    if (updated) {
      revalidateTag("series", { expire: 0 });
      if (jobs.some((j) => j.key === "oni:noaa" && j.rows > 0)) revalidateTag("oni", { expire: 0 });
      revalidatePath("/", "layout");
    }
    // Confere mesmo sem cota nova, para recuperar uma rodada interrompida. Um defeito aqui não derruba a coleta.
    let alerts = 0;
    try { if (jobs.length && !quiet) await checkAlerts(); if (!quiet) alerts = await deliver(); } catch (e) { console.error("alertas", e); }
    if (!quiet && (jobs.length || cron || process.env.CRON_SECRET || Date.now() - lastWatch > 5 * 60_000)) {
      try { await watch(); lastWatch = Date.now(); } catch (e) { console.error("aviso da coleta", e); }
    }
    return Response.json({ updated, jobs, alerts }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Falha ao sincronizar" }, { status: 500 });
  }
}
export const POST = GET;
