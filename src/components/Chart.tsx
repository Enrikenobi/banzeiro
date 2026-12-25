"use client";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Dict } from "@/i18n";
import { useDraw } from "./Motion";

export type Line = { id: string; label: string; color: string; pts: [number, number | null][]; dash?: boolean; thin?: boolean;
  /** Preenche a área abaixo da linha. */ area?: boolean;
  /** Escreve o nome no fim da linha. */ end?: string;
  /** Linha de apoio: fora da legenda e do balão. */ quiet?: boolean };
export type Band = { id: string; label: string; color: string; pts: [number, number, number][]; strong?: boolean };
export type Ref = { y: number; label: string };

type Props = {
  title: string; t: Dict["chart"];
  lines: Line[]; bands?: Band[]; refs?: Ref[];
  xTicks: { x: number; label: string }[];
  fx: (x: number) => string; fy: (y: number) => string; fyTick: (y: number) => string;
  height?: number; unit?: string; zero?: boolean; dotLast?: string[];
  /** Recebe o trecho arrastado com o mouse. */ onZoom?: (a: number, b: number) => void;
  /** Dia de hoje, separa medição de previsão. */ mark?: { x: number; label: string };
  noTable?: boolean;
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

export function Chart({ title, t, lines, bands = [], refs = [], xTicks, fx, fy, fyTick, height = 340, unit, zero, dotLast = [], onZoom, mark, noTable }: Props) {
  const [box, W] = useWidth<HTMLDivElement>();
  const phase = useDraw(box);
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const tableId = useId();
  const [drag, setDrag] = useState<[number, number] | null>(null);
  const H = W < 520 ? Math.round(height * 0.85) : height;
  const ends = lines.filter((l) => l.end);
  const L = 40, R = ends.length ? 14 + Math.max(...ends.map((l) => l.end!.length)) * 7.6 : 14, T = 28, B = 28;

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
    // Liga medições a até 16 dias uma da outra (os boletins são semanais e às vezes falta um); vazios maiores ficam abertos.
    const gap = Math.max(16, (1.5 * (x1 - x0)) / (xs.length - 1));
    let d = "", last = -Infinity;
    for (const [x, y] of pts) {
      if (y === null) continue;
      d += `${x - last <= gap ? "L" : "M"}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`;
      last = x;
    }
    return d;
  };
  const bandPath = (pts: Band["pts"]) => {
    const p = pts.filter((q) => Number.isFinite(q[1]));
    if (!p.length) return "";
    return `M${p.map((q) => `${X(q[0]).toFixed(1)} ${Y(q[2]).toFixed(1)}`).join("L")}L${[...p].reverse().map((q) => `${X(q[0]).toFixed(1)} ${Y(q[1]).toFixed(1)}`).join("L")}Z`;
  };

  const valueAt = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.min(x1, Math.max(x0, x0 + (((e.clientX - r.left) * (W / r.width) - L) / (W - L - R)) * (x1 - x0)));
  };
  const down = (e: PointerEvent<SVGSVGElement>) => {
    move(e);
    if (onZoom && e.pointerType === "mouse" && e.button === 0) { e.currentTarget.setPointerCapture(e.pointerId); const v = valueAt(e); setDrag([v, v]); }
  };
  const up = () => {
    if (!drag) return;
    const [a, b] = [Math.min(...drag), Math.max(...drag)];
    setDrag(null);
    if (((b - a) / (x1 - x0)) * (W - L - R) > 12) { setHover(null); onZoom?.(Math.round(a), Math.round(b)); }
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const v = valueAt(e);
    if (drag) setDrag([drag[0], v]);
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
  const maxT = Math.max(2, Math.floor((W - L - R) / (Math.max(0, ...ticksX.map((k) => k.label.length)) > 8 ? 88 : 62)));
  const every = Math.ceil(ticksX.length / maxT);
  const legend = [...lines.filter((l) => !l.quiet).map((l) => ({ ...l, kind: l.dash ? "dash" : "line" })), ...bands.map((b) => ({ ...b, kind: "band" }))];
  // Nome da cota de referência: do lado em que as linhas passam mais longe dele.
  const refSide = (y: number, chars: number) => {
    const w = chars * 7, yy = Y(y) - 9;
    const room = (from: number) => {
      let best = Infinity;
      for (const l of lines) for (const [x, v] of l.pts) if (v !== null && X(x) >= from - 6 && X(x) <= from + w + 6) best = Math.min(best, Math.abs(Y(v) - yy));
      return best;
    };
    return room(L + 4) >= room(W - R - w - 4) ? "start" : "end";
  };
  // Rótulos no fim das linhas, afastados para não se sobrepor.
  const endLabels = ends.flatMap((l) => { const p = [...l.pts].reverse().find((q) => q[1] !== null); return p ? [{ id: l.id, text: l.end!, x: X(p[0]), y: Y(p[1]!), at: 0 }] : []; }).sort((a, b) => a.y - b.y);
  endLabels.forEach((e, i) => { e.at = i ? Math.max(e.y, endLabels[i - 1].at + 15) : e.y; if (e.at > e.y) e.x = Math.max(e.x, endLabels[i - 1].x); });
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
      <div ref={box} className="chart-box" data-phase={phase}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={title} tabIndex={0}
          className={onZoom ? "can-zoom" : undefined}
          onPointerMove={move} onPointerDown={down} onPointerUp={up} onPointerCancel={() => setDrag(null)} onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)} onKeyDown={key} onBlur={() => setHover(null)}>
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
          <g className="plot">
          {bands.map((b) => <path key={b.id} d={bandPath(b.pts)} fill={b.color} opacity={b.strong ? 0.3 : 0.17} />)}
          {refs.filter((r) => r.y > dom.lo && r.y < dom.hi).slice(0, 1).map((r) => <rect key="zone" x={L} width={W - L - R} y={T} height={Math.max(0, Y(r.y) - T)} className="flood-zone" />)}
          {lines.filter((l) => l.area).map((l) => {
            const id = `${tableId}${l.id}`, p = l.pts.filter((q): q is [number, number] => q[1] !== null);
            return p.length > 1 && <g key={id}><defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={l.color} stopOpacity=".28" /><stop offset="1" stopColor={l.color} stopOpacity=".03" /></linearGradient></defs>
              <path d={`${linePath(p)}L${X(p[p.length - 1][0]).toFixed(1)} ${H - B}L${X(p[0][0]).toFixed(1)} ${H - B}Z`} fill={`url(#${id})`} /></g>;
          })}
          {mark && <g><line x1={X(mark.x)} x2={X(mark.x)} y1={T - 6} y2={H - B} className="mark-line" /><text x={X(mark.x)} y={T - 11} textAnchor="middle" className="ref-label">{mark.label}</text></g>}
          {lines.map((l) => <path key={l.id} d={linePath(l.pts)} fill="none" stroke={l.color} strokeWidth={l.quiet ? 1.2 : l.thin ? 1.5 : 2.5} opacity={l.quiet ? 0.45 : 1} strokeDasharray={l.dash ? "6 4" : undefined} strokeLinejoin="round" strokeLinecap="round" />)}
          </g>
          {refs.filter((r) => r.y >= dom.lo && r.y <= dom.hi).map((r) => {
            const text = `${r.label} ${fy(r.y)}`, side = refSide(r.y, text.length);
            return <g key={r.label}><line x1={L} x2={W - R} y1={Y(r.y)} y2={Y(r.y)} className="ref" /><text x={side === "end" ? W - R - 4 : L + 4} y={Y(r.y) - 6} textAnchor={side} className="ref-label">{text}</text></g>;
          })}
          {endLabels.map((e) => <text key={e.id} x={e.x + 9} y={e.at + 4.5} className="ref-label">{e.text}</text>)}
          {drag && <rect x={X(Math.min(...drag))} width={Math.abs(X(drag[1]) - X(drag[0]))} y={T} height={H - T - B} className="zoom-box" />}
          {lines.filter((l) => dotLast.includes(l.id)).map((l) => {
            const p = [...l.pts].reverse().find((q) => q[1] !== null);
            return p && <circle key={l.id} data-last="" cx={X(p[0])} cy={Y(p[1]!)} r={5} fill={l.color} className="ring" />;
          })}
          {hx !== null && (
            <g>
              <line x1={X(hx)} x2={X(hx)} y1={T} y2={H - B} className="cross" />
              {lines.map((l, i) => { const y = maps.lines[i].get(hx); return y != null && !l.quiet && <circle key={l.id} cx={X(hx)} cy={Y(y)} r={4.5} fill={l.color} className="ring" />; })}
            </g>
          )}
        </svg>
        {hx !== null && (
          <div className="tip" role="status" style={X(hx) > W / 2 ? { right: `${((W - X(hx) + 12) / W) * 100}%` } : { left: `${((X(hx) + 12) / W) * 100}%` }}>
            <b>{fx(hx)}</b>
            {lines.map((l, i) => {
              const y = maps.lines[i].get(hx);
              return y !== undefined && !l.quiet && <span key={l.id}><i className={`key key-${l.dash ? "dash" : "line"}`} style={{ "--c": l.color } as React.CSSProperties} /><em>{y === null ? t.noReading : fy(y)}</em> {l.label}</span>;
            })}
            {bands.map((b, i) => { const p = maps.bands[i].get(hx); return p && Number.isFinite(p[1]) && <span key={b.id}><i className="key key-band" style={{ "--c": b.color } as React.CSSProperties} /><em>{fy(p[1])} – {fy(p[2])}</em> {b.label}</span>; })}
          </div>
        )}
      </div>
      {!noTable && <button type="button" className="link small" aria-expanded={table} aria-controls={tableId} onClick={() => setTable(!table)}>{table ? t.hide : t.tableView}</button>}
      {!noTable && <div id={tableId} hidden={!table} className="table-scroll table-tall">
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
      </div>}
    </figure>
  );
}
