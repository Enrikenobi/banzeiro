import { mean, quantile, yearly } from "./analysis";
import { MAX_LAG, solve } from "./forecast";
import { at, calendarIndex, dayOf, lastDay, near, sameDate, yearOf, type Series } from "./series";

/** Regularização do ajuste com as estações rio acima: são poucas dezenas de anos para vários pesos. */
const LAMBDA = 0.5;
/** As estações rio acima só entram se baixarem o erro ao menos nesta proporção, nos mesmos anos. */
const GAIN = 0.95;

export type Outlook<T> = {
  kind: "peak" | "low"; year: number; cm: number; lo: number; hi: number;
  /** resultado = a + soma de b × cota, em cm. */
  a: number; inputs: { station: T; day: number; cm: number; b: number }[];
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

type Row = { year: number; x: number[]; real: number };

/**
 * Pico da próxima cheia (ou a mínima da próxima vazante) a partir das cotas desta data.
 * Compara contas em cada ano do passado, sem usar o próprio ano: só com a estação, e também com as
 * de rio acima. Estas só entram quando a conta com elas erra menos.
 */
export function outlook<T>(station: T, s: Series, upstream: { station: T; series: Series }[] = []): Outlook<T> | null {
  if (!s.v.length) return null;
  const day = lastDay(s), now = at(s, day)!, c = calendarIndex(day);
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
  const own: Row[] = [], both: Row[] = [];
  for (const { year } of yearly(s)) {
    const d = sameDate(day, year), x = near(s, d, 2), real = target(year);
    if (x === null || real === null) continue;
    own.push({ year, x: [x], real });
    const rest = up.map((u) => near(u.series, d - u.lag, 2));
    if (rest.length && rest.every((v) => v !== null)) both.push({ year, x: [x, ...(rest as number[])], real });
  }
  if (own.length < 15) return null;

  /** Estimativa de cada ano pela conta ajustada aos outros. */
  const test = (rows: Row[], lambda: number) => rows.map((r) => {
    const others = rows.filter((o) => o !== r), m = fit(others.map((o) => o.x), others.map((o) => o.real), lambda);
    return { year: r.year, est: clamp(m.a + r.x.reduce((t, v, i) => t + v * m.b[i], 0), r.x[0]), real: r.real };
  });
  const miss = (p: { est: number; real: number }[]) => mean(p.map((q) => Math.abs(q.real - q.est)));
  let rows = own, lambda = 0, pairs = test(own, 0);
  if (both.length >= 25) {
    const years = new Set(both.map((r) => r.year)), same = own.filter((r) => years.has(r.year));
    // Os anos antigos, sem medição rio acima, podem atrapalhar: o rio mudou. Ficam só se ajudarem.
    const recent = test(same, 0), withUp = test(both, LAMBDA);
    let best = miss(pairs.filter((p) => years.has(p.year)));
    if (miss(recent) < GAIN * best) { rows = same; pairs = recent; best = miss(recent); }
    if (miss(withUp) < GAIN * best) { rows = both; lambda = LAMBDA; pairs = withUp; }
  }
  const m = fit(rows.map((r) => r.x), rows.map((r) => r.real), lambda);
  const inputs = [{ station, day, cm: now }, ...(rows === both ? up.map((u) => ({ station: u.station, day: day - u.lag, cm: u.cm })) : [])].map((u, i) => ({ ...u, b: m.b[i] }));
  const raw = inputs.reduce((t, u) => t + u.b * u.cm, m.a);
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
