import { en } from "./en";
import { es } from "./es";
import { pt, type Dict } from "./pt";
import { zh } from "./zh";

export const LANGS = ["pt", "en", "es", "zh"] as const;
export type Lang = (typeof LANGS)[number];
export type { Dict };
export const dicts: Record<Lang, Dict> = { pt, en, es, zh };
export const LOCALE: Record<Lang, string> = { pt: "pt-BR", en: "en-US", es: "es", zh: "zh-CN" };
export const isLang = (x: string): x is Lang => (LANGS as readonly string[]).includes(x);
