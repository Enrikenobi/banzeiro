import { mean, quantile, yearly } from "./analysis";
import { MAX_LAG, solve } from "./forecast";
import type { Oni } from "./oni";
import { at, calendarIndex, dayOf, fromDay, lastDay, near, sameDate, toDay, yearOf, type Series } from "./series";

/** Regularização do ajuste com as estações rio acima: são poucas dezenas de anos para vários pesos. */
const LAMBDA = 0.5;
/** As estações rio acima só entram se baixarem o erro ao menos nesta proporção, nos mesmos anos. */
const GAIN = 0.95;

export type Outlook<T> = {
  kind: "peak" | "low"; year: number; cm: number; lo: number; hi: number;
  /** resultado = a + soma de b × valor, em cm. Sem estação, o valor é o índice do El Niño, em °C. */
  a: number; inputs: { station: T | null; day: number; value: number; b: number }[];
  /** Cada ano do histórico: o que a conta diria sem usar aquele ano, e o que aconteceu. */
  pairs: { year: number; est: number; real: number }[];
  mae: number; /** Erro de repetir sempre a média do passado. */ naive: number; r2: number;
};

/** Regressão linear com regularização nas variáveis padronizadas. Devolve os pesos na unidade original. */
function fit(X: number[][], y: number[], lambda: number): { a: number; b: number[] } {
  const mu = X[0].map((_, i) => mean(X.map((r) => r[i])));
  const sd = mu.map((m, i) => Math.sqrt(mean(X.map((r) => (r[i] - m) ** 2))) || 1);
  const my = mean(y), Z = X.map((r) => r.map((v, i) => (v - mu[i]) / sd[i]));
  const w = solve(mu.map((_, i) => mu.map((_, j) => mean(Z.map((z) => z[i] * z[j])) + (i === j ? lambda : 0))), mu.map((_, i) => [mean(Z.map((z, k) => z[i] * (y[k] - my)))]));
  const b = w.map(([v], i) => v / sd[i]);
  return { a: my - b.reduce((t, v, i) => t + v * mu[i], 0), b };
}

type Row = { year: number; own: number; up: number[] | null; oni: number | null; real: number };
/** Uma conta possível: em que anos dá para usar e com quais variáveis. */
type Model = { rows: Row[]; x: (r: Row) => number[]; lambda: number; up: boolean; oni: boolean };

/**
 * Pico da próxima cheia (ou a mínima da próxima vazante) a partir das cotas desta data.
 * Compara contas em cada ano do passado, sem usar o próprio ano: só com a estação, com o El Niño e com as
 * estações rio acima. Cada acréscimo só entra quando a conta com ele erra menos.
 */
export function outlook<T>(station: T, s: Series, upstream: { station: T; series: Series }[] = [], oni: Oni = new Map()): Outlook<T> | null {
  if (!s.v.length) return null;
  let day = lastDay(s);
  while (day >= s.start && at(s, day) === null) day--;
  if (day < s.start) return null;
  const now = at(s, day)!, c = calendarIndex(day);
  const kind = c >= 305 || c < 166 ? "peak" : "low"; // 1/nov a 14/jun: próxima cheia
  const clamp = (x: number, own: number) => (kind === "peak" ? Math.max(x, own) : Math.min(x, own));
  const target = (y0: number): number | null => {
    // y0: ano em que cai a data de partida
    const from = sameDate(day, y0);
    const to = kind === "peak" ? dayOf(c >= 305 ? y0 + 1 : y0, 7, 15) : dayOf(y0 + 1, 0, 15);
    if (to > day) return null;
    let best: number | null = null, n = 0;
    for (let d = from; d <= to; d++) {
      const x = at(s, d);
      if (x === null) continue;
      n++;
      if (best === null || (kind === "peak" ? x > best : x < best)) best = x;
    }
    return n >= (to - from) * 0.8 ? best : null;
  };
  const up = upstream.flatMap((u) => {
    let lag = u.series.v.length ? Math.max(0, day - lastDay(u.series)) : MAX_LAG + 1;
    while (lag <= MAX_LAG && at(u.series, day - lag) === null) lag++;
    const cm = lag <= MAX_LAG ? at(u.series, day - lag) : null;
    return cm === null ? [] : [{ ...u, lag, cm }];
  });
  // O índice sai com meses de atraso. O passado é testado com o mesmo atraso.
  const month = yearOf(day) * 12 + fromDay(day).getUTCMonth();
  const oniLag = [1, 2, 3, 4].find((k) => oni.has(month - k));
  const rows: Row[] = [];
  for (const { year } of yearly(s)) {
    const d = sameDate(day, year), own = near(s, d, 2), real = target(year);
    if (own === null || real === null) continue;
    const rest = up.map((u) => near(u.series, d - u.lag, 2));
    rows.push({ year, own, real, up: rest.length && rest.every((v) => v !== null) ? (rest as number[]) : null, oni: oniLag ? oni.get(month - oniLag - (yearOf(day) - year) * 12) ?? null : null });
  }
  if (rows.length < 15) return null;

  /** Estimativa de cada ano pela conta ajustada aos outros. */
  const test = ({ rows: set, x, lambda }: Model) => set.map((r) => {
    const others = set.filter((o) => o !== r), m = fit(others.map(x), others.map((o) => o.real), lambda);
    return { year: r.year, est: clamp(m.a + x(r).reduce((t, v, i) => t + v * m.b[i], 0), r.own), real: r.real };
  });
  const miss = (p: { est: number; real: number }[]) => mean(p.map((q) => Math.abs(q.real - q.est)));
  const withUp = rows.filter((r) => r.up), withOni = rows.filter((r) => r.oni !== null), full = withUp.filter((r) => r.oni !== null);
  let model: Model = { rows, x: (r) => [r.own], lambda: 0, up: false, oni: false }, pairs = test(model);
  // Da mais simples à mais completa. A primeira é a mesma conta sem os anos antigos: o rio mudou, e eles podem atrapalhar.
  for (const next of [
    { rows: withUp, x: (r) => [r.own], lambda: 0, up: false, oni: false },
    { rows: withOni, x: (r) => [r.own, r.oni!], lambda: 0, up: false, oni: true },
    { rows: withUp, x: (r) => [r.own, ...r.up!], lambda: LAMBDA, up: true, oni: false },
    { rows: full, x: (r) => [r.own, ...r.up!, r.oni!], lambda: LAMBDA, up: true, oni: true },
  ] satisfies Model[]) {
    if (next.rows.length < 25) continue;
    const p = test(next), years = new Set(p.map((q) => q.year)), common = pairs.filter((q) => years.has(q.year)), same = new Set(common.map((q) => q.year));
    if (common.length >= 25 && miss(p.filter((q) => same.has(q.year))) < GAIN * miss(common)) { model = next; pairs = p; }
  }
  const m = fit(model.rows.map(model.x), model.rows.map((r) => r.real), model.lambda);
  const inputs: Outlook<T>["inputs"] = [
    { station, day, value: now },
    ...(model.up ? up.map((u) => ({ station: u.station, day: day - u.lag, value: u.cm })) : []),
    ...(model.oni ? [{ station: null, day: toDay(`${Math.floor((month - oniLag!) / 12)}-${String(((month - oniLag!) % 12) + 1).padStart(2, "0")}-15`), value: oni.get(month - oniLag!)! }] : []),
  ].map((u, i) => ({ ...u, b: m.b[i] }));
  const raw = inputs.reduce((t, u) => t + u.b * u.value, m.a);
  const err = pairs.map((p) => p.real - p.est).sort((x, y) => x - y);
  const my = mean(pairs.map((p) => p.real)), k = pairs.length;
  const sst = pairs.reduce((t, p) => t + (p.real - my) ** 2, 0);
  return {
    kind, year: yearOf(day) + (kind === "peak" && c >= 305 ? 1 : 0),
    cm: clamp(raw, now), lo: clamp(raw + Math.min(0, quantile(err, 0.1)), now), hi: clamp(raw + Math.max(0, quantile(err, 0.9)), now),
    a: m.a, inputs, pairs, mae: miss(pairs),
    naive: mean(pairs.map((p) => Math.abs(((p.real - my) * k) / (k - 1)))),
    r2: sst ? Math.max(0, 1 - err.reduce((t, e) => t + e * e, 0) / sst) : 0,
  };
}
