import { neon, neonConfig } from "@neondatabase/serverless";

type Client = ReturnType<typeof neon>;
const clients = new Map<string, Client>();

export const hasDb = () => Boolean(process.env.DATABASE_URL);

function client(url: string): Client {
  // Só para desenvolvimento: aponta o driver para scripts/dev-db.mjs.
  const endpoint = process.env.NEON_FETCH_ENDPOINT ?? "";
  if (endpoint) neonConfig.fetchEndpoint = endpoint;
  const key = `${url}\0${endpoint}`;
  let sql = clients.get(key);
  if (!sql) clients.set(key, (sql = neon(url)));
  return sql;
}

export async function query<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não está definida");
  return (await client(url).query(text, params)) as T[];
}
