/** Estações escolhidas neste aparelho. */
export const ALERTS_KEY = "alertas";

const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
export const currentSub = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null;

/** Cria a inscrição, se faltar, e guarda as escolhas no servidor. */
export async function saveSub(lang: string, stations: string[]) {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { key } = await (await fetch("/api/alerts")).json();
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  }
  const r = await fetch("/api/alerts", { method: "POST", body: JSON.stringify({ subscription: sub, stations, lang }) });
  if (!r.ok) throw new Error(`alertas: ${r.status}`);
  localStorage.setItem(ALERTS_KEY, JSON.stringify(stations));
  localStorage.setItem(`${ALERTS_KEY}-id`, sub.endpoint + lang);
}

/** O navegador às vezes troca a inscrição sozinho; ao abrir o site, reenvia se mudou. */
export async function keepSub(lang: string) {
  const saved = localStorage.getItem(ALERTS_KEY);
  if (!saved || !("PushManager" in window) || Notification.permission !== "granted") return;
  const sub = await currentSub();
  if (sub?.endpoint + lang !== localStorage.getItem(`${ALERTS_KEY}-id`)) await saveSub(lang, JSON.parse(saved));
}
