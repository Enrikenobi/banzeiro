"use client";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Dict } from "@/i18n";

export type Line = { id: string; label: string; color: string; pts: [number, number | null][]; dash?: boolean; thin?: boolean };
export type Band = { id: string; label: string; color: string; pts: [number, number, number][]; strong?: boolean };
export type Ref = { y: number; label: string };

type Props = {
  title: string; t: Dict["chart"];
  lines: Line[]; bands?: Band[]; refs?: Ref[];
  xTicks: { x: number; label: string }[];
  fx: (x: number) => string; fy: (y: number) => string; fyTick: (y: number) => string;
  height?: number; unit?: string; zero?: boolean; dotLast?: string[];
};

const niceStep = (raw: number) => {
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].find((k) => k * p >= raw)! * p;
};

export function useWidth<T extends HTMLElement>(initial = 720) {
  const ref = useRef<T>(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export function Chart({ title, t, lines, bands = [], refs = [], xTicks, fx, fy, fyTick, height = 340, unit, zero, dotLast = [] }: Props) {
  const [box, W] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const tableId = useId();
  const H = W < 520 ? Math.round(height * 0.85) : height;
  const L = 40, R = 14, T = 28, B = 28;

  const maps = useMemo(() => ({
    lines: lines.map((l) => new Map(l.pts)),
    bands: bands.map((b) => new Map(b.pts.map((p) => [p[0], p] as const))),
  }), [lines, bands]);
  const xs = useMemo(() => {
    const s = new Set<number>();
    for (const l of lines) for (const p of l.pts) s.add(p[0]);
    for (const b of bands) for (const p of b.pts) s.add(p[0]);
    return [...s].sort((a, b) => a - b);
  }, [lines, bands]);

  const dom = useMemo(() => {
    let lo = Infinity, hi = -Infinity;
    const see = (y: number | null) => { if (y !== null && Number.isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } };
    for (const l of lines) for (const p of l.pts) see(p[1]);
    for (const b of bands) for (const p of b.pts) { see(p[1]); see(p[2]); }
    if (zero) see(0);
    // Cotas de referência só entram quando estão perto dos dados, para não achatar o gráfico.
    const span0 = hi - lo;
    for (const r of refs) if (r.y <= hi + span0 * 0.35 && r.y >= lo - span0 * 0.35) see(r.y);
    if (!Number.isFinite(lo)) return null;
    if (hi - lo < 10) { lo -= 5; hi += 5; }
    const step = niceStep((hi - lo) / 5);
    lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
    const ticks: number[] = [];
    for (let y = lo; y <= hi + 1e-6; y += step) ticks.push(y);
    return { lo, hi, ticks };
  }, [lines, bands, refs, zero]);

  if (!dom || xs.length < 2) return <div ref={box} />;
  const x0 = xs[0], x1 = xs[xs.length - 1];
  const X = (x: number) => L + ((x - x0) / (x1 - x0)) * (W - L - R);
  const Y = (y: number) => T + (1 - (y - dom.lo) / (dom.hi - dom.lo)) * (H - T - B);

  const linePath = (pts: Line["pts"]) => {
    let d = "", pen = false;
    for (const [x, y] of pts) {
      if (y === null) { pen = false; continue; }
      d += `${pen ? "L" : "M"}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`;
      pen = true;
    }
    return d;
  };
  const bandPath = (pts: Band["pts"]) => {
    const p = pts.filter((q) => Number.isFinite(q[1]));
    if (!p.length) return "";
    return `M${p.map((q) => `${X(q[0]).toFixed(1)} ${Y(q[2]).toFixed(1)}`).join("L")}L${[...p].reverse().map((q) => `${X(q[0]).toFixed(1)} ${Y(q[1]).toFixed(1)}`).join("L")}Z`;
  };

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const v = x0 + (((e.clientX - r.left) * (W / r.width) - L) / (W - L - R)) * (x1 - x0);
    let lo = 0, hi = xs.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] < v) lo = m; else hi = m; }
    setHover(Math.abs(xs[lo] - v) < Math.abs(xs[hi] - v) ? lo : hi);
  };
  const key = (e: KeyboardEvent) => {
    const k = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!k) { if (e.key === "Escape") setHover(null); return; }
    e.preventDefault();
    const jump = (e.shiftKey ? 10 : 1) * k;
    setHover((h) => Math.min(xs.length - 1, Math.max(0, (h ?? xs.length - 1) + jump)));
  };

  const hx = hover === null ? null : xs[Math.min(hover, xs.length - 1)];
  const ticksX = xTicks.filter((k) => k.x >= x0 && k.x <= x1);
  const maxT = Math.max(2, Math.floor((W - L - R) / 62));
  const every = Math.ceil(ticksX.length / maxT);
  const legend = [...lines.map((l) => ({ ...l, kind: l.dash ? "dash" : "line" })), ...bands.map((b) => ({ ...b, kind: "band" }))];
  const tableXs = xs.length > 400 ? xs.filter((_, i) => i % Math.ceil(xs.length / 400) === 0) : xs;

  return (
    <figure className="chart">
      {legend.length > 1 && (
        <ul className="legend">
          {legend.map((l) => (
            <li key={l.id}><i className={`key key-${l.kind}`} style={{ "--c": l.color } as React.CSSProperties} />{l.label}</li>
          ))}
        </ul>
      )}
      <div ref={box} className="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={title} tabIndex={0}
          onPointerMove={move} onPointerDown={move} onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)} onKeyDown={key} onBlur={() => setHover(null)}>
          {dom.ticks.map((y) => (
            <g key={y}>
              <line x1={L} x2={W - R} y1={Y(y)} y2={Y(y)} className={zero && Math.abs(y) < 1e-6 ? "axis-zero" : "grid"} />
              <text x={L - 7} y={Y(y) + 4} textAnchor="end" className="tick">{fyTick(y)}</text>
            </g>
          ))}
          {unit && <text x={0} y={11} className="tick">{unit}</text>}
          {ticksX.map((k, i) => i % every === 0 && (
            <text key={k.x} x={X(k.x)} y={H - 8} textAnchor={X(k.x) > W - R - 24 ? "end" : X(k.x) < L + 16 ? "start" : "middle"} className="tick">{k.label}</text>
          ))}
          {bands.map((b) => <path key={b.id} d={bandPath(b.pts)} fill={b.color} opacity={b.strong ? 0.26 : 0.16} />)}
          {refs.filter((r) => r.y >= dom.lo && r.y <= dom.hi).map((r) => (
            <g key={r.label}>
              <line x1={L} x2={W - R} y1={Y(r.y)} y2={Y(r.y)} className="ref" />
              <text x={W - R} y={Y(r.y) - 5} textAnchor="end" className="ref-label">{r.label} {fy(r.y)}</text>
            </g>
          ))}
          {lines.map((l) => <path key={l.id} d={linePath(l.pts)} fill="none" stroke={l.color} strokeWidth={l.thin ? 1.5 : 2.25} strokeDasharray={l.dash ? "6 4" : undefined} strokeLinejoin="round" strokeLinecap="round" />)}
          {lines.filter((l) => dotLast.includes(l.id)).map((l) => {
            const p = [...l.pts].reverse().find((q) => q[1] !== null);
            return p && <circle key={l.id} cx={X(p[0])} cy={Y(p[1]!)} r={5} fill={l.color} className="ring" />;
          })}
          {hx !== null && (
            <g>
              <line x1={X(hx)} x2={X(hx)} y1={T} y2={H - B} className="cross" />
              {lines.map((l, i) => { const y = maps.lines[i].get(hx); return y != null && <circle key={l.id} cx={X(hx)} cy={Y(y)} r={4.5} fill={l.color} className="ring" />; })}
            </g>
          )}
        </svg>
        {hx !== null && (
          <div className="tip" role="status" style={X(hx) > W / 2 ? { right: `${((W - X(hx) + 12) / W) * 100}%` } : { left: `${((X(hx) + 12) / W) * 100}%` }}>
            <b>{fx(hx)}</b>
            {lines.map((l, i) => {
              const y = maps.lines[i].get(hx);
              return y !== undefined && <span key={l.id}><i className={`key key-${l.dash ? "dash" : "line"}`} style={{ "--c": l.color } as React.CSSProperties} /><em>{y === null ? t.noReading : fy(y)}</em> {l.label}</span>;
            })}
            {bands.map((b, i) => { const p = maps.bands[i].get(hx); return p && Number.isFinite(p[1]) && <span key={b.id}><i className="key key-band" style={{ "--c": b.color } as React.CSSProperties} /><em>{fy(p[1])} – {fy(p[2])}</em> {b.label}</span>; })}
          </div>
        )}
      </div>
      <button type="button" className="link small" aria-expanded={table} aria-controls={tableId} onClick={() => setTable(!table)}>{table ? t.hide : t.tableView}</button>
      <div id={tableId} hidden={!table} className="table-scroll table-tall">
        {table && (
          <table>
            <thead><tr><th scope="col">{t.day}</th>{lines.map((l) => <th scope="col" key={l.id}>{l.label}</th>)}{bands.map((b) => <th scope="col" key={b.id}>{b.label}</th>)}</tr></thead>
            <tbody>{tableXs.map((x) => (
              <tr key={x}><th scope="row">{fx(x)}</th>
                {lines.map((l, i) => { const y = maps.lines[i].get(x); return <td key={l.id}>{y == null ? "" : fy(y)}</td>; })}
                {bands.map((b, i) => { const p = maps.bands[i].get(x); return <td key={b.id}>{p && Number.isFinite(p[1]) ? `${fy(p[1])} – ${fy(p[2])}` : ""}</td>; })}
              </tr>))}</tbody>
          </table>
        )}
      </div>
    </figure>
  );
}
