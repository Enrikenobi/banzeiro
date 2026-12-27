"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { dicts, type Lang } from "@/i18n";
import { fill, formatter } from "@/i18n/format";
import { normals, yearly } from "@/lib/analysis";
import { calendarIndex, dayOf, lastDay, near, sameDate, yearOf, type Series } from "@/lib/series";
import { Chart, type Line } from "./Chart";
import { Loading } from "./Loading";
import { calendarTicks, COLORS, dayTicks, RIVER, SLOTS } from "./ticks";
import type { River } from "@/lib/stations";
import { useSeries } from "./useSeries";

export function CompareYears({ lang, slug, river, flood }: { lang: Lang; slug: string; river: River; flood?: number }) {
  const { s, error, retry } = useSeries(slug);
  const t = dicts[lang];
  if (!s) return <Loading of="compare" t={t} error={error} retry={retry} />;
  if (!s.v.length) return <p className="note">{t.noData}</p>;
  return <Years lang={lang} s={s} river={river} flood={flood} />;
}

function Years({ lang, s, river, flood }: { lang: Lang; s: Series; river: River; flood?: number }) {
  const color = (i: number) => SLOTS[i] || RIVER[river];
  const t = dicts[lang];
  const c = t.compare;
  const f = useMemo(() => formatter(lang), [lang]);
  const last = lastDay(s);
  const now = yearOf(last);
  const ys = useMemo(() => yearly(s), [s]);
  const norm = useMemo(() => normals(s, now), [s, now]);
  const top = useMemo(() => ys.reduce((a, b) => (b.max > a.max ? b : a)).year, [ys]);
  const bottom = useMemo(() => ys.reduce((a, b) => (b.min < a.min ? b : a)).year, [ys]);
  // Cada ano guarda a sua cor enquanto estiver na tela.
  const defaults = useMemo<(number | null)[]>(() => [now, top === now ? null : top, bottom === now || bottom === top ? null : bottom, null], [now, top, bottom]);
  const [slots, setSlots] = useState<(number | null)[]>(() => defaults);
  const ready = useRef(false);
  useEffect(() => {
    const valid = new Set(ys.map((y) => y.year));
    const raw = new URLSearchParams(location.search).get("anos");
    if (raw) {
      const parsed = [...new Set(raw.split(",").map(Number).filter((y) => Number.isInteger(y) && valid.has(y)))].slice(0, 4);
      if (parsed.length) setSlots([...parsed, ...new Array<null>(4 - parsed.length).fill(null)]);
    }
    ready.current = true;
  }, [ys]);
  useEffect(() => {
    if (!ready.current) return;
    const active = slots.filter((y): y is number => y !== null);
    const def = defaults.filter((y): y is number => y !== null);
    const same = active.length === def.length && active.every((y, i) => y === def[i]);
    const url = new URL(location.href);
    if (!active.length || same) url.searchParams.delete("anos"); else url.searchParams.set("anos", active.join(","));
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [slots, defaults]);
  const chosen = slots.flatMap((y, i) => (y === null ? [] : [{ y, color: color(i) }]));
  const add = (y: number) => setSlots((p) => {
    const i = p.indexOf(null);
    return p.includes(y) || i < 0 ? p : p.map((x, k) => (k === i ? y : x));
  });
  const drop = (y: number) => setSlots((p) => p.map((x) => (x === y ? null : x)));
  const full = !slots.includes(null);

  const lines: Line[] = useMemo(() => slots.flatMap((y, i) => {
    if (y === null) return [];
    const pts: [number, number | null][] = [];
    for (let d = dayOf(y, 0, 1); d < dayOf(y + 1, 0, 1); d++) {
      const x = calendarIndex(d);
      if (pts.length && pts[pts.length - 1][0] === x) continue;
      pts.push([x, s.v[d - s.start] ?? null]);
    }
    return [{ id: String(y), label: String(y), end: String(y), bold: !SLOTS[i], color: SLOTS[i] || RIVER[river], pts }];
  }), [slots, s, river]);
  const bands = useMemo(() => [{ id: "n", label: t.chart.normalBand, name: t.chart.normalBand, color: COLORS.band, pts: norm.p10.map((lo, x) => [x, lo, norm.p90[x]] as [number, number, number]) }], [norm, t]);
  const suggest = [{ y: now, l: String(now) }, { y: top, l: `${c.bigFlood}, ${top}` }, { y: bottom, l: `${c.bigDrought}, ${bottom}` }].filter((x) => !slots.includes(x.y));

  return (
    <>
      <div className="controls">
        <ul className="chips">
          {chosen.map(({ y, color }) => (
            <li key={y}><button type="button" onClick={() => drop(y)} aria-label={fill(c.remove, { y })}><i style={{ background: color }} />{y}<span aria-hidden>×</span></button></li>
          ))}
        </ul>
        <label>{c.add}
          <select value="" disabled={full} onChange={(e) => e.target.value && add(Number(e.target.value))}>
            <option value="" />
            {[...ys].reverse().filter((y) => !slots.includes(y.year)).map((y) => <option key={y.year}>{y.year}</option>)}
          </select>
        </label>
        {!full && suggest.map((x) => <button key={x.y} type="button" className="link" onClick={() => add(x.y)}>{x.l}</button>)}
        {full && <span className="sub">{c.limit}</span>}
      </div>
      <Chart title={c.yearsTitle} t={t.chart} lines={lines} bands={bands} refs={flood ? [{ y: flood, label: t.flood.flood }] : []}
        xTicks={calendarTicks(f)} fx={(x) => f.dayMonth(dayOf(2001, 0, 1) + x)} fy={f.m} fyTick={(y) => f.n(y / 100)} unit={t.chart.meters} height={480} />
      <div className="table-scroll fit">
        <table>
          <thead><tr><th scope="col">{t.chart.year}</th><th scope="col">{fill(c.onDate, { date: f.dayMonth(last) })}</th><th scope="col">{c.peak}</th><th scope="col">{c.low}</th></tr></thead>
          <tbody>{chosen.map(({ y, color }) => {
            const e = ys.find((k) => k.year === y);
            const v = near(s, sameDate(last, y), 2);
            return e && (
              <tr key={y}><th scope="row"><i className="dot" style={{ background: color }} />{y}</th><td>{v === null ? "" : f.m(v)}</td>
                <td>{f.m(e.max)} <span className="sub">{f.dayMon(e.maxDay)}</span></td><td>{f.m(e.min)} <span className="sub">{f.dayMon(e.minDay)}</span></td></tr>);
          })}</tbody>
        </table>
      </div>
    </>
  );
}

/** Diferença de cada rio em relação à própria média da data, nos últimos 365 dias. */
export function CompareRivers({ lang, from, negro, solimoes }: { lang: Lang; from: number; negro: (number | null)[]; solimoes: (number | null)[] }) {
  const t = dicts[lang];
  const f = useMemo(() => formatter(lang), [lang]);
  const lines = useMemo(() => {
    const p = (a: (number | null)[]) => a.map((y, i) => [from + i, y] as [number, number | null]);
    return [
      { id: "n", label: `${t.river.negro}, Manaus`, end: t.river.negro, color: RIVER.negro, pts: p(negro) },
      { id: "s", label: `${t.river.solimoes}, Manacapuru`, end: t.river.solimoes, color: RIVER.solimoes, pts: p(solimoes) },
    ];
  }, [from, negro, solimoes, t]);
  return <Chart title={t.compare.riversTitle} t={t.chart} lines={lines} zero xTicks={dayTicks(from, from + negro.length - 1, f)}
    fx={f.long} fy={f.signed} fyTick={(y) => `${y > 0 ? "+" : y < 0 ? "−" : ""}${f.n(Math.abs(y) / 100, y % 100 ? 1 : 0)}`} unit={t.chart.meters} dotLast={["n", "s"]} />;
}
