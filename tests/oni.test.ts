import { describe, expect, it } from "vitest";
import { parseOni } from "../src/lib/oni";

const S = ["DJF", "JFM", "FMA", "MAM", "AMJ", "MJJ", "JJA", "JAS", "ASO", "SON", "OND", "NDJ"];
const text = " SEAS  YR   TOTAL   ANOM\n" + Array.from({ length: 900 }, (_, i) => `  ${S[i % 12]} ${1950 + Math.floor(i / 12)}  25.01  ${i % 2 ? "-1.32" : " 0.50"}`).join("\n") + "\n";
describe("Índice do El Niño", () => {
  it("lê o valor pelo mês central do trimestre", () => {
    const r = parseOni(text);
    expect(r).toHaveLength(900);
    expect(r[0]).toEqual({ month: 1950 * 12, value: 0.5 });
    expect(r[9]).toEqual({ month: 1950 * 12 + 9, value: -1.32 });
  });
  it("recusa arquivo que mudou de formato", () => expect(() => parseOni("<html></html>")).toThrow());
});
