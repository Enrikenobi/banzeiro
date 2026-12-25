"use client";
import { useMemo } from "react";
import { dicts, type Lang } from "@/i18n";
import { fill, formatter } from "@/i18n/format";
import type { River } from "@/lib/stations";
import { Chart, type Line } from "./Chart";
import { RIVER } from "./ticks";

export type Extreme = { year: number; max: number; min: number };

/** Pico e mínima de cada ano em pontos, com a média dos 10 anos em volta para mostrar a tendência. */
export function ExtremesChart({ lang, river, years, high, low, flood }: { lang: Lang; river: River; years: Extreme[]; high: Extreme; low: Extreme; flood?: number }) {
  const t = dicts[lang];
  const f = useMemo(() => formatter(lang), [lang]);
  const { lines, notes, ticks } = useMemo(() => {
    const color = RIVER[river], from = years[0].year, to = years[years.length - 1].year;
    const smooth = (k: "max" | "min") => years.map(({ year }) => {
      const near = years.filter((y) => y.year > year - 5 && y.year <= year + 5);
      return [year, near.length >= 7 ? Math.round(near.reduce((a, y) => a + y[k], 0) / near.length) : null] as [number, number | null];
    });
    const lines: Line[] = (["max", "min"] as const).flatMap((k) => {
      const label = k === "max" ? t.stats.peaks : t.stats.lows;
      return [{ id: k, label, name: label, color, dots: true, pts: years.map((y) => [y.year, y[k]] as [number, number]) }, { id: `${k}10`, label: `${label}, ${t.stats.mean10}`, name: "", color, pts: smooth(k) }];
    });
    const step = to - from > 60 ? 20 : to - from > 25 ? 10 : 5;
    const ticks: { x: number; label: string }[] = [];
    for (let y = Math.ceil(from / step) * step; y <= to; y += step) ticks.push({ x: y, label: String(y) });
    return { lines, ticks, notes: [
      { x: high.year, y: high.max, text: fill(t.home.floodOf, { y: high.year }) },
      { x: low.year, y: low.min, text: fill(t.home.droughtOf, { y: low.year }), below: true },
    ] };
  }, [years, river, high, low, t]);
  return <Chart title={t.stats.yearsTitle} t={t.chart} lines={lines} notes={notes} gap={3} refs={flood ? [{ y: flood, label: t.flood.flood }] : []}
    xTicks={ticks} fx={String} fy={f.m} fyTick={(y) => f.n(y / 100)} unit={t.chart.meters} height={440} />;
}
