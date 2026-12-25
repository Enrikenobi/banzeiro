import { neon, neonConfig } from "@neondatabase/serverless";

// Só para desenvolvimento: aponta o driver para scripts/dev-db.mjs.
if (process.env.NEON_FETCH_ENDPOINT) neonConfig.fetchEndpoint = process.env.NEON_FETCH_ENDPOINT;

export const hasDb = () => Boolean(process.env.DATABASE_URL);

export async function query<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não está definida");
  return (await neon(url, { fetchOptions: { cache: "no-store" } }).query(text, params)) as T[];
}
