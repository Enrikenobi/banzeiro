import { describe, expect, it } from "vitest";
import { daysSince, LATE } from "../src/lib/late";
import { toDay } from "../src/lib/series";

describe("Idade da leitura", () => {
  it("conta os dias pelo calendário de Brasília", () => {
    const day = toDay("2026-12-21");
    expect(daysSince(day, Date.parse("2026-12-27T18:00:00Z"))).toBe(6);
    // 02:00 UTC ainda é o dia anterior em Brasília.
    expect(daysSince(day, Date.parse("2026-12-22T02:00:00Z"))).toBe(0);
    expect(daysSince(toDay("2026-12-25"), Date.parse("2026-12-27T18:00:00Z"))).toBeLessThan(LATE);
  });
});
