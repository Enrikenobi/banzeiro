import { SITE } from "./site";

const buckets = new Map<string, number[]>();
const MAX_KEYS = 2000;

/** Limite de taxa em janela deslizante por instância (em memória), para conter rajadas. */
export function allowRequest(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const cutoff = now - windowMs;
  const recent = (buckets.get(key) ?? []).filter((t) => t > cutoff);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    return false;
  }
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > MAX_KEYS) {
    for (const [k, ts] of buckets) {
      if (ts[ts.length - 1] <= cutoff) buckets.delete(k);
    }
    if (buckets.size > MAX_KEYS) buckets.delete(buckets.keys().next().value!);
  }
  return true;
}

/** Extrai o IP do cliente nos cabeçalhos padrão da Vercel / proxy reverso. */
export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || req.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Confere se o cabeçalho Origin (quando enviado pelo navegador) pertence ao próprio site. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const reqOrigin = new URL(req.url).origin;
    const siteOrigin = new URL(SITE).origin;
    return origin === reqOrigin || origin === siteOrigin;
  } catch {
    return false;
  }
}

export const resetRateLimit = () => buckets.clear();
