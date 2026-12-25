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

export function mapStation(station: Station, series: Series): MapStation {
  const n = today(series);
  const { slug, name, river, lat, lng } = station;
  return {
    slug, name, river, lat, lng,
    now: n && {
      cm: n.cm, day: n.day, d7: n.d7, state: n.state, vsMean: n.cm - n.dateMean,
      frac: (n.cm - n.recordMin.min) / Math.max(1, n.recordMax.max - n.recordMin.min),
    },
  };
}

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
