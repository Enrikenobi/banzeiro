"use client";
import { useMemo, useState } from "react";
import { dicts, type Lang } from "@/i18n";
import { formatter } from "@/i18n/format";
import type { Outlook } from "@/lib/analysis";
import { useWidth } from "./Chart";
import { COLORS } from "./ticks";

export function OutlookPlot({ lang, o, now }: { lang: Lang; o: Outlook; now: number }) {
  const t = dicts[lang].forecast;
  const f = useMemo(() => formatter(lang), [lang]);
  const [box, W] = useWidth<HTMLDivElement>();
  const [sel, setSel] = useState<number | null>(null);
  const H = 320, L = 40, R = 14, T = 28, B = 42;
  const dom = (v: number[]) => { const step = Math.max(...v) - Math.min(...v) > 900 ? 300 : 100; const lo = Math.floor(Math.min(...v) / step) * step, hi = Math.ceil(Math.max(...v) / step) * step; const k: number[] = []; for (let x = lo; x <= hi; x += step) k.push(x); return { lo, hi, k }; };
  const dx = dom([...o.pairs.map((p) => p.x), now]), dy = dom([...o.pairs.map((p) => p.y), o.lo, o.hi]);
  const X = (x: number) => L + ((x - dx.lo) / (dx.hi - dx.lo)) * (W - L - R);
  const Y = (y: number) => T + (1 - (y - dy.lo) / (dy.hi - dy.lo)) * (H - T - B);
  const fit = (x: number) => Math.min(dy.hi, Math.max(dy.lo, o.a + o.b * x));
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) * W) / r.width, py = e.clientY - r.top;
    let best = -1, d = 900;
    o.pairs.forEach((p, i) => { const q = (X(p.x) - px) ** 2 + (Y(p.y) - py) ** 2; if (q < d) { d = q; best = i; } });
    setSel(best < 0 ? null : best);
  };
  const p = sel === null ? null : o.pairs[sel];
  return (
    <div ref={box} className="chart-box">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={`${t.xToday} × ${o.kind === "peak" ? t.yPeak : t.yLow}`} onPointerMove={pick} onPointerDown={pick} onPointerLeave={(e) => e.pointerType === "mouse" && setSel(null)}>
        {dy.k.map((y) => <g key={y}><line x1={L} x2={W - R} y1={Y(y)} y2={Y(y)} className="grid" /><text x={L - 7} y={Y(y) + 4} textAnchor="end" className="tick">{f.n(y / 100)}</text></g>)}
        {dx.k.filter((_, i) => i % Math.ceil(dx.k.length / (W / 60)) === 0).map((x) => <text key={x} x={X(x)} y={H - B + 18} textAnchor="middle" className="tick">{f.n(x / 100)}</text>)}
        <text x={0} y={10} className="tick">{o.kind === "peak" ? t.yPeak : t.yLow} (m)</text>
        <text x={W - R} y={H - 4} textAnchor="end" className="tick">{t.xToday} (m)</text>
        {o.pairs.map((q, i) => <circle key={q.year} cx={X(q.x)} cy={Y(q.y)} r={i === sel ? 6 : 4} fill={COLORS.band} opacity={i === sel ? 1 : 0.55} />)}
        <line x1={X(dx.lo)} x2={X(dx.hi)} y1={Y(fit(dx.lo))} y2={Y(fit(dx.hi))} className="ref" />
        <line x1={X(now)} x2={X(now)} y1={Y(o.lo)} y2={Y(o.hi)} stroke={COLORS.red} strokeWidth={3} strokeLinecap="round" />
        <circle cx={X(now)} cy={Y(o.cm)} r={7} fill={COLORS.red} className="ring" />
        <text x={X(now) + (X(now) > W - 90 ? -12 : 12)} y={Y(o.cm) + 5} textAnchor={X(now) > W - 90 ? "end" : "start"} className="ref-label">{o.year}: {f.m(o.cm)}</text>
      </svg>
      {p && <div className="tip" role="status" style={X(p.x) > W / 2 ? { right: `${((W - X(p.x) + 12) / W) * 100}%` } : { left: `${((X(p.x) + 12) / W) * 100}%` }}><b>{p.year}</b><span>{t.xToday}: {f.m(p.x)}</span><span>{o.kind === "peak" ? t.yPeak : t.yLow}: {f.m(p.y)}</span></div>}
    </div>
  );
}
