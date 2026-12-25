import type { MapStation } from "@/components/MapView";
import type { YearData } from "@/components/YearChart";
import { HORIZON, normals, today, type Today } from "./analysis";
import { at, calendarIndex, lastDay, sameDate, yearOf, type Series } from "./series";
import type { Station } from "./stations";

const round = (a: number[]) => a.map((x) => Math.round(x));

/** O último ano até hoje e os 30 dias seguintes, para o gráfico da página inicial. */
export function yearData(st: Station, s: Series, now: Today, points: YearData["next"]): YearData {
  const day = lastDay(s), from = day - 334, n = normals(s, yearOf(day));
  const days = Array.from({ length: 335 + HORIZON }, (_, i) => from + i);
  return {
    slug: st.slug, label: st.name, river: st.river, from, day,
    cur: days.slice(0, 335).map((d) => at(s, d)), prev: days.map((d) => at(s, sameDate(d, yearOf(d) - 1))),
    p10: round(days.map((d) => n.p10[calendarIndex(d)])), p90: round(days.map((d) => n.p90[calendarIndex(d)])),
    next: points.map(({ h, cm, lo, hi }) => ({ h, cm: Math.round(cm), lo: Math.round(lo), hi: Math.round(hi) })),
    lower: now.lower, years: now.yearsCompared, flood: st.flood,
    high: { cm: now.recordMax.max, year: now.recordMax.year }, low: { cm: now.recordMin.min, year: now.recordMin.year },
  };
}

/** Estação para o mapa, com os 365 dias até `end`. */
export function mapStation(station: Station, series: Series, end: number): MapStation {
  const { slug, name, river, lat, lng } = station;
  const n = today(series);
  const base = { slug, name, river, lat, lng };
  if (!n) return { ...base, now: null, lo: 0, hi: 1, track: new Array(365).fill(null), p10: [], p90: [] };
  const norm = normals(series, yearOf(end));
  const days = Array.from({ length: 365 }, (_, i) => end - 364 + i);
  return {
    ...base, now: { cm: n.cm, day: n.day, d7: n.d7, state: n.state }, lo: n.recordMin.min, hi: n.recordMax.max,
    track: days.map((d) => at(series, d)),
    p10: n.state === "none" ? [] : days.map((d) => Math.round(norm.p10[calendarIndex(d)])),
    p90: n.state === "none" ? [] : days.map((d) => Math.round(norm.p90[calendarIndex(d)])),
  };
}
/** Último dia com leitura em qualquer estação. */
export const lastOfAll = (all: { series: Series }[]) => Math.max(0, ...all.filter((x) => x.series.v.length).map((x) => lastDay(x.series)));

/** Diferença diária para a média da data, nos últimos 365 dias até `end`. */
export function anomaly(s: Series, end: number): (number | null)[] {
  const n = normals(s, yearOf(end));
  return Array.from({ length: 365 }, (_, i) => {
    const d = end - 364 + i;
    const y = at(s, d);
    const m = n.mean[calendarIndex(d)];
    return y === null || !Number.isFinite(m) ? null : Math.round(y - m);
  });
}
