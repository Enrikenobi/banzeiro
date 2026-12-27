import { describe, expect, it } from "vitest";
import { byDay, kindOf, outlookNow, parseWeather, type Hour } from "../src/lib/weather";

const T0 = Date.UTC(2026, 11, 28, 4) / 3_600_000; // meia-noite em Manaus
const hour = (i: number, o: Partial<Hour> = {}): Hour => ({ at: T0 + i, span: 1, temp: 26, lo: 26, hi: 26, rain: 0, kind: "clear", ...o });
describe("Tempo em Manaus", () => {
  it("traduz o símbolo do MET Norway", () => {
    expect(["clearsky_day", "fair_night", "partlycloudy_day", "fog", "lightrainshowers_day", "heavyrainandthunder"].map(kindOf)).toEqual(["clear", "clear", "partly", "cloudy", "rain", "storm"]);
  });
  it("usa a hora seguinte e, sem ela, as 6 seguintes", () => {
    const next = (mm: number) => ({ summary: { symbol_code: "rain" }, details: { precipitation_amount: mm, air_temperature_max: 33, air_temperature_min: 24 } });
    const timeseries = Array.from({ length: 30 }, (_, i) => ({ time: new Date((T0 + i) * 3_600_000).toISOString(), data: { instant: { details: { air_temperature: 28 } }, ...(i < 29 ? { next_1_hours: next(1) } : {}), next_6_hours: next(6) } }));
    const r = parseWeather({ properties: { timeseries } });
    expect(r[0]).toEqual({ at: T0, span: 1, temp: 28, lo: 28, hi: 28, rain: 1, kind: "rain" });
    expect(r[29]).toMatchObject({ span: 6, hi: 33, lo: 24, rain: 6 });
  });
  it("recusa resposta em outro formato", () => expect(() => parseWeather({})).toThrow());
  it("resume o dia de Manaus", () => {
    const hs = Array.from({ length: 48 }, (_, i) => hour(i, i === 15 ? { rain: 4, kind: "storm" } : i === 14 ? { temp: 33, hi: 33 } : i >= 24 ? { kind: "partly" } : {}));
    const [a, b] = byDay(hs, Math.floor((T0 - 4) / 24), 3);
    expect(a).toMatchObject({ kind: "storm", rain: 4, hi: 33, lo: 26 });
    expect(b).toMatchObject({ kind: "partly", rain: 0 });
  });
  it("acha a próxima chuva em até 12 horas", () => {
    const hs = Array.from({ length: 30 }, (_, i) => hour(i, i === 5 ? { rain: 0.2, kind: "rain" } : i === 9 ? { rain: 2, kind: "rain" } : {}));
    expect(outlookNow(hs, T0 + 1.5)).toMatchObject({ wet: false, next: T0 + 9 });
    expect(outlookNow(hs, T0 + 9.2)).toMatchObject({ wet: true, next: null });
    expect(outlookNow(hs, T0 + 40)).toBeNull();
  });
});
