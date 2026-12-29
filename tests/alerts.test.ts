import { describe, expect, it } from "vitest";
import { droughtLimit, evaluate, evaluateCustom, parseRules, riseLimit, type Kind } from "../src/lib/alerts";
import type { Series } from "../src/lib/series";
import { stationBySlug } from "../src/lib/stations";

const manaus = stationBySlug("manaus")!;
/** 12 anos de ciclo anual calmo, terminando com as cotas dadas. */
const serie = (end: (number | null)[]): Series => ({ start: 0, v: [...Array.from({ length: 4380 }, (_, i) => Math.round(2100 + 500 * Math.sin(i / 58))), ...end] });
const run = (end: (number | null)[], active: Kind[] = [], late = 0) => { const s = serie(end); return evaluate(manaus, s, new Set(active), s.v.length - 1 + late); };
const ramp = (a: number, b: number, n = 12) => Array.from({ length: n }, (_, i) => Math.round(a + ((b - a) * i) / (n - 1)));

describe("Regras dos alertas", () => {
  it("avisa a 50 cm da inundação, na inundação e na severa, uma vez cada", () => {
    expect(run(ramp(2690, 2701)).fire).toMatchObject([{ kind: "near", cm: 2701 }]);
    expect(run(ramp(2740, 2751), ["near"]).fire).toMatchObject([{ kind: "flood" }]);
    expect(run(ramp(2895, 2901), ["near", "flood"]).fire).toMatchObject([{ kind: "severe" }]);
    expect(run(ramp(2740, 2751), ["near", "flood"]).fire).toEqual([]);
  });
  it("já acima de duas referências, manda só o aviso mais grave", () => {
    const r = run(ramp(2750, 2760));
    expect(r.fire.map((a) => a.kind)).toEqual(["flood"]);
    expect(r.on).toEqual(["near", "flood"]);
  });
  it("só rearma depois de baixar 30 cm", () => {
    expect(run(ramp(2735, 2725), ["near", "flood"]).off).toEqual([]);
    expect(run(ramp(2735, 2719), ["near", "flood"]).off).toEqual(["flood"]);
  });
  it("avisa subida rápida quando dura mais de um dia", () => {
    const limit = riseLimit(serie([]))!;
    expect(limit).toBeGreaterThan(40);
    expect(run(ramp(1800, 1800 + limit * 2, 12)).fire).toMatchObject([{ kind: "rise" }]);
    expect(run([...ramp(1800, 1800, 11), 1800 + 70]).fire).toEqual([]);
    expect(run(ramp(1800, 1802), ["rise"]).off).toEqual(["rise"]);
  });
  it("exige confirmação em estação diária mesmo com lacuna de um dia, mas libera em semanal", () => {
    const limit = riseLimit(serie([]))!;
    // Estação diária com 1 dia sem leitura (gap=2) não dispara sem a leitura anterior confirmar.
    const end = [...ramp(1800, 1800, 10), null, 1800 + limit + 5];
    expect(run(end).fire).toEqual([]);
    const weekly = stationBySlug("sao-gabriel")!;
    const s = serie(end);
    expect(evaluate(weekly, s, new Set(), s.v.length - 1).fire).toMatchObject([{ kind: "rise" }]);
  });
  it("não avisa em estação abaixo de barragem", () => {
    const s = serie([...Array.from({ length: 6 }, () => 1500), 1500, 1500]);
    expect(evaluate(stationBySlug("tabatinga")!, s, new Set(), s.v.length - 1).fire).not.toEqual([]);
    expect(evaluate(stationBySlug("cachoeira-morena")!, s, new Set(), s.v.length - 1).fire).toEqual([]);
  });
  it("avisa seca severa nas 10% piores mínimas, exige confirmação e rearma ao subir 30 cm", () => {
    const limit = droughtLimit(serie([]))!;
    expect(limit).toBe(1600);
    expect(run(ramp(1630, 1595)).fire).toMatchObject([{ kind: "drought", cm: 1595 }]);
    // Queda brusca em um único dia não dispara sem confirmação.
    expect(run([...ramp(1700, 1700, 11), 1595]).fire).toEqual([]);
    // Só rearma depois de subir mais de 30 cm acima da referência.
    expect(run(ramp(1610, 1625), ["drought"]).off).toEqual([]);
    expect(run(ramp(1610, 1635), ["drought"]).off).toEqual(["drought"]);
    // Histórico curto não gera limite de seca severa.
    expect(droughtLimit({ start: 0, v: Array.from({ length: 2000 }, () => 1800) })).toBeNull();
  });
  it("ignora salto do sensor e leitura velha", () => {
    expect(run([...ramp(2600, 2600, 11), 2760]).fire).toEqual([]);
    expect(run([...ramp(2700, 2700, 11), 2760], ["near"]).fire).toEqual([]);
    expect(run(ramp(2740, 2751), [], 6).fire).toEqual([]);
  });

  it("valida, deduplica e limita regras personalizadas em parseRules", () => {
    const out = parseRules([
      { slug: "manaus", dir: "above", cm: 2750.4 },
      { slug: "manaus", dir: "above", cm: 2750 }, // duplicada
      { slug: "invalida", dir: "above", cm: 1000 },
      { slug: "itacoatiara", dir: "sideways", cm: 300 },
      { slug: "itacoatiara", dir: "below", cm: 99999 },
      { slug: "itacoatiara", dir: "below", cm: 300 },
    ]);
    expect(out).toEqual([
      { slug: "manaus", dir: "above", cm: 2750 },
      { slug: "itacoatiara", dir: "below", cm: 300 },
    ]);
    // Limite máximo de 10 regras.
    const many = Array.from({ length: 15 }, (_, i) => ({ slug: "manaus", dir: "above", cm: 1000 + i * 50 }));
    expect(parseRules(many)).toHaveLength(10);
  });

  it("avalia alertas personalizados (subida, descida, confirmação e histerese de 30 cm)", () => {
    const sUp = serie(ramp(1710, 1755));
    expect(evaluateCustom(sUp, { dir: "above", targetCm: 1750, armed: true }, sUp.v.length - 1).action).toBe("fire");
    expect(evaluateCustom(sUp, { dir: "above", targetCm: 1750, armed: false }, sUp.v.length - 1).action).toBe("keep");
    // Ainda não recuou 30 cm: permanece desarmado.
    const sStay = serie(ramp(1740, 1725));
    expect(evaluateCustom(sStay, { dir: "above", targetCm: 1750, armed: false }, sStay.v.length - 1).action).toBe("keep");
    // Recuou mais de 30 cm: rearma.
    const sRearm = serie(ramp(1730, 1715));
    expect(evaluateCustom(sRearm, { dir: "above", targetCm: 1750, armed: false }, sRearm.v.length - 1).action).toBe("rearm");
    // Regra "below": dispara ao baixar e rearma ao subir > 30 cm.
    const sDown = serie(ramp(520, 490));
    expect(evaluateCustom(sDown, { dir: "below", targetCm: 500, armed: true }, sDown.v.length - 1).action).toBe("fire");
    const sDownRearm = serie(ramp(510, 535));
    expect(evaluateCustom(sDownRearm, { dir: "below", targetCm: 500, armed: false }, sDownRearm.v.length - 1).action).toBe("rearm");
  });
});
