"use client";
import { useState } from "react";
import { useWidth } from "./Chart";
import { useDraw } from "./Motion";
import { COLORS } from "./ticks";

export type Bar = { key: string; tick?: string; lo: number; hi: number; mean?: number; light?: boolean; tip: string[]; title: string };

export function RangeBars({ label, bars, ref_, unit, height = 300, color = COLORS.main, name = [] }: { label: string; bars: Bar[]; ref_?: { y: number; label: string }; unit: string; height?: number; color?: string; /** Barras com o nome escrito: a mais alta e a mais baixa. */ name?: string[] }) {
  const [box, W] = useWidth<HTMLDivElement>();
  const phase = useDraw(box);
  const [h, setH] = useState<number | null>(null);
  if (!bars.length) return null;
  const L = 34, R = 4, T = 32, B = 26;
  const lo = Math.floor(Math.min(...bars.map((b) => b.lo)) / 500) * 500;
  const hi = Math.ceil(Math.max(...bars.map((b) => b.hi), ref_?.y ?? -Infinity) / 500) * 500;
  const Y = (y: number) => T + (1 - (y - lo) / (hi - lo)) * (height - T - B);
  const slot = (W - L - R) / bars.length;
  const bw = Math.min(24, Math.max(1.5, slot - (slot > 6 ? 2 : 1)));
  const ticks: number[] = [];
  for (let y = lo; y <= hi; y += 500) ticks.push(y);
  const labels = bars.filter((b) => b.tick).length;
  const every = Math.ceil(labels / Math.max(2, Math.floor((W - L) / 44)));
  let seen = -1;
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((((e.clientX - r.left) * W) / r.width - L) / slot);
    setH(i >= 0 && i < bars.length ? i : null);
  };
  const cx = (i: number) => L + slot * (i + 0.5);
  return (
    <div ref={box} className="chart-box" data-phase={phase}>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} role="img" aria-label={label} tabIndex={0}
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={(e) => e.pointerType === "mouse" && setH(null)} onBlur={() => setH(null)}
        onKeyDown={(e) => { const k = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (k) { e.preventDefault(); setH((x) => Math.min(bars.length - 1, Math.max(0, (x ?? bars.length) + k))); } }}>
        <text x={0} y={11} className="tick">{unit}</text>
        {ticks.map((y) => <g key={y}><line x1={L} x2={W - R} y1={Y(y)} y2={Y(y)} className="grid" /><text x={L - 7} y={Y(y) + 4} textAnchor="end" className="tick">{y / 100}</text></g>)}
        <g className="plot">{bars.map((b, i) => {
          if (b.tick) seen++;
          return (
            <g key={b.key} opacity={h !== null && h !== i ? 0.55 : 1}>
              <rect x={cx(i) - bw / 2} width={bw} y={Y(b.hi)} height={Math.max(2, Y(b.lo) - Y(b.hi))} rx={Math.min(4, bw / 2)} fill={color} opacity={b.light ? 0.35 : b.mean !== undefined ? 0.3 : 1} />
              {ref_ && b.mean === undefined && b.hi > ref_.y && <rect x={cx(i) - bw / 2} width={bw} y={Y(b.hi)} height={Y(ref_.y) - Y(b.hi)} rx={Math.min(4, bw / 2)} fill={COLORS.main} />}
              {b.mean !== undefined && <circle cx={cx(i)} cy={Y(b.mean)} r={5} fill={color} className="ring" />}
              {b.tick && seen % every === 0 && <text x={cx(i)} y={height - 8} textAnchor="middle" className="tick">{b.tick}</text>}
            </g>
          );
        })}</g>
        {name.map((k, j) => { const i = bars.findIndex((b) => b.key === k); return i >= 0 && <text key={j} x={cx(i)} y={j ? Y(bars[i].lo) + 15 : Y(bars[i].hi) - 6} textAnchor={cx(i) > W - 30 ? "end" : "middle"} className="ref-label">{k}</text>; })}
        {ref_ && <g><line x1={L} x2={W - R} y1={Y(ref_.y)} y2={Y(ref_.y)} className="ref" /><text x={W - R} y={11} textAnchor="end" className="ref-label">{ref_.label}</text></g>}
      </svg>
      {h !== null && (
        <div className="tip" role="status" style={cx(h) > W / 2 ? { right: `${((W - cx(h) + 14) / W) * 100}%` } : { left: `${((cx(h) + 14) / W) * 100}%` }}>
          <b>{bars[h].title}</b>{bars[h].tip.map((x) => <span key={x}>{x}</span>)}
        </div>
      )}
    </div>
  );
}
