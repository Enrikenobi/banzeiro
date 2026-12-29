"use client";
import "leaflet/dist/leaflet.css";
import type { Map as LMap, Marker } from "leaflet";
import Link from "next/link";
import { preload } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { dicts, type Lang } from "@/i18n";
import { fill, formatter } from "@/i18n/format";
import type { State } from "@/lib/analysis";
import { RIVERS, type River } from "@/lib/stations";
import { LATE } from "@/lib/late";
import { RIVER } from "./ticks";

export type MapStation = {
  slug: string; name: string; river: River; lat: number; lng: number;
  now: null | { cm: number; day: number; d7: number | null; state: State };
  /** Extremos já medidos, em cm. */
  lo: number; hi: number;
  /** Cota de cada um dos últimos 365 dias e a faixa normal da data. */
  track: (number | null)[]; p10: number[]; p90: number[];
};

const DAYS = 365;
const ORDER = ["sao-gabriel", "tapuruquara", "barcelos", "manaus", "tabatinga", "fonte-boa", "tefe", "coari", "manacapuru", "careiro", "itacoatiara", "parintins", "obidos"];

/** Primeiro as calhas principais; as outras vêm na ordem de stations.ts. */
const place = (slug: string) => { const i = ORDER.indexOf(slug); return i < 0 ? ORDER.length : i; };

/** Posição dos rótulos onde as estações ficam juntas. */
const LABEL: Record<string, ["left" | "top" | "bottom" | "right", [number, number]]> = {
  manaus: ["top", [0, -42]], manacapuru: ["left", [-8, -20]], careiro: ["bottom", [14, 4]], barcelos: ["top", [10, -42]],
  tapuruquara: ["bottom", [0, 4]], "sao-gabriel": ["top", [0, -42]], coari: ["bottom", [0, 4]], tefe: ["top", [0, -42]], tabatinga: ["bottom", [14, 4]],
  parintins: ["bottom", [0, 4]], obidos: ["top", [0, -42]], itacoatiara: ["bottom", [16, 4]], "fonte-boa": ["left", [-10, -22]],
};
const NAMES: [string, number, number, number, string][] = [
  ["Rio Negro", -1.95, -62.35, 36, "n"], ["Rio Solimões", -3.05, -64.2, 24, "b"], ["Rio Amazonas", -2.05, -55.2, -12, "b"],
  ["Rio Madeira", -5.75, -61.0, -48, "b"], ["Rio Purus", -5.45, -63.3, -62, "b"], ["Rio Japurá", -1.65, -67.8, 14, "b"],
  ["Rio Juruá", -4.6, -66.9, -58, "b"], ["Rio Javari", -4.78, -71.75, -20, "b"], ["Rio Uaupés", 1.0, -70.3, 20, "n"], ["Rio Sucunduri", -7.95, -58.7, 78, "n"], ["Rio Jutaí", -4.95, -68.75, -48, "n"], ["Rio Içá", -2.55, -69.0, -12, "b"], ["Rio Içana", 1.55, -68.75, 24, "n"],
  ["Rio Tarauacá", -8.1, -70.75, -55, "b"], ["Rio Uatumã", -1.85, -57.95, 22, "n"], ["Rio Branco", 0.6, -61.5, -78, "b"], ["Rio Tapajós", -3.9, -55.75, -55, "c"],
];
const FULL: [[number, number], [number, number]] = [[-8.9, -73.1], [1.5, -55.4]];
const MEETING: [[number, number], [number, number]] = [[-3.4, -60.7], [-2.85, -59.6]];

const stateAt = (s: MapStation, i: number): State => {
  const x = reading(s, i);
  if (x === null || !s.now || s.now.state === "none" || !Number.isFinite(s.p10[i])) return "none";
  return x < s.p10[i] ? "low" : x > s.p90[i] ? "high" : "normal";
};
/** Última leitura até esse dia, com no máximo uma semana: algumas estações só têm boletim semanal. */
const reading = (s: MapStation, i: number) => { for (let k = i; k >= 0 && k > i - 8; k--) if (s.track[k] !== null) return s.track[k]; return null; };
const frac = (s: MapStation, i: number) => { const x = reading(s, i); return x === null ? null : (x - s.lo) / Math.max(1, s.hi - s.lo); };

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function MapView({ lang, stations, end, todayDay = end }: { lang: Lang; stations: MapStation[]; end: number; todayDay?: number }) {
  // As imagens vêm junto com o HTML. Aqui, e não na página, para os links das outras telas não baixarem isso.
  preload("/mapa/previa.webp", { as: "image", fetchPriority: "high" });
  preload("/mapa/geral.webp", { as: "image" });
  const t = dicts[lang];
  const f = useMemo(() => formatter(lang), [lang]);
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const [ready, setReady] = useState(false);
  const [sel, setSel] = useState("manaus");
  // null: mostra a última leitura de cada estação. Número: um dia da linha do tempo.
  const [i, setI] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const list = useMemo(() => [...stations].sort((a, b) => place(a.slug) - place(b.slug)), [stations]);
  const cur = stations.find((s) => s.slug === sel) ?? stations[0];

  useEffect(() => {
    let dead = false;
    (async () => {
      const lines = fetch("/amazonia.geojson").then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const { default: L } = await import("leaflet");
      if (dead || !el.current || map.current) return;
      // Tela em pé mostra mais ao norte e ao sul: só ela baixa essas duas faixas.
      const tallBox = el.current.clientHeight > 380;
      const m = L.map(el.current, { zoomControl: false, scrollWheelZoom: false, minZoom: 5, maxZoom: 12, zoomSnap: 0.25, maxBounds: tallBox ? [[-19.2, -75], [11, -50.7]] : [[-10.8, -75], [5.5, -50.7]], maxBoundsViscosity: 1 });
      map.current = m;
      L.control.zoom({ position: "topright", zoomInTitle: t.map.zoomIn, zoomOutTitle: t.map.zoomOut }).addTo(m);
      L.control.scale({ imperial: false, position: "bottomleft" }).addTo(m);
      m.attributionControl.setPrefix(false).addAttribution("EC JRC/Google, Terrain Tiles, Natural Earth");
      // Prévia leve, que aparece antes das imagens grandes.
      L.imageOverlay("/mapa/previa.webp", [[-19.31114335506464, -75.9375], [11.178401873711781, -50.625]], { pane: "tilePane", zIndex: 0 }).addTo(m);
      // De longe, uma imagem só; de perto, blocos de satélite; em volta de Manaus, o detalhe máximo.
      L.imageOverlay("/mapa/geral.webp", [[-11.178401873711781, -75.9375], [5.615985819155334, -50.625]], { pane: "tilePane", zIndex: 1 }).addTo(m);
      if (tallBox) {
        L.imageOverlay("/mapa/norte.webp", [[5.615985819155334, -75.9375], [11.178401873711781, -50.625]], { pane: "tilePane", zIndex: 1 }).addTo(m);
        L.imageOverlay("/mapa/sul.webp", [[-19.31114335506464, -75.9375], [-11.178401873711781, -50.625]], { pane: "tilePane", zIndex: 1 }).addTo(m);
      }
      const near = { bounds: [[-5.9, -71], [1.3, -54.1]] as [[number, number], [number, number]], minZoom: 7, maxZoom: 12, minNativeZoom: 8, maxNativeZoom: 9, zIndex: 2 };
      L.tileLayer("/mapa/{z}/{x}/{y}.webp", near).addTo(m);
      // Faixa sul, com o Madeira, o Purus e o Juruá (scripts/mapa/sul.py).
      L.tileLayer("/mapa/{z}/{x}/{y}.webp", { ...near, bounds: [[-9.7, -73.8], [-6.4, -57]] }).addTo(m);
      // Faixa oeste, com o Javari.
      L.tileLayer("/mapa/{z}/{x}/{y}.webp", { ...near, bounds: [[-6.3, -73.8], [-2.85, -71.1]] }).addTo(m);
      L.tileLayer("/mapa/{z}/{x}/{y}.webp", { bounds: [[-3.864, -61.523], [-2.4602, -59.063]], minZoom: 10, maxZoom: 12, maxNativeZoom: 11, zIndex: 3 }).addTo(m);
      lines.then((geo) => geo && map.current === m && L.geoJSON(geo, {
        interactive: false,
        style: (x) => (x!.properties.k === "land" ? { color: "#2C5B48", weight: 1.4, opacity: 0.55, fill: false } : { color: "#2C5B48", weight: 1, opacity: 0.4, dashArray: "2 5" }),
      }).addTo(m));
      for (const [name, lat, lng, deg, k] of NAMES)
        L.marker([lat, lng], { interactive: false, keyboard: false, icon: L.divIcon({ className: `river-name rn-${k}`, iconSize: [0, 0], html: `<span style="transform:translate(-50%,-50%) rotate(${deg}deg)">${name}</span>` }) }).addTo(m);
      for (const s of stations) {
        const icon = L.divIcon({ className: "pin-wrap", iconSize: [44, 48], iconAnchor: [22, 44], html: `<svg class="pin-stem" width="1" height="1"><line x1="0" y1="0" x2="0" y2="0" /><circle r="4" /></svg><span class="pin"><i style="background:${RIVER[s.river]}"></i></span>` });
        const mk = L.marker([s.lat, s.lng], { icon, title: s.name, alt: s.name, keyboard: true }).addTo(m).on("click", (e) => {
          // Com marcadores encostados, vale o que está mais perto do dedo, e não o que está por cima.
          const { clientX: x, clientY: y } = e.originalEvent ?? {};
          const away = (k: string) => { const r = markers.current.get(k)!.getElement()!.querySelector(".pin")!.getBoundingClientRect(); return Math.hypot(r.x + r.width / 2 - x, r.y + r.height / 2 - y); };
          setSel(x ? stations.reduce((a, b) => (away(b.slug) < away(a.slug) ? b : a), s).slug : s.slug);
          // No celular, a ficha cobre o pé do mapa: um marcador que ficaria embaixo dela sobe.
          const over = m.latLngToContainerPoint([s.lat, s.lng]).y - (m.getSize().y - 118);
          if (over > 0 && matchMedia("(max-width: 860px)").matches) m.panBy([0, over], { animate: !still() });
        });
        const [direction, offset] = LABEL[s.slug] ?? ["right", [6, -22]];
        mk.bindTooltip("", { permanent: true, direction, offset, className: "pin-label" });
        markers.current.set(s.slug, mk);
      }
      // De longe, Manacapuru e Careiro caem em cima de Manaus: descem para o lado, com um fio até o lugar certo.
      const spread = () => {
        const at = (slug: string) => m.latLngToContainerPoint(markers.current.get(slug)!.getLatLng());
        const hub = at("manaus");
        for (const [slug, dx, dy] of [["manacapuru", -23, 50], ["careiro", m.getZoom() < 5.75 ? 23 : 38, m.getZoom() < 5.75 ? 50 : 16]] as const) {
          const mk = markers.current.get(slug)!, p = at(slug), node = mk.getElement()!;
          const [x, y] = Math.abs(p.x - hub.x) < 46 ? [hub.x + dx - p.x, hub.y + dy - p.y] : [0, 0];
          node.style.marginLeft = `${x - 22}px`; node.style.marginTop = `${y - 44}px`;
          node.classList.toggle("moved", x !== 0);
          const line = node.querySelector("line")!, dot = node.querySelector("circle")!;
          line.setAttribute("x1", "22"); line.setAttribute("y1", "8"); line.setAttribute("x2", `${22 - x}`); line.setAttribute("y2", `${44 - y}`);
          dot.setAttribute("cx", `${22 - x}`); dot.setAttribute("cy", `${44 - y}`);
          const tip = mk.getTooltip()!, [, [ox, oy]] = LABEL[slug];
          tip.options.offset = L.point(ox + x, oy + y); tip.update();
        }
      };
      const zoomed = () => { el.current?.classList.toggle("far", m.getZoom() < 6.25); el.current?.classList.toggle("farther", m.getZoom() < 5.75); if (!markers.current.get("manaus")?.getElement()) return; spread(); markers.current.forEach((mk) => mk.getTooltip()!.update()); };
      // No computador, a roda do mouse só aproxima depois de um clique no mapa, para não prender a rolagem da página.
      m.on("click", () => m.scrollWheelZoom.enable());
      m.on("mouseout", () => m.scrollWheelZoom.disable());
      m.on("zoomend", zoomed);
      m.fitBounds(FULL, { padding: [12, 12] });
      zoomed();
      setReady(true);
    })();
    const all = markers.current;
    return () => { dead = true; map.current?.remove(); map.current = null; all.clear(); setReady(false); };
  }, [stations, t]);

  // Leitura com mais de 10 dias: o marcador fica apagado. A partir de 3, a lista e a ficha avisam a idade.
  const age = (s: MapStation) => (i === null && s.now ? todayDay - s.now.day : 0);
  const old = (s: MapStation) => i === null && !!s.now && end - s.now.day > 10;
  const view = (s: MapStation) => {
    if (old(s)) return { cm: s.now!.cm, state: "none" as State, h: (s.now!.cm - s.lo) / Math.max(1, s.hi - s.lo) };
    if (i === null) return { cm: s.now?.cm ?? null, state: s.now?.state ?? ("none" as State), h: s.now ? (s.now.cm - s.lo) / Math.max(1, s.hi - s.lo) : null };
    return { cm: reading(s, i), state: stateAt(s, i), h: frac(s, i) };
  };

  useEffect(() => {
    if (!ready) return;
    for (const s of stations) {
      const mk = markers.current.get(s.slug), node = mk?.getElement(), pin = node?.querySelector<HTMLElement>(".pin");
      if (!mk || !node || !pin) continue;
      const isOld = i === null && !!s.now && end - s.now.day > 10;
      const v = isOld
        ? { cm: s.now!.cm, state: "none" as State, h: (s.now!.cm - s.lo) / Math.max(1, s.hi - s.lo) }
        : i === null
          ? { cm: s.now?.cm ?? null, state: s.now?.state ?? ("none" as State), h: s.now ? (s.now.cm - s.lo) / Math.max(1, s.hi - s.lo) : null }
          : { cm: reading(s, i), state: stateAt(s, i), h: frac(s, i) };
      node.classList.toggle("on", s.slug === sel);
      pin.className = `pin pin-${v.state}${v.cm === null || isOld ? " pin-empty" : ""}`;
      pin.querySelector("i")!.style.transform = `scaleY(${Math.min(1, Math.max(0, v.h ?? 0)).toFixed(3)})`;
      const tip = mk.getTooltip()!;
      const html = `${s.name}<b>${v.cm === null ? "" : f.m(v.cm)}</b>`;
      if (tip.getContent() !== html) mk.setTooltipContent(html);
      tip.getElement()?.classList.toggle("on", s.slug === sel);
      // Escondido, o nome não tem tamanho: ao aparecer, precisa ser medido e centrado de novo.
      if (s.slug === sel) tip.update();
    }
  }, [ready, stations, sel, i, f, end]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setI((x) => Math.min((x ?? 0) + 2, DAYS - 1)), 60);
    return () => clearInterval(id);
  }, [playing]);
  useEffect(() => { if (playing && i === DAYS - 1) { setPlaying(false); setI(null); } }, [playing, i]);

  const choose = (s: MapStation) => {
    setSel(s.slug);
    const m = map.current;
    if (m && !m.getBounds().pad(-0.08).contains([s.lat, s.lng])) m.panTo([s.lat, s.lng], { animate: !still() });
  };
  const fly = (b: typeof FULL) => map.current?.[still() ? "fitBounds" : "flyToBounds"](b, still() ? undefined : { duration: 1.4, padding: [12, 12] });
  /** Enquadra as estações do rio escolhido e abre a primeira com leitura recente. */
  const toRiver = (r: River) => {
    const own = stations.filter((s) => s.river === r), lat = own.map((s) => s.lat), lng = own.map((s) => s.lng);
    setSel((own.find((s) => s.now && !old(s)) ?? own[0]).slug);
    fly([[Math.min(...lat) - 0.5, Math.min(...lng) - 0.5], [Math.max(...lat) + 0.8, Math.max(...lng) + 0.5]]);
  };
  const day = end - DAYS + 1 + (i ?? DAYS - 1);
  const cv = view(cur);

  return (
    <div className="map" data-ready={ready}>
      <div className="map-main">
        <div className="map-frame">
          <div ref={el} className="map-canvas" />
          <div className="map-jump">
            <button type="button" onClick={() => fly(FULL)}>{t.map.basin}</button>
            <button type="button" onClick={() => { setSel("manaus"); fly(MEETING); }}>{t.map.meeting}</button>
            <select aria-label={t.map.pick} value="" onChange={(e) => toRiver(e.target.value as River)}>
              <option value="" disabled>{t.map.pick}</option>
              {RIVERS.map((r) => <option key={r} value={r}>{t.river[r]}</option>)}
            </select>
          </div>
          {/* No celular, a estação tocada aparece aqui mesmo, sem rolar até a ficha. */}
          <Link className="map-peek" href={`/${lang}/historico/${cur.slug}`} prefetch={false}>
            <span className="peek-name"><b>{cur.name}</b><small>{t.river[cur.river]}</small></span>
            <span className="peek-now"><b>{cv.cm === null ? t.map.nodata : f.m(cv.cm)}</b>
              {cv.cm !== null && <small>{age(cur) >= LATE ? <span className="late">{fill(t.daysAgo, { n: f.n(age(cur)) })}</span> : <><i className={`state-dot s-${cv.state}`} />{t.state[cv.state]}</>}</small>}
            </span>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span className="vh">{t.map.details}</span>
          </Link>
        </div>
        <div className="timeline">
          <button type="button" className="btn play" onClick={() => { if (!playing && (i === null || i >= DAYS - 1)) setI(0); setPlaying(!playing); }}>
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden><path d={playing ? "M4 3h4v14H4zM12 3h4v14h-4z" : "M5 2.5v15l12-7.5z"} fill="currentColor" /></svg>
            {playing ? t.map.pause : t.map.play}
          </button>
          <input type="range" min={0} max={DAYS - 1} value={i ?? DAYS - 1} aria-label={t.map.dayShown} aria-valuetext={f.long(day)}
            style={{ "--p": `${((i ?? DAYS - 1) / (DAYS - 1)) * 100}%` } as React.CSSProperties}
            onChange={(e) => { setPlaying(false); const v = Number(e.target.value); setI(v === DAYS - 1 ? null : v); }} />
          <output>{f.short(day)}</output>
        </div>
        <div className="map-legend">
          <ul className="legend" aria-label={t.map.legend}>
            {(["low", "normal", "high"] as const).map((k) => <li key={k}><i className={`state-dot s-${k}`} />{t.state[k]}</li>)}
          </ul>
          <ul className="legend" aria-label={t.map.waters}>
            <li className="legend-t">{t.map.waters}</li>
            {(["black", "white", "clear"] as const).map((k) => <li key={k}><i className={`swatch sw-${k}`} />{t.map[k]}</li>)}
          </ul>
        </div>
      </div>
      <aside className="map-panel">
        <div className="map-card" style={{ "--w": RIVER[cur.river] } as React.CSSProperties}>
          <h3>{cur.name}</h3>
          <p className="sub">{t.river[cur.river]}</p>
          {cur.now ? (
            <>
              <p className="map-level">{cv.cm === null ? t.chart.noReading : f.m(cv.cm)}</p>
              {old(cur) ? <p>{fill(t.stale, { date: f.long(cur.now.day) })}</p> : <p><span className="state"><i className={`state-dot s-${cv.state}`} />{cur.now.state !== "none" && cv.state === "none" ? t.chart.noReading : t.state[cv.state]}</span></p>}
              {i === null && !old(cur) && cur.now.d7 !== null && <p>{Math.abs(cur.now.d7) < 2 ? t.home.steady : fill(cur.now.d7 > 0 ? t.home.rose : t.home.fell, { v: f.diff(cur.now.d7) })}</p>}
              <Spark s={cur} i={i} label={t.map.timeline} />
              {!old(cur) && <p className="sub">{age(cur) >= LATE ? <span className="late">{fill(t.updated, { date: f.long(cur.now.day) })}, {fill(t.daysAgo, { n: f.n(age(cur)) })}</span> : i === null ? fill(t.updated, { date: f.long(cur.now.day) }) : f.long(day)}</p>}
              <Link className="btn" href={`/${lang}/historico/${cur.slug}`}>{t.map.details}</Link>
            </>
          ) : <p>{t.map.nodata}</p>}
        </div>
        <ul className="map-list">
          {list.map((s) => { const v = view(s); return (
            <li key={s.slug}><button type="button" aria-pressed={s.slug === sel} onClick={() => choose(s)}>
              <i className={`state-dot s-${v.state}`} /><span>{s.name}{age(s) >= LATE && <small className="late">{age(s) > 7 ? f.short(s.now!.day) : fill(t.daysAgo, { n: f.n(age(s)) })}</small>}</span><b>{v.cm === null ? "–" : f.m(v.cm)}</b>
            </button></li>); })}
        </ul>
      </aside>
    </div>
  );
}

/** Os últimos 12 meses da estação sobre a faixa normal. */
function Spark({ s, i, label }: { s: MapStation; i: number | null; label: string }) {
  const W = 260, H = 74;
  const seen = [...s.track.filter((x): x is number => x !== null), ...s.p10.filter(Number.isFinite), ...s.p90.filter(Number.isFinite)];
  const lo = Math.min(...seen), hi = Math.max(...seen);
  const X = (k: number) => (k / (DAYS - 1)) * (W - 8) + 4, Y = (y: number) => 5 + (1 - (y - lo) / Math.max(1, hi - lo)) * (H - 10);
  let d = "", prev = -99;
  s.track.forEach((y, k) => { if (y === null) return; d += `${k - prev <= 16 ? "L" : "M"}${X(k).toFixed(1)} ${Y(y).toFixed(1)}`; prev = k; });
  const ok = s.p10.every(Number.isFinite);
  const band = ok ? `M${s.p90.map((y, k) => `${X(k).toFixed(1)} ${Y(y).toFixed(1)}`).join("L")}L${s.p10.map((y, k) => `${X(k).toFixed(1)} ${Y(y).toFixed(1)}`).reverse().join("L")}Z` : "";
  let k = i ?? DAYS - 1;
  if (i === null) while (k > 0 && s.track[k] === null) k--;
  const y = s.track[k];
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <path d={band} className="spark-band" /><path d={d} className="spark-line" style={{ stroke: RIVER[s.river] }} />
      {y !== null && <circle cx={X(k)} cy={Y(y)} r="4.5" className="spark-dot" />}
    </svg>
  );
}
