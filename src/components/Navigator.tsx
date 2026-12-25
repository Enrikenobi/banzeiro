"use client";
import { useMemo, useRef } from "react";
import type { Fmt } from "@/i18n/format";
import { dayOf, lastDay, yearOf, type Series } from "@/lib/series";
import { useWidth } from "./Chart";
import { COLORS } from "./ticks";

/** A série inteira em miniatura, com uma janela que se arrasta e se estica. */
export function Navigator({ s, a, b, onChange, f, label }: { s: Series; a: number; b: number; onChange: (a: number, b: number) => void; f: Fmt; label: string }) {
  const [box, W] = useWidth<HTMLDivElement>();
  const H = 62, P = 10;
  const end = lastDay(s), span = Math.max(1, end - s.start);
  const X = (d: number) => P + ((d - s.start) / span) * (W - 2 * P);
  const grab = useRef<{ kind: "a" | "b" | "both"; x: number; a: number; b: number } | null>(null);

  const path = useMemo(() => {
    const n = Math.max(1, Math.ceil(s.v.length / (W - 2 * P)));
    let lo = Infinity, hi = -Infinity;
    for (const x of s.v) if (x !== null) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
    const Y = (y: number) => 6 + (1 - (y - lo) / Math.max(1, hi - lo)) * (H - 26);
    let d = "";
    for (let i = 0; i < s.v.length; i += n) {
      let mn = Infinity, mx = -Infinity;
      for (let k = i; k < i + n && k < s.v.length; k++) { const x = s.v[k]; if (x !== null) { mn = Math.min(mn, x); mx = Math.max(mx, x); } }
      if (mn < Infinity) { const x = X(s.start + i).toFixed(1); d += `M${x} ${(Y(mx) - 0.5).toFixed(1)}V${(Y(mn) + 0.5).toFixed(1)}`; }
    }
    return d;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s, W]);

  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const tol = e.pointerType === "mouse" ? 8 : 20;
    const da = Math.abs(x - X(a)), db = Math.abs(x - X(b));
    const wide = X(b) - X(a) > tol * 2.5;
    let kind: "a" | "b" | "both" = "both";
    if (Math.min(da, db) < tol && (wide || x < X(a) || x > X(b))) kind = da < db ? "a" : "b";
    let [p, q] = [a, b];
    if (kind === "both" && (x < X(a) || x > X(b))) {
      const w = b - a, c = s.start + ((x - P) / (W - 2 * P)) * span;
      p = Math.round(Math.min(end - w, Math.max(s.start, c - w / 2))); q = p + w;
      onChange(p, q);
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    grab.current = { kind, x: e.clientX, a: p, b: q };
  };
  const move = (e: React.PointerEvent) => {
    const g = grab.current;
    if (!g) return;
    const d = Math.round(((e.clientX - g.x) / (W - 2 * P)) * span);
    if (g.kind === "a") onChange(Math.min(g.b - 14, Math.max(s.start, g.a + d)), g.b);
    else if (g.kind === "b") onChange(g.a, Math.max(g.a + 14, Math.min(end, g.b + d)));
    else { const k = Math.min(end - g.b, Math.max(s.start - g.a, d)); onChange(g.a + k, g.b + k); }
  };
  const key = (e: React.KeyboardEvent) => {
    const k = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!k) return;
    e.preventDefault();
    const d = Math.min(end - b, Math.max(s.start - a, Math.round((b - a) / 4) * k));
    onChange(a + d, b + d);
  };
  const years = span / 365, step = years > 60 ? 20 : years > 25 ? 10 : years > 10 ? 5 : 1;
  const ticks: number[] = [];
  for (let y = Math.ceil((yearOf(s.start) + 0.01) / step) * step; y <= yearOf(end); y += step) ticks.push(y);
  return (
    <div ref={box} className="navigator">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="slider" tabIndex={0} aria-label={label} aria-valuemin={s.start} aria-valuemax={end} aria-valuenow={a} aria-valuetext={`${f.long(a)} – ${f.long(b)}`}
        onPointerDown={down} onPointerMove={move} onPointerUp={() => { grab.current = null; }} onPointerCancel={() => { grab.current = null; }} onKeyDown={key}>
        <path d={path} stroke={COLORS.main} strokeWidth="1" opacity=".8" />
        {ticks.map((y) => <text key={y} x={X(dayOf(y, 0, 1))} y={H - 3} textAnchor="middle" className="tick">{y}</text>)}
        <rect x={P} width={Math.max(0, X(a) - P)} y="0" height={H - 16} className="nav-off" /><rect x={X(b)} width={Math.max(0, W - P - X(b))} y="0" height={H - 16} className="nav-off" />
        <rect x={X(a)} width={Math.max(2, X(b) - X(a))} y="1" height={H - 18} className="nav-win" />
        {[a, b].map((d, i) => <rect key={i} x={X(d) - 4} y={13} width="8" height="20" rx="4" className="nav-handle" />)}
      </svg>
    </div>
  );
}
