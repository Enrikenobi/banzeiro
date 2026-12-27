import { describe, expect, it } from "vitest";
import { health, type Job } from "../src/lib/health";
import { STATIONS } from "../src/lib/stations";

const now = Date.parse("2026-12-25T15:00:00Z");
const ago = (h: number) => new Date(now - h * 3_600_000);
const jobs = (over: Record<string, Date | null> = {}): Job[] => [
  { key: "porto:14990000", last_success: ago(1) },
  { key: "sgb:amazonas", last_success: ago(5) },
  { key: "weather:manaus", last_success: ago(1) },
  { key: "oni:noaa", last_success: ago(12) },
  ...STATIONS.flatMap((s) => [{ key: `live:${s.code}`, last_success: ago(1) }, { key: `history:${s.code}`, last_success: ago(100) }]),
].map((j) => (j.key in over ? { ...j, last_success: over[j.key] } : j));
const days = (manaus: string) => STATIONS.map((s) => ({ code: s.code, day: s.slug === "manaus" ? manaus : "2026-12-24" }));

describe("Situação da coleta", () => {
  it("fica em ordem com tudo recente, mesmo com estação secundária parada", () => {
    const last = days("2026-12-25").map((d) => (d.code === "14320001" ? { ...d, day: "2026-03-31" } : d));
    const h = health(jobs(), last, now);
    expect(h).toMatchObject({ ok: true, problems: [] });
    expect(h.stations.find((s) => s.name.startsWith("São Gabriel"))!.daysBehind).toBe(269);
  });
  it("avisa quando uma coleta para ou nunca deu certo", () => {
    const h = health(jobs({ "porto:14990000": ago(13), "live:14100000": null, "history:16030000": ago(241), "weather:manaus": ago(13), "oni:noaa": ago(241) }), days("2026-12-25"), now);
    expect(h.ok).toBe(false);
    expect(h.problems).toHaveLength(5);
    expect(h.problems[1]).toContain("Manacapuru");
  });
  it("avisa quando a cota de Manaus atrasa mais de dois dias", () => {
    expect(health(jobs(), days("2026-12-23"), now).ok).toBe(true);
    expect(health(jobs(), days("2026-12-22"), now).problems).toEqual(["Manaus: última cota é de 2026-12-22, há 3 dias"]);
  });
  it("trata banco vazio como problema", () => {
    expect(health([], [], now).problems).toHaveLength(8);
  });
});
