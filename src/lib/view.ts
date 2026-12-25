import type { MapStation } from "@/components/MapView";
import type { YearData } from "@/components/YearChart";
import { normals, today } from "./analysis";
import { at, calendarIndex, dayOf, lastDay, yearOf, type Series } from "./series";
import type { Station } from "./stations";

/** Um ano inteiro alinhado ao calendário de 365 dias. */
export function calendarYear(s: Series, y: number): (number | null)[] {
  const out: (number | null)[] = new Array(365).fill(null);
  for (let d = dayOf(y, 0, 1); d < dayOf(y + 1, 0, 1); d++) out[calendarIndex(d)] = at(s, d) ?? out[calendarIndex(d)];
  return out;
}

const round = (a: number[]) => a.map((x) => Math.round(x));

export function yearData(st: Station, s: Series): YearData {
  const year = yearOf(lastDay(s));
  const n = normals(s, year);
  return { slug: st.slug, label: st.name, year, cur: calendarYear(s, year), prev: calendarYear(s, year - 1), p10: round(n.p10), p50: round(n.p50), p90: round(n.p90), flood: st.flood, severeFlood: st.severeFlood };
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
