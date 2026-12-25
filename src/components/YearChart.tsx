"use client";
import { useMemo, useState } from "react";
import { dicts, type Lang } from "@/i18n";
import { fill, formatter } from "@/i18n/format";
import { dayOf } from "@/lib/series";
import { Chart, type Line } from "./Chart";
import { calendarTicks, COLORS } from "./ticks";

export type YearData = {
  slug: string; label: string; year: number; cur: (number | null)[]; prev: (number | null)[];
  p10: number[]; p50: number[]; p90: number[]; flood?: number; severeFlood?: number;
};

export function YearChart({ lang, data }: { lang: Lang; data: YearData[] }) {
  const t = dicts[lang];
  const f = useMemo(() => formatter(lang), [lang]);
  const [i, setI] = useState(0);
  const d = data[i];
  const { lines, bands, refs } = useMemo(() => {
    const cal = (a: (number | null)[]) => a.map((y, x) => [x, y] as [number, number | null]);
    const lines: Line[] = [
      { id: "prev", label: String(d.year - 1), color: COLORS.ochre, pts: cal(d.prev), thin: true, end: String(d.year - 1) },
      { id: "med", label: t.chart.median, color: COLORS.band, pts: cal(d.p50), dash: true, thin: true },
      { id: "cur", label: String(d.year), color: COLORS.main, pts: cal(d.cur), end: String(d.year) },
    ];
    return {
      lines: lines.filter((l) => l.pts.some((p) => p[1] !== null)),
      bands: [{ id: "n", label: t.chart.normalBand, color: COLORS.band, pts: d.p10.map((lo, x) => [x, lo, d.p90[x]] as [number, number, number]) }],
      refs: d.flood ? [{ y: d.flood, label: t.flood.flood }] : [],
    };
  }, [d, t]);
  return (
    <>
      {data.length > 1 && (
        <div className="seg" role="group" aria-label={t.station}>
          {data.map((x, k) => <button key={x.slug} type="button" aria-pressed={k === i} onClick={() => setI(k)}>{x.label}</button>)}
        </div>
      )}
      <Chart title={`${fill(t.home.yearTitle, { y: d.year })}: ${d.label}`} t={t.chart} lines={lines} bands={bands} refs={refs} xTicks={calendarTicks(f)}
        fx={(x) => f.dayMonth(dayOf(2001, 0, 1) + x)} fy={f.m} fyTick={(y) => f.n(y / 100)} unit={t.chart.meters} height={400} dotLast={["cur"]} />
    </>
  );
}
