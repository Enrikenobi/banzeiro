import { describe, expect, it } from "vitest";
import { forecast, normals, outlook, quantile, today, yearly } from "../src/lib/analysis";
import { at, buildSeries, despike, calendarIndex, dayOf, isoDay, lastDay, toDay, type Series } from "../src/lib/series";

/** Rio sintético: onda anual mais um desvio próprio de cada ano. */
function river(from: number, to: string, noise = 60): Series {
  const start = dayOf(from, 0, 1), end = toDay(to);
  const dev = (y: number) => Math.sin(y * 12.9898) * noise;
  return { start, v: Array.from({ length: end - start + 1 }, (_, i) => {
    const d = start + i, y = new Date(d * 86_400_000).getUTCFullYear();
    const frac = (d - dayOf(y, 0, 1)) / 365.25;
    return Math.round(2200 + 500 * Math.sin(2 * Math.PI * (frac - 0.2)) + dev(y) * (1 - frac) + dev(y + 1) * frac);
  }) };
}

describe("série", () => {
  it("tira o pico isolado e mantém a mudança que dura", () => {
    expect(despike({ start: 0, v: [100, 101, 102, 900, 103, 104, 105] }).v[3]).toBeNull();
    const step = [100, 100, 100, 400, 400, 400, 400];
    expect(despike({ start: 0, v: step }).v).toEqual(step);
  });
  it("preenche lacunas com null e mantém as datas", () => {
    const s = buildSeries([{ day: "2024-02-28", cm: 10 }, { day: "2024-03-01", cm: 12 }]);
    expect(s.v).toEqual([10, null, 12]);
    expect(isoDay(lastDay(s))).toBe("2024-03-01");
  });
  it("alinha 29 de fevereiro e 31 de dezembro ao calendário de 365 dias", () => {
    expect(calendarIndex(toDay("2024-02-29"))).toBe(calendarIndex(toDay("2024-02-28")));
    expect(calendarIndex(toDay("2024-12-31"))).toBe(364);
    expect(calendarIndex(toDay("2024-03-01"))).toBe(calendarIndex(toDay("2023-03-01")));
  });
});

describe("análise", () => {
  const s = river(1960, "2026-12-24");
  it("quantis interpolados", () => expect(quantile([0, 10], 0.25)).toBe(2.5));
  it("recordes anuais e ano incompleto", () => {
    const ys = yearly(river(2000, "2002-03-01"));
    expect(ys.map((y) => y.complete)).toEqual([true, true, false]);
  });
  it("compara a data de hoje com os outros anos", () => {
    const t = today(s)!;
    expect(t.yearsCompared).toBe(66);
    expect(t.lower + t.higher).toBeLessThanOrEqual(66);
    expect(t.d7).toBe(t.cm - at(s, t.day - 7)!);
  });
  it("faixa normal não usa o ano excluído", () => {
    const n = normals(s, 2026);
    expect(n.years).toBe(66);
    expect(n.p10[100]).toBeLessThanOrEqual(n.p90[100]);
  });
  it("prevê melhor do que supor que nada muda, sem usar o futuro", () => {
    const f = forecast(s)!;
    expect(f.points).toHaveLength(30);
    expect(f.analogs.reduce((a, x) => a + x.weight, 0)).toBeCloseTo(1);
    for (const a of f.analogs) expect(a.day + 30).toBeLessThanOrEqual(f.day);
    expect(f.points[29].mae).toBeLessThan(f.points[29].naive);
    const real = river(1960, "2027-01-23").v.at(-1)!;
    expect(Math.abs(f.points[29].cm - real)).toBeLessThan(80);
  });
  it("em dezembro aponta a cheia do ano seguinte e em agosto a vazante do mesmo ano", () => {
    const p = outlook(s)!;
    expect([p.kind, p.year]).toEqual(["peak", 2027]);
    expect(p.lo).toBeLessThanOrEqual(p.hi);
    const l = outlook(river(1960, "2026-08-20"))!;
    expect([l.kind, l.year]).toEqual(["low", 2026]);
  });
  it("não inventa previsão com pouco histórico", () => {
    expect(forecast(river(2022, "2026-12-24"))).toBeNull();
    expect(today({ start: 0, v: [] })).toBeNull();
  });
});
