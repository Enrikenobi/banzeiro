import { useSyncExternalStore } from "react";

/** Resposta do visitante à contagem de visitas, guardada só neste aparelho. "ask": ainda não respondeu. */
export type Consent = "yes" | "no" | "ask";
const KEY = "analytics";
const wake = new Set<() => void>();
let memory: Consent = "ask"; // sem armazenamento, vale só nesta visita

export function readConsent(): Consent {
  try { const x = localStorage.getItem(KEY); return x === "yes" || x === "no" ? x : memory; } catch { return memory; }
}
export function setConsent(x: "yes" | "no") {
  memory = x;
  try { localStorage.setItem(KEY, x); } catch { /* sem armazenamento */ }
  wake.forEach((f) => f());
}
const subscribe = (f: () => void) => {
  wake.add(f); addEventListener("storage", f);
  return () => { wake.delete(f); removeEventListener("storage", f); };
};
/** null no servidor e até a tela montar. */
export const useConsent = () => useSyncExternalStore<Consent | null>(subscribe, readConsent, () => null);
