"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { dicts, type Lang } from "@/i18n";
import { formatter } from "@/i18n/format";
import { dailyMeans } from "@/lib/analysis";
import { calendarIndex, dayOf, lastDay, yearOf, type Series } from "@/lib/series";
import { useWidth } from "./Chart";
import { Loading } from "./Loading";
import { useDraw, useNear } from "./Motion";
import { useDark } from "./theme";
import { useSeries } from "./useSeries";

const DIFF = [[122, 24, 12], [194, 51, 29], [229, 142, 116], [236, 236, 230], [132, 170, 208], [31, 95, 168], [12, 45, 92]];
/** No escuro, o normal fica escuro e os extremos acendem. */
const DIFF_DARK = [[255, 196, 178], [236, 112, 86], [146, 52, 36], [36, 50, 45], [38, 82, 138], [92, 152, 222], [186, 218, 250]];
const LEVEL = [[226, 236, 242], [150, 188, 217], [66, 126, 184], [23, 74, 134], [8, 32, 66]];
const LEVEL_DARK = [[24, 42, 40], [34, 72, 102], [58, 122, 178], [116, 176, 228], [198, 226, 250]];
const mix = (ramp: number[][], p: number) => {
  const x = Math.min(0.9999, Math.max(0, p)) * (ramp.length - 1), i = Math.floor(x), k = x - i;
  return ramp[i].map((c, j) => Math.round(c + (ramp[i + 1][j] - c) * k));
};
const css = (ramp: number[][]) => `linear-gradient(90deg, ${ramp.map((c) => `rgb(${c})`).join(",")})`;

/** Todos os anos de uma estação: uma linha por ano, uma coluna por dia. */
export function HeatMap({ lang, slug }: { lang: Lang; slug: string }) {
  const [box, near] = useNear<HTMLDivElement>();
  const { s, error, retry } = useSeries(slug, near);
  const t = dicts[lang];
  if (!s) return <div ref={box}><Loading of="heat" t={t} error={error} retry={retry} /></div>;
  if (!s.v.length) return null;
  return <Heat lang={lang} s={s} />;
}

function Heat({ lang, s }: { lang: Lang; s: Series }) {
  const t = dicts[lang], h = t.heat;
  const f = useMemo(() => formatter(lang), [lang]);
  const [box, W] = useWidth<HTMLDivElement>();
  const phase = useDraw(box);
  const cv = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<"diff" | "level">("diff");
  const [pos, setPos] = useState<[row: number, col: number] | null>(null);
  const dark = useDark();
  const diffRamp = dark ? DIFF_DARK : DIFF;
  const levelRamp = dark ? LEVEL_DARK : LEVEL;
  const y0 = yearOf(s.start), last = lastDay(s), rows = yearOf(last) - y0 + 1;
  const L = 40, T = 22;
  const rh = Math.max(3, Math.min(12, Math.round((W < 520 ? 400 : 500) / rows)));
  const H = rh * rows;

  const grid = useMemo(() => {
    const mean = dailyMeans(s, -1);
    const cm: (number | null)[] = new Array(rows * 365).fill(null), diff: (number | null)[] = [...cm];
    s.v.forEach((x, i) => {
      if (x === null) return;
      const d = s.start + i, c = calendarIndex(d), k = (yearOf(d) - y0) * 365 + c;
      cm[k] = x; diff[k] = Math.round(x - mean[c]);
    });
    const abs = diff.filter((x): x is number => x !== null).map(Math.abs).sort((a, b) => a - b);
    const vals = cm.filter((x): x is number => x !== null).sort((a, b) => a - b);
    const p98 = abs.length ? abs[Math.floor(abs.length * 0.98)] : 50;
    return { cm, diff, top: Math.max(50, Math.ceil(p98 / 50) * 50), lo: vals[0] ?? 0, hi: vals[vals.length - 1] ?? 1 };
  }, [s, rows, y0]);

  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    c.width = 365; c.height = rows;
    const g = c.getContext("2d")!, img = g.createImageData(365, rows);
    for (let k = 0; k < rows * 365; k++) {
      const x = mode === "diff" ? grid.diff[k] : grid.cm[k];
      if (x === null) continue;
      const [r, gg, b] = mode === "diff" ? mix(diffRamp, 0.5 + x / grid.top / 2) : mix(levelRamp, (x - grid.lo) / Math.max(1, grid.hi - grid.lo));
      img.data.set([r, gg, b, 255], k * 4);
    }
    g.putImageData(img, 0, 0);
  }, [grid, mode, rows, diffRamp, levelRamp]);

  const move = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPos([Math.min(rows - 1, Math.max(0, Math.floor((e.clientY - r.top) / rh))), Math.min(364, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * 365)))]);
  };
  const key = (e: React.KeyboardEvent) => {
    const m = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -7], ArrowRight: [0, 7] }[e.key];
    if (!m) return;
    e.preventDefault();
    setPos((p) => { const [r, c] = p ?? [rows - 1, 180]; return [Math.min(rows - 1, Math.max(0, r + m[0])), Math.min(364, Math.max(0, c + m[1]))]; });
  };
  const step = rows > 60 ? 20 : rows > 25 ? 10 : 5;
  const years = Array.from({ length: rows }, (_, i) => y0 + i).filter((y) => y % step === 0);
  const months = Array.from({ length: 12 }, (_, m) => m).filter((m) => W > 520 || m % 2 === 0);
  const PW = W - L;
  const k = pos && pos[0] * 365 + pos[1];
  const px = pos ? L + ((pos[1] + 0.5) / 365) * PW : 0;
  return (
    <figure className="heat">
      <div className="controls">
        <div className="seg" role="group">
          {(["diff", "level"] as const).map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{h[m]}</button>)}
        </div>
        <div className="ramp">
          <span>{mode === "diff" ? `−${f.m(grid.top)} ${h.lower}` : f.m(grid.lo)}</span>
          <i style={{ background: css(mode === "diff" ? diffRamp : levelRamp) }} />
          <span>{mode === "diff" ? `+${f.m(grid.top)} ${h.higher}` : f.m(grid.hi)}</span>
        </div>
      </div>
      <div ref={box} className="heat-box" data-phase={phase} style={{ height: H + T + 6 }}>
        {months.map((m) => <span key={m} className="heat-m" style={{ left: L + ((dayOf(2001, m, 1) - dayOf(2001, 0, 1)) / 365) * PW }}>{f.month(m)}</span>)}
        {years.map((y) => <span key={y} className="heat-y" style={{ top: T + (y - y0 + 0.5) * rh }}>{y}</span>)}
        <div className="heat-plot" style={{ left: L, top: T, height: H }} tabIndex={0} role="img" aria-label={`${h.title}: ${y0}–${y0 + rows - 1}`}
          onPointerMove={move} onPointerDown={move} onPointerLeave={(e) => e.pointerType === "mouse" && setPos(null)} onKeyDown={key} onBlur={() => setPos(null)}>
          <canvas ref={cv} />
          {pos && <i className="heat-row" style={{ top: pos[0] * rh, height: rh }} />}
          {pos && <i className="heat-cell" style={{ left: `${((pos[1] + 0.5) / 365) * 100}%`, top: (pos[0] + 0.5) * rh }} />}
        </div>
        {pos && k !== null && (
          <div className="tip" role="status" style={{ top: Math.min(H - 50, Math.max(0, T + pos[0] * rh - 40)), ...(px > W / 2 ? { right: W - px + 14 } : { left: px + 14 }) }}>
            <b>{f.dayMonth(dayOf(2001, 0, 1) + pos[1])}, {y0 + pos[0]}</b>
            {grid.cm[k] === null ? <span>{t.chart.noReading}</span> : <><span><em>{f.m(grid.cm[k]!)}</em></span><span>{f.signed(grid.diff[k]!)} {t.table.vsMean.toLowerCase()}</span></>}
          </div>
        )}
      </div>
    </figure>
  );
}
