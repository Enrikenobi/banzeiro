"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { dicts, type Lang } from "@/i18n";
import { fill, formatter } from "@/i18n/format";
import { at, isoDay, lastDay, toDay, type Series } from "@/lib/series";
import { Chart } from "./Chart";
import { Loading } from "./Loading";
import { Navigator } from "./Navigator";
import { dayTicks, RIVER } from "./ticks";
import type { River } from "@/lib/stations";
import { useSeries } from "./useSeries";

const PRESETS = [["p30", 30], ["p1y", 365], ["p5y", 1826], ["p20y", 7305], ["all", Infinity]] as const;

export function HistoryView({ lang, slug, river, flood }: { lang: Lang; slug: string; river: River; flood?: number }) {
  const { s, error, retry } = useSeries(slug);
  const t = dicts[lang];
  if (!s) return <Loading of="history" t={t} error={error} retry={retry} />;
  if (!s.v.length) return <p className="note">{t.noData}</p>;
  return <Explorer lang={lang} s={s} slug={slug} river={river} flood={flood} />;
}

function Explorer({ lang, s, slug, river, flood }: { lang: Lang; s: Series; slug: string; river: River; flood?: number }) {
  const t = dicts[lang];
  const h = t.history;
  const f = useMemo(() => formatter(lang), [lang]);
  const end = lastDay(s);
  const [preset, setPreset] = useState<string | null>("p5y");
  const [[a, b], setRange] = useState<[number, number]>([Math.max(s.start, end - 1826), end]);
  const ready = useRef(false);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const p = q.get("p");
    const hit = PRESETS.find(([id]) => id === p);
    if (hit) {
      setPreset(hit[0]);
      setRange([Math.max(s.start, end - hit[1]), end]);
    } else {
      const fromStr = q.get("de"), toStr = q.get("ate");
      const iso = /^\d{4}-\d\d-\d\d$/;
      if (fromStr && toStr && iso.test(fromStr) && iso.test(toStr)) {
        const x = Math.min(end, Math.max(s.start, toDay(fromStr)));
        const y = Math.min(end, Math.max(s.start, toDay(toStr)));
        if (y - x >= 7) { setPreset(null); setRange([x, y]); }
      }
    }
    ready.current = true;
  }, [s.start, end]);

  useEffect(() => {
    if (!ready.current) return;
    const url = new URL(location.href);
    if (preset === "p5y") {
      url.searchParams.delete("p"); url.searchParams.delete("de"); url.searchParams.delete("ate");
    } else if (preset) {
      url.searchParams.set("p", preset); url.searchParams.delete("de"); url.searchParams.delete("ate");
    } else {
      url.searchParams.delete("p"); url.searchParams.set("de", isoDay(a)); url.searchParams.set("ate", isoDay(b));
    }
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [preset, a, b]);

  const view = useMemo(() => {
    const n = Math.max(1, Math.ceil((b - a + 1) / 730));
    const line: [number, number | null][] = [], band: [number, number, number][] = [];
    let hi: [number, number] | null = null, lo: [number, number] | null = null, sum = 0, cnt = 0;
    for (let d = a; d <= b; d += n) {
      let q = 0, c = 0, mn = Infinity, mx = -Infinity;
      for (let k = d; k < d + n && k <= b; k++) {
        const y = at(s, k);
        if (y === null) continue;
        q += y; c++; mn = Math.min(mn, y); mx = Math.max(mx, y);
        if (!hi || y > hi[1]) hi = [k, y];
        if (!lo || y < lo[1]) lo = [k, y];
      }
      sum += q; cnt += c;
      line.push([d, c ? q / c : null]);
      if (n > 1 && c) band.push([d, mn, mx]);
    }
    return { n, line, band, hi, lo, avg: cnt ? sum / cnt : null };
  }, [s, a, b]);

  const pick = (id: string, n: number) => { setPreset(id); setRange([Math.max(s.start, end - n), end]); };
  const setDate = (which: 0 | 1, iso: string) => {
    if (!iso) return;
    const d = Math.min(end, Math.max(s.start, toDay(iso)));
    setPreset(null);
    setRange(([x, y]) => (which === 0 ? [Math.min(d, y - 7), y] : [x, Math.max(d, x + 7)]));
  };
  const zoom = (x: number, y: number) => { setPreset(null); const w = Math.max(14, y - x); const from = Math.max(s.start, Math.min(x, end - w)); setRange([from, Math.min(end, from + w)]); };
  const csv = () => {
    const rows = ["data;cota_cm"];
    for (let d = a; d <= b; d++) { const y = at(s, d); if (y !== null) rows.push(`${isoDay(d)};${y}`); }
    const url = URL.createObjectURL(new Blob([rows.join("\n")], { type: "text/csv" }));
    const el = document.createElement("a");
    el.href = url; el.download = `banzeiro-${slug}-${isoDay(a)}-${isoDay(b)}.csv`; el.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const notes = [view.hi && { x: view.hi[0], y: view.hi[1], text: `${f.m(view.hi[1])}, ${f.monYear(view.hi[0])}` }, view.lo && { x: view.lo[0], y: view.lo[1], text: `${f.m(view.lo[1])}, ${f.monYear(view.lo[0])}`, below: true }].filter((n) => n !== null);
  const main = [{ id: "o", label: view.n > 1 ? t.chart.mean : t.chart.observed, color: RIVER[river], pts: view.line, area: view.n === 1 }];
  const bands = view.n > 1 ? [{ id: "mm", label: `${t.chart.min} – ${t.chart.max}`, color: RIVER[river], pts: view.band, strong: true }] : [];
  return (
    <>
      <div className="controls">
        <div className="seg" role="group">
          {PRESETS.map(([id, n]) => <button key={id} type="button" aria-pressed={preset === id} onClick={() => pick(id, n)}>{h[id]}</button>)}
        </div>
        <label>{h.from}<input type="date" value={isoDay(a)} min={isoDay(s.start)} max={isoDay(end)} onChange={(e) => setDate(0, e.target.value)} /></label>
        <label>{h.to}<input type="date" value={isoDay(b)} min={isoDay(s.start)} max={isoDay(end)} onChange={(e) => setDate(1, e.target.value)} /></label>
      </div>
      <Chart title={h.title} t={t.chart} lines={main} bands={bands} refs={flood ? [{ y: flood, label: t.flood.flood }] : []}
        xTicks={dayTicks(a, b, f)} fx={f.long} fy={f.m} fyTick={(y) => f.n(y / 100, Math.abs(y % 100) > 0.01 ? 1 : 0)} unit={t.chart.meters} height={470} notes={notes} onZoom={zoom} dotLast={b === end ? ["o"] : []} />
      <Navigator s={s} a={a} b={b} onChange={zoom} f={f} label={h.window} color={RIVER[river]} />
      <p className="note small"><span className="mouse">{h.hint} </span>{view.n > 1 && `${fill(h.grouped, { n: view.n })} `}{view.avg !== null && `${h.average}: ${f.m(view.avg)}.`}</p>
      <button type="button" className="btn btn-outline" onClick={csv}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>{h.download}</button>
    </>
  );
}
