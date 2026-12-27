import { createHash } from "node:crypto";
import { query } from "./db";
import { health, type Health, type Job, type Last } from "./health";
import { send, type Sub } from "./push";

/**
 * Aviso de falha da coleta, enviado só ao aparelho de quem cuida do site.
 * Tudo fica em app_keys: "dono" é o endereço de notificação desse aparelho, "dono_codigo" é o SHA-256 do código
 * que o autoriza, usado uma vez só, e "coleta_falha" existe enquanto há um aviso em aberto.
 */
export async function readHealth(): Promise<Health> {
  const [jobs, last] = await Promise.all([
    query<Job>(`SELECT key, last_success FROM sync_jobs`),
    query<Last>(`SELECT station_code AS code, max(day)::text AS day FROM daily_levels GROUP BY 1`),
  ]);
  return health(jobs, last);
}

const OWNER_MAX_FAILS = 5;
const OWNER_COOLDOWN_MS = 15 * 60_000;

/** Troca o código pelo aparelho, que precisa já estar inscrito. Devolve false se o código não vale ou em espera após falhas. */
export async function claimOwner(code: string, endpoint: string, now = Date.now()): Promise<boolean> {
  const [lock] = await query<{ value: string }>(`SELECT value FROM app_keys WHERE name = 'dono_falhas'`);
  const [rawCount, rawAt] = (lock?.value ?? "").split(":");
  const fails = Number(rawCount) || 0, lastFail = Number(rawAt) || 0;
  const activeFails = now - lastFail < OWNER_COOLDOWN_MS ? fails : 0;
  if (activeFails >= OWNER_MAX_FAILS) return false;

  const rows = await query(
    `WITH c AS (DELETE FROM app_keys WHERE name = 'dono_codigo' AND value = $1 AND EXISTS (SELECT 1 FROM push_subs WHERE endpoint = $2) RETURNING 1)
     INSERT INTO app_keys (name, value) SELECT 'dono', $2 FROM c ON CONFLICT (name) DO UPDATE SET value = EXCLUDED.value RETURNING 1`,
    [createHash("sha256").update(code).digest("hex"), endpoint]);
  if (rows.length > 0) {
    await query(`DELETE FROM app_keys WHERE name = 'dono_falhas'`);
    return true;
  }
  await query(
    `INSERT INTO app_keys (name, value) VALUES ('dono_falhas', $1) ON CONFLICT (name) DO UPDATE SET value = EXCLUDED.value`,
    [`${activeFails + 1}:${now}`],
  );
  return false;
}

/** O navegador trocou a inscrição: o aparelho do dono continua sendo o mesmo. */
export const moveOwner = (from: string, to: string) => query(`UPDATE app_keys SET value = $2 WHERE name = 'dono' AND value = $1`, [from, to]);

/** Avisa uma vez quando a coleta para e uma vez quando volta. */
export async function watch(now?: Health, push: typeof send = send): Promise<"falha" | "normal" | null> {
  const [owner] = await query<Sub>(`SELECT s.endpoint, s.p256dh, s.auth FROM push_subs s JOIN app_keys k ON k.name = 'dono' AND k.value = s.endpoint`);
  if (!owner) return null;
  const { ok, problems } = now ?? (await readHealth());
  // A gravação vem antes do envio: duas rodadas ao mesmo tempo não repetem o aviso.
  const changed = ok
    ? await query(`DELETE FROM app_keys WHERE name = 'coleta_falha' RETURNING 1`)
    : await query(`INSERT INTO app_keys (name, value) VALUES ('coleta_falha', $1) ON CONFLICT DO NOTHING RETURNING 1`, [problems.join("\n")]);
  if (!changed.length) return null;
  const body = problems.join(". ");
  const r = await push(owner, ok
    ? { title: "A coleta voltou ao normal", body: "As cotas estão chegando de novo.", url: "/pt/sobre", tag: "coleta" }
    : { title: "A coleta de cotas está com problema", body: body.length > 300 ? `${body.slice(0, 297)}...` : body, url: "/pt/sobre", tag: "coleta" });
  if (r === "ok") return ok ? "normal" : "falha";
  // Não chegou: desfaz para tentar de novo na próxima rodada.
  if (ok) await query(`INSERT INTO app_keys (name, value) VALUES ('coleta_falha', '') ON CONFLICT DO NOTHING`);
  else await query(`DELETE FROM app_keys WHERE name = 'coleta_falha'`);
  return null;
}
