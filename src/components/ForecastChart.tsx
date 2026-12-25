"use client";
import { useMemo } from "react";
import { dicts, type Lang } from "@/i18n";
import { formatter } from "@/i18n/format";
import { Chart } from "./Chart";
import { COLORS, dayTicks } from "./ticks";

export function ForecastChart({ lang, day, past, points, flood }: {
  lang: Lang; day: number; past: (number | null)[]; points: { h: number; cm: number; lo: number; hi: number }[]; flood?: number;
}) {
  const t = dicts[lang];
  const f = useMemo(() => formatter(lang), [lang]);
  const from = day - past.length + 1;
  const { lines, bands } = useMemo(() => {
    const now = past[past.length - 1]!;
    return {
      lines: [
        { id: "o", label: t.chart.observed, color: COLORS.main, pts: past.map((y, i) => [from + i, y] as [number, number | null]) },
        { id: "f", label: t.chart.forecast, color: COLORS.red, dash: true, pts: [[day, now], ...points.map((p) => [day + p.h, p.cm])] as [number, number][] },
      ],
      bands: [{ id: "b", label: t.chart.likely, color: COLORS.red, pts: [[day, now, now], ...points.map((p) => [day + p.h, p.lo, p.hi])] as [number, number, number][] }],
    };
  }, [past, points, day, from, t]);
  return <Chart title={t.forecast.title} t={t.chart} lines={lines} bands={bands} refs={flood ? [{ y: flood, label: t.flood.flood }] : []}
    xTicks={dayTicks(from, day + points.length, f)} fx={f.long} fy={f.m} fyTick={(y) => f.n(y / 100, y % 100 ? 1 : 0)} unit={t.chart.meters} height={380} />;
}
