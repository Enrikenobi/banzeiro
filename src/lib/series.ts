/** Série diária contínua: v[i] é a cota (cm) do dia start + i; null quando não houve leitura. */
export type Series = { start: number; v: (number | null)[] };

const MS = 86_400_000;
export const toDay = (iso: string) => Math.round(Date.parse(iso.slice(0, 10) + "T00:00:00Z") / MS);
export const fromDay = (d: number) => new Date(d * MS);
export const isoDay = (d: number) => fromDay(d).toISOString().slice(0, 10);
export const yearOf = (d: number) => fromDay(d).getUTCFullYear();
export const dayOf = (y: number, m: number, d: number) => Math.round(Date.UTC(y, m, d) / MS);

export function buildSeries(rows: { day: string; cm: number }[]): Series {
  if (!rows.length) return { start: 0, v: [] };
  const start = toDay(rows[0].day);
  const v: (number | null)[] = new Array(toDay(rows[rows.length - 1].day) - start + 1).fill(null);
  for (const r of rows) v[toDay(r.day) - start] = Math.round(r.cm);
  return { start, v };
}

/**
 * Remove erros de digitação e do sensor: um dia isolado mais de 1 m acima, ou mais de 1 m abaixo,
 * das medições dos dois lados (até 3 de cada lado, em 10 dias). Mudanças que duram ficam.
 */
export function despike(s: Series): Series {
  const v = s.v.map((x, i) => {
    if (x === null) return null;
    const side = (dir: number) => {
      const out: number[] = [];
      for (let k = 1; k <= 10 && out.length < 3; k++) { const y = s.v[i + dir * k]; if (y != null) out.push(y); }
      return out;
    };
    const a = side(-1), b = side(1);
    if (a.length < 2 || b.length < 2) return x;
    const med = (n: number[]) => { const q = [...n].sort((c, d) => c - d); return (q[(q.length - 1) >> 1] + q[q.length >> 1]) / 2; };
    const da = x - med(a), db = x - med(b);
    return Math.min(Math.abs(da), Math.abs(db)) > 100 && da * db > 0 ? null : x;
  });
  return { start: s.start, v };
}

export const at = (s: Series, day: number): number | null => s.v[day - s.start] ?? null;
export const lastDay = (s: Series) => s.start + s.v.length - 1;

/** Valor no dia ou, se faltar, no dia medido mais próximo a até `tol` dias. */
export function near(s: Series, day: number, tol = 2): number | null {
  for (let k = 0; k <= tol; k++) {
    const x = at(s, day - k) ?? at(s, day + k);
    if (x !== null) return x;
  }
  return null;
}

/** Posição no calendário, 0 a 364. 29 de fevereiro conta junto com 28 de fevereiro. */
export function calendarIndex(day: number): number {
  const d = fromDay(day);
  const m = d.getUTCMonth();
  const dd = m === 1 && d.getUTCDate() === 29 ? 28 : d.getUTCDate();
  return dayOf(2001, m, dd) - dayOf(2001, 0, 1);
}
/** O mesmo dia do calendário em outro ano. */
export function sameDate(day: number, year: number): number {
  const d = fromDay(day);
  const m = d.getUTCMonth();
  const dd = m === 1 && d.getUTCDate() === 29 ? 28 : d.getUTCDate();
  return dayOf(year, m, dd);
}
