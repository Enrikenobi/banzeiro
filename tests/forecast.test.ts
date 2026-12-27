import { describe, expect, it } from "vitest";
import { CHECKED, forecast, rowsToLog, solve } from "../src/lib/forecast";
import { dayOf, toDay, type Series } from "../src/lib/series";

const start = dayOf(1980, 0, 1), end = toDay("2026-12-24"), DELAY = 12;
/** Ruído suave e irregular, igual a cada execução. */
const wave = (d: number) => 90 * Math.sin(d / 23.7) * Math.sin(d / 71.3 + 1) + 60 * Math.sin(d / 14.9 + 2) * Math.sin(d / 201);
const season = (d: number) => 2200 + 500 * Math.sin((2 * Math.PI * d) / 365.25);
const make = (f: (d: number) => number, last = end): Series => ({ start, v: Array.from({ length: last - start + 1 }, (_, i) => Math.round(f(start + i))) });
// O que passa rio acima chega DELAY dias depois.
const down = (d: number) => season(d) + wave(d), up = (d: number) => 900 + wave(d + DELAY);

describe("Previsão com estações rio acima", () => {
  const alone = forecast("baixo", make(down))!;
  const both = forecast("baixo", make(down), [{ station: "cima", series: make(up) }])!;
  it("usa a água que ainda vai chegar", () => {
    expect(alone.points[6].mae).toBeLessThan(alone.points[6].naive);
    expect(both.points[6].mae).toBeLessThan(alone.points[6].mae * 0.8);
    expect(Math.abs(both.points[6].cm - down(end + 7))).toBeLessThan(60);
  });
  it("as parcelas somam a previsão", () => {
    for (const h of [0, 6, 29]) expect(both.cm + both.base[h] + both.inputs.reduce((a, u) => a + u.effect[h], 0)).toBeCloseTo(both.points[h].cm);
    expect(both.inputs.map((u) => u.station)).toEqual(["baixo", "cima"]);
  });
  it("guarda a previsão de cada prazo como foi publicada", () => {
    const rows = rowsToLog(both);
    expect(rows.map((r) => r.horizon)).toEqual(CHECKED);
    expect(rows[2]).toEqual({ horizon: 7, base: both.cm, cm: both.points[6].cm, lo: both.points[6].lo, hi: both.points[6].hi });
  });
  it("aceita leitura atrasada e deixa de fora a que parou", () => {
    const late = forecast("baixo", make(down), [{ station: "cima", series: make(up, end - 5) }])!;
    expect(late.inputs[1].day).toBe(end - 5);
    const dead = forecast("baixo", make(down), [{ station: "cima", series: make(up, end - 40) }])!;
    expect(dead.inputs).toHaveLength(1);
    expect(dead.points[6].cm).toBeCloseTo(alone.points[6].cm);
  });
  it("solve não produz NaN em matriz singular", () => {
    const x = solve([[1, 0], [0, 0]], [[3], [0]]);
    expect(x).toEqual([[3], [0]]);
  });
  it("não inventa previsão com pouco histórico", () => {
    const s = make(down);
    expect(forecast("x", { start: end - 1500, v: s.v.slice(-1501) })).toBeNull();
    expect(forecast("x", { start: 0, v: [] })).toBeNull();
  });
});
