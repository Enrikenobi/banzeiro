"use client";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Dict } from "@/i18n";
import { useDraw } from "./Motion";

export type Line = { id: string; label: string; color: string; pts: [number, number | null][]; dash?: boolean; thin?: boolean;
  /** Preenche a área abaixo da linha. */ area?: boolean;
  /** Escreve o nome no fim da linha. */ end?: string;
  /** Escreve o nome junto da linha, onde houver mais espaço. */ name?: string;
  /** Um ponto por valor, sem ligar. */ dots?: boolean;
  /** Linha mais grossa, para a principal entre várias. */ bold?: boolean;
  /** Linha de apoio: fora da legenda e do balão. */ quiet?: boolean };
export type Band = { id: string; label: string; color: string; pts: [number, number, number][]; strong?: boolean;
  /** Escreve o nome dentro da faixa. */ name?: string };
export type Ref = { y: number; label: string; /** Recorde: linha fina, sem a área de inundação. */ record?: boolean };
/** Ponto marcado com texto: um recorde, por exemplo. */
export type Note = { x: number; y: number; text: string; below?: boolean };

type Props = {
  title: string; t: Dict["chart"];
  lines: Line[]; bands?: Band[]; refs?: Ref[];
  xTicks: { x: number; label: string }[];
  fx: (x: number) => string; fy: (y: number) => string; fyTick: (y: number) => string;
  height?: number; unit?: string; zero?: boolean; dotLast?: string[];
  /** Recebe o trecho arrastado com o mouse. */ onZoom?: (a: number, b: number) => void;
  /** Dia de hoje, separa medição de previsão. */ mark?: { x: number; label: string };
  noTable?: boolean;
  notes?: Note[];
  /** Vazio máximo que a linha atravessa, na unidade do eixo. */ gap?: number;
};

const niceStep = (raw: number) => {
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].find((k) => k * p >= raw)! * p;
};
/** Largura aproximada de um rótulo SVG, contando caracteres CJK mais largos. */
const wide = (text: string) => [...text].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2e80 ? 13 : 7.2), 0);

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

export function Chart({ title, t, lines, bands = [], refs = [], xTicks, fx, fy, fyTick, height = 340, unit, zero, dotLast = [], onZoom, mark, noTable, notes = [], gap: maxGap }: Props) {
  const [box, W] = useWidth<HTMLDivElement>();
  const phase = useDraw(box);
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const tableId = useId();
  const [drag, setDrag] = useState<[number, number] | null>(null);
  const H = W < 520 ? Math.round(height * 0.85) : height;
  const ends = lines.filter((l) => l.end);
  const L = 40, R = ends.length ? Math.ceil(16 + Math.max(...ends.map((l) => wide(l.end!)))) : 14, T = 28, B = 28;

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
    const pad = (hi - lo) * 0.07;
    lo -= pad; hi += pad;
    const ticks: number[] = [];
    for (let y = Math.ceil(lo / step) * step; y <= hi + 1e-6; y += step) ticks.push(y || 0); // -0 vira 0
    return { lo, hi, ticks };
  }, [lines, bands, refs, zero]);

  const geom = useMemo(() => {
    if (!dom || xs.length < 2) return null;
    const x0 = xs[0], x1 = xs[xs.length - 1];
    const X = (x: number) => L + ((x - x0) / (x1 - x0)) * (W - L - R);
    const Y = (y: number) => T + (1 - (y - dom.lo) / (dom.hi - dom.lo)) * (H - T - B);
    // Liga medições a até 16 dias uma da outra (os boletins são semanais e às vezes falta um); vazios maiores ficam abertos.
    const gap = maxGap ?? Math.max(16, (1.5 * (x1 - x0)) / (xs.length - 1));
    const linePath = (pts: Line["pts"]) => {
      let d = "", last = -Infinity;
      for (const [x, y] of pts) {
        if (y === null) continue;
        d += `${x - last <= gap ? "L" : "M"}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`;
        last = x;
      }
      return d;
    };
    // Fecha cada trecho contínuo separadamente na base, evitando polígonos cruzados sobre lacunas.
    const areaPath = (pts: Line["pts"]) => {
      let d = "", seg = "", first = 0, last = -Infinity, count = 0;
      const flush = () => {
        if (count > 1) d += `${seg}L${X(last).toFixed(1)} ${H - B}L${X(first).toFixed(1)} ${H - B}Z`;
        seg = ""; count = 0;
      };
      for (const [x, y] of pts) {
        if (y === null) continue;
        if (count && x - last > gap) flush();
        if (!count) { first = x; seg = `M${X(x).toFixed(1)} ${Y(y).toFixed(1)}`; }
        else seg += `L${X(x).toFixed(1)} ${Y(y).toFixed(1)}`;
        last = x; count++;
      }
      flush();
      return d;
    };
    const bandPath = (pts: Band["pts"]) => {
      const p = pts.filter((q) => Number.isFinite(q[1]));
      if (!p.length) return "";
      return `M${p.map((q) => `${X(q[0]).toFixed(1)} ${Y(q[2]).toFixed(1)}`).join("L")}L${[...p].reverse().map((q) => `${X(q[0]).toFixed(1)} ${Y(q[1]).toFixed(1)}`).join("L")}Z`;
    };

    const ticksX = xTicks.filter((k) => k.x >= x0 && k.x <= x1);
    const maxT = Math.max(2, Math.floor((W - L - R) / (Math.max(0, ...ticksX.map((k) => k.label.length)) > 8 ? 88 : 62)));
    const every = Math.ceil(ticksX.length / maxT);
    // Quem tem o nome escrito no gráfico fica fora da legenda.
    const legend = [...lines.filter((l) => !l.quiet && l.end === undefined && l.name === undefined).map((l) => ({ ...l, kind: l.dash ? "dash" : "line" })), ...bands.filter((b) => b.name === undefined).map((b) => ({ ...b, kind: "band" }))];
    // Rótulos no fim das linhas, afastados para não se sobrepor.
    const endLabels = ends.flatMap((l) => { const p = [...l.pts].reverse().find((q) => q[1] !== null); return p ? [{ id: l.id, text: l.end!, x: X(p[0]), y: Y(p[1]!), at: 0 }] : []; }).sort((a, b) => a.y - b.y);
    endLabels.forEach((e, i) => { e.at = i ? Math.max(e.y, endLabels[i - 1].at + 15) : e.y; if (e.at > e.y) e.x = Math.max(e.x, endLabels[i - 1].x); });
    // Textos dentro do gráfico: cada um procura o lugar mais livre de linhas e de outros textos.
    type Box = [x: number, y: number, w: number];
    const taken: Box[] = endLabels.map((e) => [e.x + 9 + wide(e.text) / 2, e.at, wide(e.text)]);
    if (mark) taken.push([X(mark.x), T - 15, wide(mark.label)]);
    const room = ([x, y, w]: Box, skip?: string) => {
      let best = 60;
      if (mark && Math.abs(X(mark.x) - x) < w / 2 + 5) best = -5;
      for (const r of refs) best = Math.min(best, Math.abs(Y(r.y) - y) - 9);
      for (const [a, b, c] of taken) if (Math.abs(a - x) < (w + c) / 2 + 6) best = Math.min(best, Math.abs(b - y) - 18);
      for (const l of lines) if (l.id !== skip) for (const [a, v] of l.pts) if (v !== null && Math.abs(X(a) - x) < w / 2 + 4) best = Math.min(best, Math.abs(Y(v) - y) - 7);
      return best;
    };
    // Quanto um texto invade os que já têm lugar. Zero: não encosta em nenhum.
    const clash = ([x, y, w]: Box) => taken.reduce((sum, [a, b, c]) => sum + Math.max(0, (w + c) / 2 + 6 - Math.abs(a - x)) * Math.max(0, 16 - Math.abs(b - y)), 0);
    const clear = ([x, y, w]: Box) => { let best = 40; for (const l of lines) for (const [a, v] of l.pts) if (v !== null && Math.abs(X(a) - x) < w / 2 + 6) best = Math.min(best, Math.abs(Y(v) - y)); return best; };
    const inside = (y: number) => y > T - 4 && y < H - B - 2;
    const crossed = (y: number) => refs.some((r) => Math.abs(Y(r.y) - y) < 9);
    const free = <P extends { box: Box }>(options: P[]) => options.map((o, i) => ({ o, s: clash(o.box) * 100 + (crossed(o.box[1]) ? 60 : 0) - clear(o.box) + i * 6 })).sort((a, b) => a.s - b.s)[0].o;
    // O ponto marcado escolhe antes, porque não pode sair de perto do seu lugar.
    const noteLabels = notes.filter((n) => n.x >= x0 && n.x <= x1).map((n) => {
      const w = wide(n.text), tx = Math.min(W - 2 - w / 2, Math.max(L + w / 2, X(n.x))), ys = [Y(n.y) - 9, Y(n.y) + 18];
      if (n.below) ys.reverse();
      const pick = free((ys.some(inside) ? ys.filter(inside) : ys).map((ty) => ({ ty, box: [tx, ty - 4, w] as Box })));
      taken.push(pick.box);
      return { ...n, tx, ty: pick.ty };
    });
    for (const n of notes) taken.push([X(n.x), Y(n.y), 8]);
    // Nome da cota de referência: acima ou abaixo da linha, no lado mais livre.
    const refLabels = refs.filter((r) => r.y >= dom.lo && r.y <= dom.hi).map((r) => {
      const text = `${r.label}${r.record ? ":" : ""} ${fy(r.y)}`, w = wide(text), ys = [Y(r.y) - 6, Y(r.y) + 16];
      if (r.record && r.y < (dom.lo + dom.hi) / 2) ys.reverse();
      const pick = free((ys.some(inside) ? ys.filter(inside) : ys).flatMap((ty) => (["start", "end"] as const).map((side) => ({ ty, side, box: [side === "end" ? W - R - 4 - w / 2 : L + 4 + w / 2, ty - 4, w] as Box }))));
      taken.push(pick.box);
      return { ...r, text, side: pick.side, ty: pick.ty };
    });
    const spots = Array.from({ length: 33 }, (_, i) => L + ((i + 1) / 34) * (W - L - R));
    const names: { text: string; x: number; y: number }[] = [];
    const settle = (text: string, options: Box[], skip?: string) => {
      const best = options.filter(([x, , w]) => x - w / 2 > L && x + w / 2 < W - R).map((o) => ({ o, r: room(o, skip) })).sort((a, b) => b.r - a.r)[0];
      if (!best) return;
      taken.push(best.o);
      names.push({ text, x: best.o[0], y: best.o[1] + 4.5 });
    };
    for (const l of lines) if (l.name) {
      const p = l.pts.filter((q): q is [number, number] => q[1] !== null), w = wide(l.name);
      // Encosta o texto na linha: acima ou abaixo de tudo o que ela faz na largura dele.
      // Em gráficos de pontos, o texto precisa ficar mais perto dos seus do que dos pontos de outra série.
      const far = (o: Line, [x, y]: Box) => { const n = o.pts.filter((q) => q[1] !== null && Math.abs(X(q[0]) - x) < w / 2 + 20); return n.length ? Math.abs(n.reduce((s, q) => s + Y(q[1]!), 0) / n.length - y) : Infinity; };
      const own = (b: Box) => !l.dots || lines.every((o) => o === l || !o.name || far(o, b) > far(l, b) * 1.5);
      settle(l.name, spots.flatMap((x) => { const near = p.filter((q) => Math.abs(X(q[0]) - x) < w / 2).map((q) => Y(q[1])); return near.length ? [[x, Math.min(...near) - 12, w], [x, Math.max(...near) + 13, w]] as Box[] : []; }).filter(own), l.id);
    }
    for (const b of bands) if (b.name) {
      const w = wide(b.name);
      settle(b.name, spots.flatMap((x) => { const near = b.pts.filter((q) => Math.abs(X(q[0]) - x) < w / 2); if (!near.length) return []; const top = Math.max(...near.map((q) => Y(q[2]))), low = Math.min(...near.map((q) => Y(q[1]))); return low - top > 2 ? [[x, (top + low) / 2, w]] as Box[] : []; }));
    }
    const linePaths = lines.map((l) => (l.dots ? "" : linePath(l.pts)));
    const areaPaths = lines.filter((l) => l.area).map((l) => ({ id: l.id, color: l.color, d: areaPath(l.pts) })).filter((a) => a.d);
    const bandPaths = bands.map((b) => bandPath(b.pts));
    const tableXs = xs.length > 400 ? xs.filter((_, i) => i % Math.ceil(xs.length / 400) === 0) : xs;
    return { x0, x1, X, Y, ticksX, every, legend, endLabels, refLabels, noteLabels, names, linePaths, areaPaths, bandPaths, tableXs };
  }, [dom, xs, W, H, R, lines, bands, refs, notes, mark, xTicks, fy, maxGap, ends]);

  if (!dom || !geom) return <div ref={box} />;
  const { x0, x1, X, Y, ticksX, every, legend, endLabels, refLabels, noteLabels, names, linePaths, areaPaths, bandPaths, tableXs } = geom;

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

  return (
    <figure className="chart">
      {legend.length > 0 && lines.length + bands.length > 1 && (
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
          {bands.map((b, i) => <path key={b.id} d={bandPaths[i]} fill={b.color} opacity={b.strong ? 0.3 : 0.17} />)}
          {refs.filter((r) => !r.record && r.y > dom.lo && r.y < dom.hi).slice(0, 1).map((r) => <rect key="zone" x={L} width={W - L - R} y={T} height={Math.max(0, Y(r.y) - T)} className="flood-zone" />)}
          {areaPaths.map((a) => {
            const id = `${tableId}${a.id}`;
            return <g key={id}><defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={a.color} stopOpacity=".28" /><stop offset="1" stopColor={a.color} stopOpacity=".03" /></linearGradient></defs>
              <path d={a.d} fill={`url(#${id})`} /></g>;
          })}
          {mark && <g><line x1={X(mark.x)} x2={X(mark.x)} y1={T - 6} y2={H - B} className="mark-line" /><text x={X(mark.x)} y={T - 11} textAnchor="middle" className="ref-label">{mark.label}</text></g>}
          {lines.map((l, i) => l.dots ? <g key={l.id} fill={l.color} opacity={0.5}>{l.pts.map((p) => p[1] !== null && <circle key={p[0]} cx={X(p[0])} cy={Y(p[1])} r={W < 520 ? 2 : 3} />)}</g> : <path key={l.id} d={linePaths[i]} fill="none" stroke={l.color} strokeWidth={l.quiet ? 1.2 : l.thin ? 1.5 : l.bold ? 3.6 : 2.5} opacity={l.quiet ? 0.45 : 1} strokeDasharray={l.dash ? "6 4" : undefined} strokeLinejoin="round" strokeLinecap="round" />)}
          </g>
          {refLabels.map((r) => (
            <g key={r.label}><line x1={L} x2={W - R} y1={Y(r.y)} y2={Y(r.y)} className={r.record ? "ref ref-record" : "ref"} /><text x={r.side === "end" ? W - R - 4 : L + 4} y={r.ty} textAnchor={r.side} className="ref-label">{r.text}</text></g>
          ))}
          {noteLabels.map((n) => <g key={n.text}><circle cx={X(n.x)} cy={Y(n.y)} r={4} className="note-dot" /><text x={n.tx} y={n.ty} textAnchor="middle" className="ref-label">{n.text}</text></g>)}
          {names.map((n) => <text key={n.text} x={n.x} y={n.y} textAnchor="middle" className="ref-label name-label">{n.text}</text>)}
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
