import type { CustomRule } from "@/lib/alerts";

/** Estações escolhidas neste aparelho. */
export const ALERTS_KEY = "alertas";
const RULES_KEY = `${ALERTS_KEY}-regras`;

export function readAlerts(): string[] | null {
  try {
    const raw = JSON.parse(localStorage.getItem(ALERTS_KEY) ?? "null");
    return Array.isArray(raw) && raw.every((x) => typeof x === "string") ? raw : null;
  } catch { return null; }
}
export function readRules(): CustomRule[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RULES_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter((x): x is CustomRule => Boolean(x) && typeof x.slug === "string" && (x.dir === "above" || x.dir === "below") && typeof x.cm === "number" && Number.isFinite(x.cm));
  } catch { return []; }
}
const readId = () => { try { return localStorage.getItem(`${ALERTS_KEY}-id`); } catch { return null; } };
const writeStorage = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* modo privado sem armazenamento */ } };
export const clearAlerts = () => { try { localStorage.removeItem(ALERTS_KEY); localStorage.removeItem(RULES_KEY); localStorage.removeItem(`${ALERTS_KEY}-id`); } catch { /* sem armazenamento */ } };

const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
export const currentSub = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null;

/** Cria a inscrição, se faltar, e guarda as escolhas no servidor. */
export async function saveSub(lang: string, stations: string[], rules: CustomRule[] = []) {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { key } = await (await fetch("/api/alerts")).json();
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  }
  const previous = readId()?.slice(0, -2);
  const r = await fetch("/api/alerts", { method: "POST", body: JSON.stringify({ subscription: sub, stations, rules, lang, previous }) });
  if (!r.ok) throw new Error(`alertas: ${r.status}`);
  writeStorage(ALERTS_KEY, JSON.stringify(stations));
  writeStorage(RULES_KEY, JSON.stringify(rules));
  writeStorage(`${ALERTS_KEY}-id`, sub.endpoint + lang);
}

/** Liga neste aparelho o aviso de falha da coleta, com o código do link enviado a quem cuida do site. */
export async function claim(code: string) {
  const r = await fetch("/api/alerts", { method: "PUT", body: JSON.stringify({ subscription: await currentSub(), code }) });
  if (!r.ok) throw new Error(`dono: ${r.status}`);
  history.replaceState(null, "", location.pathname);
}

/** O navegador às vezes troca a inscrição sozinho; ao abrir o site, reenvia se mudou. */
export async function keepSub(lang: string) {
  const saved = readAlerts(), rules = readRules();
  if ((!saved?.length && !rules.length) || !("PushManager" in window) || Notification.permission !== "granted") return;
  const sub = await currentSub();
  // Se o navegador removeu a inscrição, não cria uma nova sem ação do usuário.
  if (!sub) return;
  if (sub.endpoint + lang !== readId()) await saveSub(lang, saved ?? [], rules);
}
