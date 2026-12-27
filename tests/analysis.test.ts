import { describe, expect, it } from "vitest";
import { dailyMeans, normals, quantile, similarYears, today, yearly } from "../src/lib/analysis";
import { outlook } from "../src/lib/outlook";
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
  it("acha anos parecidos sem usar o futuro", () => {
    const f = similarYears(s)!;
    expect(f.analogs.reduce((a, x) => a + x.weight, 0)).toBeCloseTo(1);
    for (const a of f.analogs) expect(a.day + 30).toBeLessThanOrEqual(f.day);
  });
  it("em dezembro aponta a cheia do ano seguinte e em agosto a vazante do mesmo ano", () => {
    const p = outlook("x", s)!;
    expect([p.kind, p.year]).toEqual(["peak", 2027]);
    expect(p.lo).toBeLessThanOrEqual(p.hi);
    const l = outlook("x", river(1960, "2026-08-20"))!;
    expect([l.kind, l.year]).toEqual(["low", 2026]);
  });
  it("só soma a estação rio acima quando ela diminui o erro", () => {
    // Rio acima mostra desde já o desvio que a cheia seguinte vai ter; a outra é só ruído.
    const start = dayOf(1960, 0, 1), dev = (y: number) => Math.sin(y * 12.9898) * 150;
    const make = (f: (y: number, x: number, d: number) => number): Series => ({ start, v: s.v.map((_, i) => { const d = start + i, y = new Date(d * 86_400_000).getUTCFullYear(); return Math.round(f(y, (d - dayOf(y, 0, 1)) / 365.25, d)); }) });
    const down = make((y, x) => 2200 + 500 * Math.sin(2 * Math.PI * (x - 0.2)) + dev(y) * Math.sin(Math.PI * x) ** 2);
    const useful = outlook("baixo", down, [{ station: "cima", series: make((y, x) => 900 + (x > 0.7 ? dev(y + 1) : 0)) }])!;
    const noise = outlook("baixo", down, [{ station: "cima", series: make((y, _, d) => 900 + 200 * Math.sin(d * 7.7 + y)) }])!;
    expect(useful.inputs.map((u) => u.station)).toEqual(["baixo", "cima"]);
    expect(noise.inputs.map((u) => u.station)).toEqual(["baixo"]);
    expect(useful.mae).toBeLessThan(noise.mae);
  });
  it("usa o El Niño, com o atraso de hoje, quando ele diminui o erro", () => {
    const start = dayOf(1960, 0, 1), dev = (y: number) => Math.sin(y * 12.9898) * 150;
    const down: Series = { start, v: s.v.map((_, i) => { const d = start + i, y = new Date(d * 86_400_000).getUTCFullYear(), x = (d - dayOf(y, 0, 1)) / 365.25; return Math.round(2200 + 500 * Math.sin(2 * Math.PI * (x - 0.2)) + dev(y) * Math.sin(Math.PI * x) ** 2); }) };
    // Até outubro de 2026: o último valor já diz o desvio da cheia seguinte.
    const oni = new Map(Array.from({ length: 2026 * 12 + 10 - 1960 * 12 }, (_, i) => { const m = 1960 * 12 + i; return [m, m % 12 >= 8 ? dev(Math.floor(m / 12) + 1) / 100 : 0] as const; }));
    const o = outlook("x", down, [], oni)!, alone = outlook("x", down)!;
    expect(o.inputs.map((u) => u.station)).toEqual(["x", null]);
    expect(isoDay(o.inputs[1].day)).toBe("2026-10-15");
    expect(o.mae).toBeLessThan(alone.mae * 0.5);
    expect(outlook("x", down, [], new Map([...oni].filter(([m]) => m < 2026 * 12)))!.inputs).toHaveLength(1);
  });
  it("dailyMeans bate exatamente com normals().mean e today tolera nulls no fim", () => {
    const fast = dailyMeans(s, -1), full = normals(s, -1).mean;
    for (let i = 0; i < 365; i++) expect(fast[i]).toBeCloseTo(full[i], 10);
    const withTrail: Series = { start: s.start, v: [...s.v, null, null] };
    expect(today(withTrail)?.day).toBe(lastDay(s));
    expect(today({ start: 0, v: [null, null] })).toBeNull();
  });
  it("não inventa previsão com pouco histórico", () => {
    expect(similarYears(river(2022, "2026-12-24"))).toBeNull();
    expect(today({ start: 0, v: [] })).toBeNull();
  });
});
