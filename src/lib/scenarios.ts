import { quantile, yearly } from "./analysis";
import { at, near, sameDate, yearOf, type Series } from "./series";

export type FcPoint = { h: number; cm: number; lo: number; hi: number };

export type ThresholdHit = {
  targetCm: number;
  dir: "above" | "below";
  already: boolean;
  /** Primeiro dia (1..30) em que a previsão central cruza a cota. */
  centerDay: number | null;
  /** Primeiro dia (1..30) em que a faixa provável de risco (p90 na cheia, p10 na seca) cruza a cota. */
  riskDay: number | null;
};

/** Avalia se e em quantos dias a previsão de 30 dias cruza uma cota de referência. */
export function daysToThreshold(baseCm: number, points: FcPoint[], targetCm: number, dir: "above" | "below"): ThresholdHit {
  const hit = (v: number) => (dir === "above" ? v >= targetCm : v <= targetCm);
  if (hit(baseCm)) return { targetCm, dir, already: true, centerDay: 0, riskDay: 0 };
  let centerDay: number | null = null;
  let riskDay: number | null = null;
  for (const p of points) {
    if (centerDay === null && hit(p.cm)) centerDay = p.h;
    if (riskDay === null && hit(dir === "above" ? p.hi : p.lo)) riskDay = p.h;
  }
  return { targetCm, dir, already: false, centerDay, riskDay };
}

export type ScenarioCurve = {
  id: "median" | "high" | "low" | "drought23";
  year?: number;
  /** Variação acumulada em cm em relação à data-base (índice 0..horizon). */
  deltas: (number | null)[];
};

function yearDeltas(s: Series, year: number, day: number, horizon: number): (number | null)[] | null {
  const baseDay = sameDate(day, year);
  const base = near(s, baseDay, 3);
  if (base === null) return null;
  const deltas: (number | null)[] = [0];
  let valid = 0;
  for (let h = 1; h <= horizon; h++) {
    const v = at(s, baseDay + h) ?? (h % 5 === 0 ? near(s, baseDay + h, 2) : null);
    if (v === null) deltas.push(null);
    else { deltas.push(Math.round(v - base)); valid++; }
  }
  return valid >= Math.min(20, horizon / 3) ? deltas : null;
}

/** Calcula trajetórias históricas (média e anos marcantes) a partir da mesma época do ano. */
export function historicalTrajectories(s: Series, day: number, horizon = 90): ScenarioCurve[] {
  const ys = yearly(s);
  if (ys.length < 5) return [];
  const curYear = yearOf(day);
  const out: ScenarioCurve[] = [];

  // Mediana das variações de todos os outros anos na mesma data do calendário.
  const medianDeltas: (number | null)[] = [0];
  let hasMedian = false;
  for (let h = 1; h <= horizon; h++) {
    const vals: number[] = [];
    for (const y of ys) {
      if (y.year === curYear) continue;
      const d0 = sameDate(day, y.year);
      const a = near(s, d0, 2);
      const b = near(s, d0 + h, 2);
      if (a !== null && b !== null) vals.push(b - a);
    }
    if (vals.length >= 5) {
      vals.sort((a, b) => a - b);
      medianDeltas.push(Math.round(quantile(vals, 0.5)));
      hasMedian = true;
    } else medianDeltas.push(null);
  }
  if (hasMedian) out.push({ id: "median", deltas: medianDeltas });

  const high = ys.reduce((a, b) => (b.max > a.max ? b : a));
  const full = ys.filter((y) => y.complete || y.days > 200);
  const low = (full.length ? full : ys).reduce((a, b) => (b.min < a.min ? b : a));

  const seen = new Set<number>();
  const addYear = (id: "high" | "low" | "drought23", year: number) => {
    if (year === curYear || seen.has(year)) return;
    const deltas = yearDeltas(s, year, day, horizon);
    if (deltas) { seen.add(year); out.push({ id, year, deltas }); }
  };

  addYear("high", high.year);
  if (ys.some((y) => y.year === 2023) && low.year !== 2023) addYear("drought23", 2023);
  addYear("low", low.year);
  return out;
}

export type ScenarioProjection = {
  id: "forecast" | ScenarioCurve["id"];
  year?: number;
  already: boolean;
  days: number | null;
  riskDays: number | null;
  cm30: number | null;
  cm60: number | null;
};

/** Simula em quantos dias uma cota-alvo seria atingida em cada cenário (previsão e ritmos históricos). */
export function projectTarget(
  baseCm: number,
  targetCm: number,
  points: FcPoint[],
  curves: ScenarioCurve[],
  forcedDir?: "above" | "below",
): { dir: "above" | "below"; already: boolean; rows: ScenarioProjection[] } {
  const dir = forcedDir ?? (targetCm >= baseCm ? "above" : "below");
  const hit = (v: number) => (dir === "above" ? v >= targetCm : v <= targetCm);
  const already = hit(baseCm);

  const fcHit = daysToThreshold(baseCm, points, targetCm, dir);
  const p30 = points[points.length - 1];
  const rows: ScenarioProjection[] = [{
    id: "forecast",
    already: fcHit.already,
    days: fcHit.centerDay,
    riskDays: fcHit.riskDay,
    cm30: p30 ? Math.round(p30.cm) : null,
    cm60: null,
  }];

  for (const c of curves) {
    let days: number | null = already ? 0 : null;
    if (!already) {
      for (let h = 1; h < c.deltas.length; h++) {
        const d = c.deltas[h];
        if (d !== null && hit(baseCm + d)) { days = h; break; }
      }
    }
    const atH = (h: number) => {
      for (let k = 0; k <= 2; k++) {
        const v = c.deltas[h + k] ?? c.deltas[h - k];
        if (v !== null && v !== undefined) return Math.round(baseCm + v);
      }
      return null;
    };
    rows.push({
      id: c.id,
      year: c.year,
      already,
      days,
      riskDays: null,
      cm30: atH(30),
      cm60: atH(60),
    });
  }
  return { dir, already, rows };
}
