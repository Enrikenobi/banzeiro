import { describe, expect, it } from "vitest";
import { LANGS } from "../src/i18n";
import { buildBulletins } from "../src/lib/bulletin";
import { daysToThreshold, historicalTrajectories, projectTarget } from "../src/lib/scenarios";
import { buildSeries, isoDay, toDay } from "../src/lib/series";

describe("Simulador de cenários e cotas críticas", () => {
  const fcPoints = Array.from({ length: 30 }, (_, i) => {
    const h = i + 1;
    return { h, cm: 2000 + h * 10, lo: 2000 + h * 6, hi: 2000 + h * 15 };
  });

  it("calcula centerDay e riskDay corretamente na subida e na descida", () => {
    const hit = daysToThreshold(2000, fcPoints, 2150, "above");
    expect(hit).toEqual({ targetCm: 2150, dir: "above", already: false, centerDay: 15, riskDay: 10 });

    const riskOnly = daysToThreshold(2000, fcPoints, 2360, "above");
    expect(riskOnly.centerDay).toBeNull();
    expect(riskOnly.riskDay).toBe(24);

    const already = daysToThreshold(2800, fcPoints, 2750, "above");
    expect(already.already).toBe(true);
    expect(already.centerDay).toBe(0);
  });

  it("extrai trajetórias históricas e projeta quantos dias faltam em cada cenário", () => {
    const rows: { day: string; cm: number }[] = [];
    const start = toDay("2018-01-01");
    const end = toDay("2025-12-31");
    for (let d = start; d <= end; d++) {
      const date = new Date(d * 86_400_000);
      const y = date.getUTCFullYear();
      const doy = Math.floor((d - toDay(`${y}-01-01`)) % 365);
      // 2021 sobe mais forte (cheia recorde), 2024 cai mais forte (seca recorde).
      const amp = y === 2021 ? 700 : y === 2024 ? 300 : 500;
      const base = y === 2021 ? 2300 : y === 2024 ? 1400 : 2000;
      rows.push({ day: isoDay(d), cm: Math.round(base + amp * Math.sin(((doy - 60) / 365) * Math.PI * 2)) });
    }
    const s = buildSeries(rows);
    const curves = historicalTrajectories(s, toDay("2026-03-01"), 90);
    const ids = curves.map((c) => c.id);
    expect(ids).toContain("median");
    expect(ids).toContain("high");
    expect(ids).toContain("low");
    expect(ids).toContain("drought23");

    const proj = projectTarget(2000, 2150, fcPoints, curves);
    expect(proj.dir).toBe("above");
    expect(proj.already).toBe(false);
    expect(proj.rows[0]).toMatchObject({ id: "forecast", days: 15, riskDays: 10, cm30: 2300 });
    expect(proj.rows.length).toBe(1 + curves.length);
  });
});

describe("Boletim para WhatsApp e Rádio Comunitária", () => {
  it("gera ambos os formatos em todos os idiomas sem placeholders sobrando", () => {
    for (const lang of LANGS) {
      const out = buildBulletins({
        lang,
        slug: "manaus",
        name: "Manaus",
        river: "negro",
        day: toDay("2026-12-27"),
        cm: 2800,
        d7: 126,
        vsMean: 240,
        flood: 2750,
        drought: 1540,
        fc7: 2860,
        fc15: 2910,
        fc30: { cm: 2950, lo: 2890, hi: 3010 },
        url: `https://banzeiro-am.vercel.app/${lang}/previsao/manaus`,
      });
      expect(out.whatsapp).toContain("Manaus");
      expect(out.whatsapp).toContain(`/${lang}/previsao/manaus`);
      expect(out.radio).toContain("Manaus");
      expect(out.whatsapp).not.toMatch(/\{[a-z0-9_]+\}/i);
      expect(out.radio).not.toMatch(/\{[a-z0-9_]+\}/i);
    }
  });
});
