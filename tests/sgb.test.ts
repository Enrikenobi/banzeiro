import { describe, expect, it } from "vitest";
import { parseList, readingsFrom, rowsFromItems } from "../src/lib/sgb";

const row = (y: number, ...cells: string[]) => cells.map((str, i) => ({ str, x: i * 50, y: y + (i % 2) }));

describe("Boletim do SGB", () => {
  it("lista os boletins em ordem, sem repetir", () => {
    const a = "boletins/Amazonas/20261222_16-20261222 - 161440.pdf", b = "boletins/Amazonas/20261216_14-20261216 - 143842.pdf";
    expect(parseList(`<a href='${a}'>x</a><a href='${b}'>y</a><a href='${a}'>z</a>`)).toEqual([{ day: "2026-12-16", url: b }, { day: "2026-12-22", url: a }]);
  });
  it("remonta as linhas da tabela e ignora o resto", () => {
    const items = [...row(100, "Data", "Cota"), ...row(80, "S. G. C. (Negro)", "22/12/26", "690", "11/06/21", "1268", "-578"), ...row(60, "Parintins (Amazonas)", "01/12/26", "-53", "30/05/21", "947")].reverse();
    expect(rowsFromItems(items)).toEqual([{ name: "S. G. C. (Negro)", day: "2026-12-22", cm: 690 }, { name: "Parintins (Amazonas)", day: "2026-12-01", cm: -53 }]);
  });
  it("descarta a cota repetida da semana anterior", () => {
    const b = (day: string, cm: number) => [{ name: "Itapeuá (Solimões)", day, cm }];
    const r = readingsFrom([b("2026-01-13", 686), b("2026-01-20", 686), [], b("2026-01-27", 784)], "Itapeua (Solimoes)");
    expect(r.map((x) => [x.day, x.cm])).toEqual([["2026-01-13", 686], ["2026-01-27", 784]]);
  });
  it("deduplica retificações na mesma data mantendo o boletim mais recente", () => {
    const b = (day: string, cm: number) => [{ name: "Itapeuá (Solimões)", day, cm }];
    const r = readingsFrom([b("2026-01-20", 686), b("2026-01-20", 692)], "Itapeua (Solimoes)");
    expect(r).toEqual([{ day: "2026-01-20", cm: 692, source: "sgb" }]);
  });
});
