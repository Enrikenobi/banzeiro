"use client";
import { useSyncExternalStore } from "react";

export type Theme = "auto" | "light" | "dark";
const saved = (): Theme => { try { const x = localStorage.getItem("theme"); return x === "light" || x === "dark" ? x : "auto"; } catch { return "auto"; } };
const wake = new Set<() => void>();

function apply() {
  const root = document.documentElement, x = saved();
  root.dataset.theme = x === "auto" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : x;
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
  try { if (x === "auto") localStorage.removeItem("theme"); else localStorage.setItem("theme", x); } catch { /* sem armazenamento, vale só nesta tela */ }
  apply();
}
if (typeof window !== "undefined") {
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", apply);
  addEventListener("storage", (e) => { if (e.key === "theme") apply(); });
}
const sub = (f: () => void) => { wake.add(f); return () => { wake.delete(f); }; };
export const useTheme = () => useSyncExternalStore(sub, saved, () => "auto" as Theme);
export const useDark = () => useSyncExternalStore(sub, () => document.documentElement.dataset.theme === "dark", () => false);
