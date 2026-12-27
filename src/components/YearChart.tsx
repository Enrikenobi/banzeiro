"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { dicts, type Lang } from "@/i18n";
import { fill, formatter } from "@/i18n/format";
import type { River } from "@/lib/stations";
import { Chart, type Band, type Line, type Ref } from "./Chart";
import { COLORS, dayTicks, RIVER } from "./ticks";

export type YearData = {
  slug: string; label: string; river: River; /** Primeiro dia do gráfico e o da última leitura. */ from: number; day: number;
  /** Cotas até hoje, e as do ano anterior e a faixa normal até 30 dias depois. */
  cur: (number | null)[]; prev: (number | null)[]; p10: number[]; p90: number[];
  next: { h: number; cm: number; lo: number; hi: number }[];
  lower: number; years: number; flood?: number; high: { cm: number; year: number }; low: { cm: number; year: number };
};

/** O último ano e os próximos 30 dias, com os recordes da estação. */
export function YearChart({ lang, data }: { lang: Lang; data: YearData[] }) {
  const t = dicts[lang];
  const f = useMemo(() => formatter(lang), [lang]);
  const [i, setI] = useState(0);
  const d = data[i];
  const { lines, bands, refs } = useMemo(() => {
    const pts = (a: (number | null)[]) => a.map((y, x) => [d.from + x, y] as [number, number | null]);
    const now = d.cur[d.cur.length - 1]!, color = RIVER[d.river];
    const lines: Line[] = [
      { id: "prev", label: t.home.yearBefore, name: t.home.yearBefore, color: COLORS.band, pts: pts(d.prev), thin: true },
      { id: "cur", label: t.chart.observed, end: "", color, pts: pts(d.cur) },
      ...(d.next.length ? [{ id: "next", label: t.chart.forecast, end: f.m(d.next[d.next.length - 1].cm), color, dash: true, pts: [[d.day, now], ...d.next.map((p) => [d.day + p.h, p.cm])] as [number, number][] }] : []),
    ];
    const bands: Band[] = [
      { id: "n", label: t.chart.normalBand, name: t.chart.normalBand, color: COLORS.band, pts: d.p10.map((lo, x) => [d.from + x, lo, d.p90[x]] as [number, number, number]) },
      ...(d.next.length ? [{ id: "b", label: t.chart.likely, name: "", color, strong: true, pts: [[d.day, now, now], ...d.next.map((p) => [d.day + p.h, p.lo, p.hi])] as [number, number, number][] }] : []),
    ];
    const refs: Ref[] = [
      ...(d.flood ? [{ y: d.flood, label: t.flood.flood }] : []),
      { y: d.high.cm, label: fill(t.home.floodOf, { y: d.high.year }), record: true },
      { y: d.low.cm, label: fill(t.home.droughtOf, { y: d.low.year }), record: true },
    ];
    return { lines, bands, refs };
  }, [d, t, f]);
  const a = d.next[6], b = d.next[29];
  return (
    <>
      {data.length > 1 && (
        <div className="seg" role="group" aria-label={t.station}>
          {data.map((x, k) => <button key={x.slug} type="button" aria-pressed={k === i} onClick={() => setI(k)}>{x.label}</button>)}
        </div>
      )}
      <Chart title={`${t.home.yearTitle}: ${d.label}`} t={t.chart} lines={lines} bands={bands} refs={refs} xTicks={dayTicks(d.from, d.from + d.p10.length - 1, f)}
        fx={f.long} fy={f.m} fyTick={(y) => f.n(y / 100)} unit={t.chart.meters} height={460} dotLast={["cur"]} mark={{ x: d.day, label: t.forecast.now }} />
      <div className="year-foot" style={{ "--river": RIVER[d.river] } as React.CSSProperties}>
        <div className="year-summary">
          {b && <p><b>{t.home.nextTitle}:</b> {fill(t.home.nextText, { a: f.m(a.cm), b: f.m(b.cm), lo: f.m(b.lo), hi: f.m(b.hi) })}</p>}
          <p className="year-rank">{fill(t.home.rankLow, { n: d.lower, t: d.years })}</p>
        </div>
        <p className="more more-pills">
          <Link href={`/${lang}/previsao/${d.slug}`} className="pill-link pill-primary">{t.home.seeForecast}</Link>
          <Link href={`/${lang}/historico/${d.slug}`} className="pill-link">{t.home.explore}</Link>
          <Link href={`/${lang}/alertas`} className="pill-link">{t.alerts.homeCta}</Link>
        </p>
      </div>
    </>
  );
}
