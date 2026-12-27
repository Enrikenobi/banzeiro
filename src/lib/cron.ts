import { timingSafeEqual } from "node:crypto";

/**
 * Valida o cabeçalho Authorization contra CRON_SECRET em tempo constante.
 * Quando CRON_SECRET não está definido, permite chamadas públicas (modo compatível com coleta aberta).
 */
export function authorizedCron(authHeader: string | null, secret: string | undefined): boolean {
  if (!secret) return true;
  if (!authHeader) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(authHeader);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
