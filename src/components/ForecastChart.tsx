"use client";
import { useMemo } from "react";
import { dicts, type Lang } from "@/i18n";
import { formatter } from "@/i18n/format";
import { Chart, type Line } from "./Chart";
import { COLORS, dayTicks } from "./ticks";

export type Point = { h: number; cm: number; lo: number; hi: number; lo50: number; hi50: number };

export function ForecastChart({ lang, day, past, points, flood, small, title }: {
  lang: Lang; day: number; past: (number | null)[]; points: Point[]; flood?: number; small?: boolean; title?: string;
}) {
  const t = dicts[lang];
  const f = useMemo(() => formatter(lang), [lang]);
  const from = day - past.length + 1;
  const { lines, bands } = useMemo(() => {
    const now = past[past.length - 1]!;
    const band = (lo: "lo" | "lo50", hi: "hi" | "hi50") => [[day, now, now], ...points.map((p) => [day + p.h, p[lo], p[hi]])] as [number, number, number][];
    return {
      lines: [
        { id: "o", label: t.chart.observed, color: COLORS.main, area: true, pts: past.map((y, i) => [from + i, y] as [number, number | null]) },
        { id: "f", label: t.chart.forecast, color: COLORS.red, dash: true, pts: [[day, now], ...points.map((p) => [day + p.h, p.cm])] as [number, number][] },
      ],
      bands: [
        { id: "b", label: t.chart.likely, color: COLORS.red, pts: band("lo", "hi") },
        ...(small ? [] : [{ id: "h", label: t.forecast.half, color: COLORS.red, strong: true, pts: band("lo50", "hi50") }]),
      ],
    };
  }, [past, points, day, from, t, small]);
  return <Chart title={title ?? t.forecast.title} t={t.chart} lines={lines} bands={bands} refs={flood ? [{ y: flood, label: t.flood.flood }] : []}
    xTicks={dayTicks(from, day + points.length, f)} fx={f.long} fy={f.m} fyTick={(y) => f.n(y / 100, y % 100 ? 1 : 0)} unit={t.chart.meters} height={small ? 250 : 420}
    mark={{ x: day, label: t.forecast.now }} noTable={small} />;
}

/** O que cada ano parecido fez nos 30 dias seguintes, e a média ponderada que vira a previsão. */
export function AnalogChart({ lang, analogs }: { lang: Lang; analogs: { year: number; change: number[]; weight: number }[] }) {
  const t = dicts[lang];
  const f = useMemo(() => formatter(lang), [lang]);
  const lines = useMemo<Line[]>(() => {
    const pts = (g: (h: number) => number) => [[0, 0], ...Array.from({ length: 30 }, (_, h) => [h + 1, g(h)])] as [number, number][];
    const first = [...analogs].sort((a, b) => b.change[29] - a.change[29]);
    return [
      ...analogs.map((a) => ({ id: String(a.year), label: String(a.year), color: COLORS.band, quiet: true, end: a === first[0] || a === first[first.length - 1] ? String(a.year) : undefined, pts: pts((h) => a.change[h]) })),
      { id: "avg", label: t.forecast.average, color: COLORS.red, pts: pts((h) => analogs.reduce((s, a) => s + a.weight * a.change[h], 0)) },
    ];
  }, [analogs, t]);
  const ticks = [0, 5, 10, 15, 20, 25, 30].map((x) => ({ x, label: x ? `+${x}` : t.forecast.now }));
  return (
    <>
      <ul className="legend"><li><i className="key" style={{ "--c": COLORS.band, opacity: 0.6 } as React.CSSProperties} />{t.forecast.analogs}</li><li><i className="key" style={{ "--c": COLORS.red } as React.CSSProperties} />{t.forecast.average}</li></ul>
      <Chart title={t.forecast.simT} t={t.chart} lines={lines} zero xTicks={ticks} fx={(x) => (x ? (x === 1 ? t.forecast.in1 : t.forecast.in.replace("{n}", String(x))) : t.forecast.now)}
        fy={f.signed} fyTick={(y) => `${y > 0 ? "+" : y < 0 ? "−" : ""}${f.n(Math.abs(y) / 100, y % 100 ? 1 : 0)}`} unit={t.chart.meters} height={330} />
    </>
  );
}
