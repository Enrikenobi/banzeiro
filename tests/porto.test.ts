import { describe, expect, it } from "vitest";
import { alignToPorto, parsePorto } from "../src/lib/porto";

const label = (x: string) => `<span class="elementor-icon-list-text">${x}</span>`;
const table = (rows: [string, string, string][]) => `<table>\n<tr><th>Dia</th><th>Cota (m)</th></tr>${rows.map((r) => `<tr class="x">${r.map((c) => `<td style="text-align: center">${c}</td>`).join("\n")}</tr>`).join("")}</table>`;

describe("Porto de Manaus", () => {
  it("usa o mês e o ano de cada tabela e ignora linhas inválidas", () => {
    const html = label("Dezembro 2026") + label("2026") + label("2º Semestre") + table([["01", "15.89", "0.00"], ["24", "18.41", "17.00"], ["32", "18.00", ""], ["25", "", ""], ["26", "184.1", ""]]) +
      label("Novembro 2026") + table([["30", "15,89", "0,00"], ["31", "15,89", "0,00"]]);
    expect(parsePorto(html)).toEqual([
      { day: "2026-11-30", cm: 1589, source: "porto" }, { day: "2026-12-01", cm: 1589, source: "porto" }, { day: "2026-12-24", cm: 1841, source: "porto" },
    ]);
  });
  it("aproxima o sensor da régua só depois da última leitura do Porto", () => {
    const s = (day: string, cm: number) => ({ day, cm, source: "telemetria" as const });
    const r = alignToPorto([s("2026-12-23", 1814), s("2026-12-24", 1829), s("2026-12-25", 1839)], [{ day: "2026-12-23", cm: 1824 }, { day: "2026-12-24", cm: 1841 }]);
    expect(r.map((x) => x.cm)).toEqual([1814, 1829, 1851]);
    expect(alignToPorto([s("2026-12-25", 1839)], [])).toEqual([s("2026-12-25", 1839)]);
  });
});
