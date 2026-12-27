"use client";
import { useSyncExternalStore } from "react";

export type Theme = "auto" | "light" | "dark";
let mem: Theme | null = null;
const saved = (): Theme => {
  try {
    const x = localStorage.getItem("theme");
    return x === "light" || x === "dark" ? x : "auto";
  } catch {
    return mem ?? "auto";
  }
};
const resolved = (): "dark" | "light" => {
  const x = saved();
  return x === "auto" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : x;
};
const wake = new Set<() => void>();

export function syncTheme() {
  const root = document.documentElement, want = resolved();
  if (root.dataset.theme !== want) root.dataset.theme = want;
  // Na página inicial, quem pinta a barra do celular é a cena.
  if (!document.querySelector(".encontro")) paintBar("--ceu");
  wake.forEach((f) => f());
}
/** Barra de status do celular na cor do topo. */
export function paintBar(name: string) {
  const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const c = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (bar && c) bar.content = c;
}
export function setTheme(x: Theme) {
  mem = x;
  try { if (x === "auto") localStorage.removeItem("theme"); else localStorage.setItem("theme", x); } catch { /* sem armazenamento, vale nesta aba */ }
  syncTheme();
}
if (typeof window !== "undefined") {
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", syncTheme);
  addEventListener("storage", (e) => { if (e.key === "theme") { mem = null; syncTheme(); } });
  // Ao trocar de idioma, o Next.js reconcilia o <html> e pode limpar data-theme; restaura antes da próxima pintura.
  new MutationObserver(() => {
    const want = resolved();
    if (document.documentElement.dataset.theme !== want) {
      document.documentElement.dataset.theme = want;
      wake.forEach((f) => f());
    }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "lang"] });
}
const sub = (f: () => void) => { wake.add(f); return () => { wake.delete(f); }; };
export const useTheme = () => useSyncExternalStore(sub, saved, () => "auto" as Theme);
export const useDark = () => useSyncExternalStore(sub, () => resolved() === "dark", () => false);
