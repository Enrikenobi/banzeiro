import { describe, expect, it } from "vitest";
import { cleanReadings, dailyFromReadings, parseHistory, parseTelemetry } from "../src/lib/ana";

const month = (date: string, nc: number, cells: Record<string, string>) =>
  `<SerieHistorica diffgr:id="x"><EstacaoCodigo>14990000</EstacaoCodigo><NivelConsistencia>${nc}</NivelConsistencia><DataHora>${date}</DataHora>${Object.entries(cells).map(([k, v]) => `<${k}>${v}</${k}>`).join("")}</SerieHistorica>`;
const wrap = (x: string) => `<?xml version="1.0"?><DataTable xmlns="http://MRCS/"><diffgr:diffgram xmlns:diffgr="urn:x"><DocumentElement xmlns="">${x}</DocumentElement></diffgr:diffgram></DataTable>`;

describe("ANA", () => {
  it("lê meses, prefere o dado consistido e ignora dias que não existem", () => {
    const rows = parseHistory(wrap(
      month("2023-02-01 00:00:00", 1, { Cota01: "2000", Cota02: "2010", Cota30: "9999" }) +
      month("2023-02-01 00:00:00", 2, { Cota01: "2001", Cota02: "" })));
    expect(rows).toEqual([
      { day: "2023-02-01", cm: 2001, source: "consistida" },
      { day: "2023-02-02", cm: 2010, source: "bruta" },
    ]);
  });
  it("aceita um único registro e resposta vazia", () => {
    expect(parseHistory(wrap(month("2024-01-01 00:00:00", 1, { Cota31: "5" })))).toHaveLength(1);
    expect(parseHistory(wrap("<ErrorTable><Error>Não houve retorno</Error></ErrorTable>"))).toEqual([]);
  });
  it("lê telemetria no horário de Brasília e descarta leituras com defeito", () => {
    const x = (t: string, n: string) => `<DadosHidrometereologicos><CodEstacao>1</CodEstacao><DataHora>${t} </DataHora><Vazao/><Nivel>${n}</Nivel><Chuva>0.00</Chuva></DadosHidrometereologicos>`;
    const rs = parseTelemetry(wrap(x("2026-12-24 08:00:00", "1601") + x("2026-12-24 07:00:00", "1600") + x("2026-12-24 09:00:00", "0") + x("2026-12-24 10:00:00", "") + x("2026-12-24 11:00:00", "1900")));
    expect(rs[0]).toEqual({ at: "2026-12-24T07:00:00-03:00", cm: 1600 });
    const c = cleanReadings(rs, { min: 1211, max: 3002 });
    expect(c.map((r) => r.cm)).toEqual([1600, 1601]);
    expect(dailyFromReadings(c)).toEqual([{ day: "2026-12-24", cm: 1601, source: "telemetria" }]);
  });
  it("deduplica leituras no mesmo minuto mantendo a mais recente", () => {
    const x = (t: string, n: string) => `<DadosHidrometereologicos><DataHora>${t}</DataHora><Nivel>${n}</Nivel></DadosHidrometereologicos>`;
    const rs = parseTelemetry(wrap(x("2026-12-24 08:00:00", "1600") + x("2026-12-24 08:00:45", "1605")));
    expect(rs).toEqual([{ at: "2026-12-24T08:00:00-03:00", cm: 1605 }]);
  });
});
