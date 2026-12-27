import { describe, expect, it } from "vitest";
import { dicts, LANGS } from "../src/i18n";

function flatten(obj: unknown, prefix = ""): [string, string][] {
  if (typeof obj === "string") return [[prefix, obj]];
  if (Array.isArray(obj)) return obj.flatMap((v, i) => flatten(v, `${prefix}[${i}]`));
  if (obj && typeof obj === "object") return Object.entries(obj).flatMap(([k, v]) => flatten(v, prefix ? `${prefix}.${k}` : k));
  return [];
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("Internacionalização", () => {
  const base = new Map(flatten(dicts.pt));
  for (const lang of LANGS.filter((l) => l !== "pt")) {
    it(`${lang} mantém exatamente as mesmas chaves e variáveis de pt`, () => {
      const cur = new Map(flatten(dicts[lang]));
      expect([...cur.keys()].sort()).toEqual([...base.keys()].sort());
      for (const [key, ptVal] of base) {
        const val = cur.get(key)!;
        expect(val.trim().length, `${lang}.${key} vazio`).toBeGreaterThan(0);
        expect(placeholders(val), `placeholders em ${lang}.${key}`).toEqual(placeholders(ptVal));
      }
    });
  }
});
