import { HORIZON, mean, quantile, yearly } from "./analysis";
import { at, lastDay, near, sameDate, type Series } from "./series";

/** Dias para cada lado da data de hoje que entram no ajuste, e o passo entre eles. */
const WINDOW = 45, STEP = 5;
/** Regularização da regressão (ridge): evita pesos exagerados em estações que sobem juntas. */
const LAMBDA = 0.03;
/** Estação rio acima sem leitura há mais tempo que isto fica fora da conta. */
export const MAX_LAG = 10;
/** Um ano só entra no teste com datas a até este tanto de dias da de hoje. */
const TEST_WINDOW = 15, TEST_YEARS = 30;

type Three = [level: number, d7: number, d20: number];
const three = (s: Series, day: number): Three | null => {
  const a = at(s, day), b = near(s, day - 7, 1), c = near(s, day - 20, 3);
  return a === null || b === null || c === null ? null : [a, a - b, a - c];
};

export type Input<T> = { station: T; day: number; values: Three; /** Quanto a estação soma à variação prevista, por prazo. */ effect: number[] };
export type Forecast<T> = {
  day: number; cm: number;
  /** Variação esperada nesta época com todas as estações na média, por prazo. */
  base: number[];
  /** A própria estação e depois as de rio acima. */
  inputs: Input<T>[];
  points: { h: number; cm: number; lo: number; hi: number; lo50: number; hi50: number; mae: number; naive: number }[];
  tests: number; years: number; from: number;
};

/** Resolve A·X = B por eliminação de Gauss com pivô. B tem uma coluna por prazo. */
export function solve(A: number[][], B: number[][]): number[][] {
  const n = A.length, m = A.map((r, i) => [...r, ...B[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let j = i + 1; j < n; j++) if (Math.abs(m[j][i]) > Math.abs(m[p][i])) p = j;
    [m[i], m[p]] = [m[p], m[i]];
    if (Math.abs(m[i][i]) < 1e-12) continue;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const f = m[j][i] / m[i][i];
      if (f) for (let k = i; k < m[j].length; k++) m[j][k] -= f * m[i][k];
    }
  }
  return m.map((r, i) => r.slice(n).map((x) => (Math.abs(r[i]) < 1e-12 ? 0 : x / r[i])));
}

type Row = { q: number; x: number[]; y: number[] };

/** Variação real nos dias 1 a 30 depois de `day`. */
function future(s: Series, day: number): number[] | null {
  const now = at(s, day), out: number[] = [];
  for (let h = 1; h <= HORIZON; h++) {
    const x = near(s, day + h, 2);
    if (x === null || now === null) return null;
    out.push(x - now);
  }
  return out;
}

/**
 * Regressão linear ridge, uma por prazo: variação futura em função da cota e das variações em 7 e 20 dias
 * da própria estação e das de rio acima. Treina só com datas desta época do ano. O atraso da última
 * leitura de cada estação é repetido no treino, para o erro medido valer para as condições de hoje.
 */
export function forecast<T>(station: T, s: Series, upstream: { station: T; series: Series }[] = []): Forecast<T> | null {
  if (!s.v.length) return null;
  const origin = lastDay(s);
  const src = [{ station, series: s }, ...upstream.filter((u) => u.series.v.length)].flatMap((u) => {
    const lag = Math.max(0, origin - lastDay(u.series));
    let back = lag;
    while (back <= MAX_LAG && at(u.series, origin - back) === null) back++;
    const values = back <= MAX_LAG ? three(u.series, origin - back) : null;
    return values ? [{ ...u, lag: back, values }] : [];
  });
  if (src[0]?.station !== station) return null;

  const groups: Row[][] = [];
  let from = 0;
  for (const { year } of yearly(s)) {
    const rows: Row[] = [];
    for (let q = -WINDOW; q <= WINDOW; q += STEP) {
      const day = sameDate(origin, year) + q;
      if (day + HORIZON > origin) continue;
      const x = src.map((u) => three(u.series, day - u.lag));
      const y = x.every(Boolean) ? future(s, day) : null;
      if (y) rows.push({ q, x: (x as Three[]).flat(), y });
    }
    if (rows.length) { groups.push(rows); from ||= year; }
  }
  const all = groups.flat();
  if (groups.length < 15) return null;

  const p = src.length * 3;
  const mu = Array.from({ length: p }, (_, i) => mean(all.map((r) => r.x[i])));
  const sd = mu.map((m, i) => Math.sqrt(mean(all.map((r) => (r.x[i] - m) ** 2))) || 1);
  // Colunas: 1, desvio da data (linear e quadrático) e as variáveis padronizadas.
  const row = (x: number[], q: number) => [1, q / WINDOW, (q / WINDOW) ** 2, ...x.map((v, i) => (v - mu[i]) / sd[i])];
  const n = p + 3;
  const zero = (w: number) => Array.from({ length: n }, () => new Array<number>(w).fill(0));
  const sums = groups.map((g) => {
    const A = zero(n), B = zero(HORIZON);
    for (const r of g) {
      const z = row(r.x, r.q);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) A[i][j] += z[i] * z[j];
        for (let h = 0; h < HORIZON; h++) B[i][h] += z[i] * r.y[h];
      }
    }
    return { A, B, n: g.length };
  });
  const total = sums.reduce((t, g) => ({ A: t.A.map((r, i) => r.map((v, j) => v + g.A[i][j])), B: t.B.map((r, i) => r.map((v, j) => v + g.B[i][j])), n: t.n + g.n }), { A: zero(n), B: zero(HORIZON), n: 0 });
  /** Pesos do ajuste sem o grupo dado. */
  const fit = (skip?: (typeof sums)[number]) => {
    const N = total.n - (skip?.n ?? 0);
    return solve(total.A.map((r, i) => r.map((v, j) => v - (skip?.A[i][j] ?? 0) + (i === j && i > 0 ? LAMBDA * N : 0))), total.B.map((r, i) => r.map((v, j) => v - (skip?.B[i][j] ?? 0))));
  };
  const apply = (w: number[][], z: number[]) => Array.from({ length: HORIZON }, (_, h) => z.reduce((a, v, i) => a + v * w[i][h], 0));

  const errs: number[][] = Array.from({ length: HORIZON }, () => []), naive: number[][] = Array.from({ length: HORIZON }, () => []);
  groups.forEach((g, i) => {
    if (i < groups.length - TEST_YEARS) return;
    const w = fit(sums[i]);
    for (const r of g) {
      if (Math.abs(r.q) > TEST_WINDOW) continue;
      apply(w, row(r.x, r.q)).forEach((v, h) => { errs[h].push(r.y[h] - v); naive[h].push(Math.abs(r.y[h])); });
    }
  });
  const tests = errs[0].length;
  if (tests < 60) return null;

  const w = fit(), z = row(src.flatMap((u) => u.values), 0), change = apply(w, z), cm = src[0].values[0];
  return {
    day: origin, cm, base: w[0], tests, years: groups.length, from,
    inputs: src.map((u, k) => ({
      station: u.station, day: origin - u.lag, values: u.values,
      effect: Array.from({ length: HORIZON }, (_, h) => [0, 1, 2].reduce((a, i) => a + w[3 + k * 3 + i][h] * z[3 + k * 3 + i], 0)),
    })),
    points: change.map((c, h) => {
      const e = [...errs[h]].sort((a, b) => a - b);
      return {
        h: h + 1, cm: cm + c, lo: cm + c + Math.min(0, quantile(e, 0.1)), hi: cm + c + Math.max(0, quantile(e, 0.9)),
        lo50: cm + c + Math.min(0, quantile(e, 0.25)), hi50: cm + c + Math.max(0, quantile(e, 0.75)),
        mae: mean(e.map(Math.abs)), naive: mean(naive[h]),
      };
    }),
  };
}

/** Prazos guardados e conferidos, em dias. */
export const CHECKED = [1, 3, 7, 15, 30];

export type LogRow = { horizon: number; base: number; cm: number; lo: number; hi: number };
export const rowsToLog = (fc: Forecast<unknown>): LogRow[] =>
  CHECKED.map((h) => { const p = fc.points[h - 1]; return { horizon: h, base: fc.cm, cm: p.cm, lo: p.lo, hi: p.hi }; });
