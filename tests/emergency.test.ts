import { describe, expect, it } from "vitest";
import geo from "../src/data/municipios.json";
import { actsFor, BULLETIN, cityOf, counts, endOf, FEDERAL_ACTS, STATE_ACTS } from "../src/lib/emergency";
import { isoDay, toDay } from "../src/lib/series";
import { STATIONS } from "../src/lib/stations";

const slugs = new Set(geo.cities.map((c) => c.slug));
describe("Situação das cidades", () => {
  it("tem as 62 cidades, com os totais do boletim", () => {
    expect(slugs.size).toBe(62);
    expect(counts()).toEqual({ normal: 0, watch: 0, alert: 7, emergency: 55, calamity: 0 });
  });
  it("só cita cidades e estações que existem", () => {
    for (const a of [...STATE_ACTS, ...FEDERAL_ACTS]) if (a.cities !== "all") for (const c of a.cities) expect(slugs, c).toContain(c);
    expect(Object.keys(BULLETIN.status).sort()).toEqual([...slugs].sort());
  });
  it("acha a cidade de cada estação", () => {
    expect(Object.fromEntries(STATIONS.slice(0, 12).map((s) => [s.slug, cityOf(s)]))).toEqual({
      manaus: "manaus", manacapuru: "manacapuru", barcelos: "barcelos", tapuruquara: "santa-isabel-do-rio-negro", "sao-gabriel": "sao-gabriel-da-cachoeira",
      tabatinga: "tabatinga", "fonte-boa": "fonte-boa", itapeua: "coari", careiro: "careiro-da-varzea", itacoatiara: "itacoatiara", parintins: "parintins", obidos: undefined,
    });
  });
  it("tira o decreto depois do prazo", () => {
    expect(isoDay(endOf(STATE_ACTS[0])!)).toBe("2027-03-20");
    expect(actsFor(STATE_ACTS, "manaus", toDay("2026-12-29"))).toHaveLength(2);
    expect(actsFor(STATE_ACTS, "manaus", toDay("2027-03-21"))).toHaveLength(1);
    expect(actsFor(STATE_ACTS, "barcelos", toDay("2027-03-21"))).toHaveLength(0);
  });
  it("localiza portaria federal para 58 cidades", () => {
    const day = toDay("2026-12-29"), missing = geo.cities.filter((c) => !actsFor(FEDERAL_ACTS, c.slug, day).length).map((c) => c.slug);
    expect(missing).toEqual(["anori", "fonte-boa", "sao-sebastiao-do-uatuma", "tabatinga"]);
  });
  it("separa estado e União: Beruri está em alerta no boletim e tem portaria federal", () => {
    expect(BULLETIN.status.beruri).toBe("alert");
    expect(actsFor(FEDERAL_ACTS, "beruri", toDay("2026-12-29")).map((a) => a.no)).toEqual(["4.032", "3.655"]);
  });
});
