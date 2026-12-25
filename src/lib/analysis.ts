import { at, calendarIndex, dayOf, lastDay, near, sameDate, yearOf, type Series } from "./series";

export const HORIZON = 30;
const K = 12;

export const quantile = (sorted: number[], q: number) => {
  if (!sorted.length) return NaN;
  const p = (sorted.length - 1) * q;
  const i = Math.floor(p);
  return sorted[i] + (sorted[Math.min(i + 1, sorted.length - 1)] - sorted[i]) * (p - i);
};
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a: number[]) => {
  const m = mean(a);
  return Math.sqrt(mean(a.map((x) => (x - m) ** 2)));
};

export type YearStat = {
  year: number; days: number; complete: boolean;
  max: number; maxDay: number; min: number; minDay: number;
};

export function yearly(s: Series): YearStat[] {
  const out = new Map<number, YearStat>();
  s.v.forEach((x, i) => {
    if (x === null) return;
    const day = s.start + i;
    const y = yearOf(day);
    const e = out.get(y);
    if (!e) out.set(y, { year: y, days: 1, complete: false, max: x, maxDay: day, min: x, minDay: day });
    else {
      e.days++;
      if (x > e.max) { e.max = x; e.maxDay = day; }
      if (x < e.min) { e.min = x; e.minDay = day; }
    }
  });
  const all = [...out.values()];
  for (const e of all) e.complete = e.days >= 330;
  return all;
}

export type Normal = { p10: number[]; p50: number[]; p90: number[]; min: number[]; max: number[]; mean: number[]; years: number };

/** Faixa normal de cada dia do ano: todas as cotas de anos anteriores numa janela de ±3 dias. */
export function normals(s: Series, excludeYear: number): Normal {
  const buckets: number[][] = Array.from({ length: 365 }, () => []);
  const years = new Set<number>();
  s.v.forEach((x, i) => {
    if (x === null) return;
    const day = s.start + i;
    const y = yearOf(day);
    if (y === excludeYear) return;
    years.add(y);
    const c = calendarIndex(day);
    for (let k = -3; k <= 3; k++) buckets[(c + k + 365) % 365].push(x);
  });
  const n: Normal = { p10: [], p50: [], p90: [], min: [], max: [], mean: [], years: years.size };
  for (const b of buckets) {
    b.sort((a, c) => a - c);
    n.p10.push(quantile(b, 0.1)); n.p50.push(quantile(b, 0.5)); n.p90.push(quantile(b, 0.9));
    n.min.push(b[0] ?? NaN); n.max.push(b[b.length - 1] ?? NaN);
    n.mean.push(b.length ? mean(b) : NaN);
  }
  return n;
}

export type State = "low" | "normal" | "high" | "none";

export type Today = {
  day: number; cm: number;
  d1: number | null; d7: number | null; d30: number | null;
  /** Média histórica desta data e quantos anos tiveram o rio mais baixo/alto nela. */
  dateMean: number; lower: number; higher: number; yearsCompared: number;
  recordMax: YearStat; recordMin: YearStat;
  /** "none": menos de 10 anos para comparar. */
  state: State;
};

export function today(s: Series): Today | null {
  if (!s.v.length) return null;
  const day = lastDay(s);
  const cm = at(s, day)!;
  const year = yearOf(day);
  const same: number[] = [];
  const ys = yearly(s);
  for (const y of ys) {
    if (y.year === year) continue;
    const x = near(s, sameDate(day, y.year), 2);
    if (x !== null) same.push(x);
  }
  const change = (n: number) => {
    const x = near(s, day - n, n > 7 ? 3 : n > 1 ? 1 : 0);
    return x === null ? null : cm - x;
  };
  const sorted = [...same].sort((a, b) => a - b);
  const state = sorted.length < 10 ? "none" : cm < quantile(sorted, 0.1) ? "low" : cm > quantile(sorted, 0.9) ? "high" : "normal";
  return {
    day, cm, d1: change(1), d7: change(7), d30: change(30),
    dateMean: same.length ? mean(same) : cm,
    lower: same.filter((x) => x < cm).length, higher: same.filter((x) => x > cm).length, yearsCompared: same.length,
    recordMax: ys.reduce((a, b) => (b.max > a.max ? b : a)),
    recordMin: ys.reduce((a, b) => (b.min < a.min ? b : a)),
    state,
  };
}

/* ---------- Previsão por anos análogos ---------- */

type Feat = [level: number, d7: number, d30: number];
const feat = (s: Series, day: number): Feat | null => {
  const a = at(s, day), b = near(s, day - 7, 1), c = near(s, day - 30, 3);
  return a === null || b === null || c === null ? null : [a, a - b, a - c];
};

export type Analog = { year: number; day: number; distance: number; weight: number; features: Feat; change: number[] };

/** Trajetória futura do ano análogo, em variação sobre o dia de partida. */
function future(s: Series, day: number): number[] | null {
  const base = at(s, day);
  if (base === null) return null;
  const out: number[] = [];
  for (let h = 1; h <= HORIZON; h++) {
    const x = near(s, day + h, 2);
    if (x === null) return null;
    out.push(x - base);
  }
  return out;
}

function analogs(s: Series, origin: number, years: number[], cache: Map<number, Feat | null>): { list: Analog[]; scale: Feat } | null {
  const f0 = feat(s, origin);
  if (!f0) return null;
  const oy = yearOf(origin);
  const get = (d: number) => {
    if (!cache.has(d)) cache.set(d, feat(s, d));
    return cache.get(d)!;
  };
  const cands: { year: number; opts: { day: number; f: Feat }[] }[] = [];
  const pool: Feat[] = [];
  for (const y of years) {
    if (y === oy) continue;
    const c = sameDate(origin, y);
    const opts: { day: number; f: Feat }[] = [];
    for (let k = -15; k <= 15; k += 3) {
      const d = c + k;
      // O futuro do análogo não pode invadir a data de partida nem o que veio depois dela no mesmo período.
      if (d + HORIZON > origin && d < origin + HORIZON) continue;
      const f = get(d);
      if (f) { opts.push({ day: d, f }); pool.push(f); }
    }
    if (opts.length) cands.push({ year: y, opts });
  }
  if (cands.length < K) return null;
  const scale = [0, 1, 2].map((i) => sd(pool.map((f) => f[i])) || 1) as Feat;
  const dist = (f: Feat) => Math.sqrt(f.reduce((a, x, i) => a + ((x - f0[i]) / scale[i]) ** 2, 0));
  const best = cands
    .map(({ year, opts }) => opts.map((o) => ({ year, day: o.day, f: o.f, d: dist(o.f) })).reduce((a, b) => (b.d < a.d ? b : a)))
    .sort((a, b) => a.d - b.d);
  const list: Analog[] = [];
  for (const b of best) {
    const change = future(s, b.day);
    if (change) list.push({ year: b.year, day: b.day, distance: b.d, weight: 1 / (b.d + 0.25), features: b.f, change });
    if (list.length === K) break;
  }
  if (list.length < K) return null;
  const tot = list.reduce((a, x) => a + x.weight, 0);
  for (const a of list) a.weight /= tot;
  return { list, scale };
}

const combine = (list: Analog[]) =>
  Array.from({ length: HORIZON }, (_, h) => list.reduce((a, x) => a + x.weight * x.change[h], 0));

export type Forecast = {
  day: number; cm: number; features: Feat; scale: Feat; analogs: Analog[];
  points: { h: number; cm: number; lo: number; hi: number; lo50: number; hi50: number; mae: number; naive: number }[];
  tests: number;
};

/**
 * 1. acha, em cada ano, o dia mais parecido com hoje (cota, variação em 7 e em 30 dias);
 * 2. fica com os 12 anos mais parecidos e faz a média ponderada do que o rio fez depois;
 * 3. repete a conta em datas passadas da mesma época para medir o erro, que vira a faixa.
 */
export function forecast(s: Series): Forecast | null {
  if (!s.v.length) return null;
  const origin = lastDay(s);
  const years = yearly(s).map((y) => y.year);
  const cache = new Map<number, Feat | null>();
  const now = analogs(s, origin, years, cache);
  const features = feat(s, origin);
  if (!now || !features) return null;
  const cm = features[0];
  const change = combine(now.list);

  const errs: number[][] = Array.from({ length: HORIZON }, () => []);
  const naive: number[][] = Array.from({ length: HORIZON }, () => []);
  for (const y of years.slice(-31, -1)) {
    for (let k = -42; k <= 42; k += 14) {
      const o = sameDate(origin, y) + k;
      if (o + HORIZON > origin) continue;
      const real = future(s, o);
      const a = real && analogs(s, o, years, cache);
      if (!real || !a) continue;
      const p = combine(a.list);
      for (let h = 0; h < HORIZON; h++) { errs[h].push(real[h] - p[h]); naive[h].push(Math.abs(real[h])); }
    }
  }
  const tests = errs[0].length;
  if (tests < 30) return null;
  const points = change.map((c, h) => {
    const e = [...errs[h]].sort((a, b) => a - b);
    return {
      h: h + 1, cm: cm + c, lo: cm + c + Math.min(0, quantile(e, 0.1)), hi: cm + c + Math.max(0, quantile(e, 0.9)),
      lo50: cm + c + Math.min(0, quantile(e, 0.25)), hi50: cm + c + Math.max(0, quantile(e, 0.75)),
      mae: mean(e.map(Math.abs)), naive: mean(naive[h]),
    };
  });
  return { day: origin, cm, features, scale: now.scale, analogs: now.list, points, tests };
}

export type Outlook = {
  kind: "peak" | "low"; year: number; a: number; b: number; r2: number;
  cm: number; lo: number; hi: number; n: number; pairs: { year: number; x: number; y: number }[];
};

/** Reta entre a cota desta data e o próximo pico (ou a próxima mínima) em cada ano do histórico. */
export function outlook(s: Series): Outlook | null {
  if (!s.v.length) return null;
  const day = lastDay(s);
  const c = calendarIndex(day);
  const kind = c >= 305 || c < 166 ? "peak" : "low"; // 1/nov a 14/jun: próxima cheia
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
  const pairs: Outlook["pairs"] = [];
  for (const { year } of yearly(s)) {
    const x = near(s, sameDate(day, year), 2), y = target(year);
    if (x !== null && y !== null) pairs.push({ year, x, y });
  }
  if (pairs.length < 15) return null;
  const mx = mean(pairs.map((p) => p.x)), my = mean(pairs.map((p) => p.y));
  const sxx = pairs.reduce((a, p) => a + (p.x - mx) ** 2, 0);
  const sxy = pairs.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0);
  const syy = pairs.reduce((a, p) => a + (p.y - my) ** 2, 0);
  if (!sxx || !syy) return null;
  const b = sxy / sxx, a = my - b * mx;
  const cm0 = at(s, day)!;
  const cm = a + b * cm0;
  const res = pairs.map((p) => p.y - a - b * p.x).sort((x, y) => x - y);
  const lo = cm + quantile(res, 0.1), hi = cm + quantile(res, 0.9);
  const clamp = (x: number) => (kind === "peak" ? Math.max(x, cm0) : Math.min(x, cm0));
  return { kind, year: yearOf(day) + (kind === "peak" && c >= 305 ? 1 : 0), a, b, r2: sxy ** 2 / (sxx * syy), cm: clamp(cm), lo: clamp(lo), hi: clamp(hi), n: pairs.length, pairs };
}

/* ---------- Estatísticas ---------- */

export function monthly(s: Series) {
  const m: number[][] = Array.from({ length: 12 }, () => []);
  s.v.forEach((x, i) => { if (x !== null) m[new Date((s.start + i) * 86_400_000).getUTCMonth()].push(x); });
  return m.map((a) => { a.sort((x, y) => x - y); return { mean: a.length ? mean(a) : NaN, min: a[0] ?? NaN, max: a[a.length - 1] ?? NaN }; });
}

/** Em que mês caem os picos e as mínimas anuais (só anos completos). */
export function timing(ys: YearStat[]) {
  const peak = new Array(12).fill(0), low = new Array(12).fill(0);
  for (const y of ys) if (y.complete) {
    peak[new Date(y.maxDay * 86_400_000).getUTCMonth()]++;
    low[new Date(y.minDay * 86_400_000).getUTCMonth()]++;
  }
  return { peak, low };
}
