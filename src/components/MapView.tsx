"use client";
import "leaflet/dist/leaflet.css";
import type { Map as LMap, Marker } from "leaflet";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { dicts, type Lang } from "@/i18n";
import { fill, formatter } from "@/i18n/format";
import type { State } from "@/lib/analysis";
import type { River } from "@/lib/stations";

export type MapStation = {
  slug: string; name: string; river: River; lat: number; lng: number;
  now: null | { cm: number; day: number; d7: number | null; frac: number; state: State; vsMean: number };
};

const RIVER_COLOR: Record<string, string> = { Negro: "#5A2A18", Solimoes: "#C08A3E", Amazonas: "#9C7A45" };

/** Posição dos rótulos onde as estações ficam juntas. */
const LABEL: Record<string, ["left" | "top" | "bottom", [number, number]]> = {
  manaus: ["top", [0, -40]], manacapuru: ["left", [-6, -22]], careiro: ["bottom", [6, 2]],
};

export function MapView({ lang, stations, tall }: { lang: Lang; stations: MapStation[]; tall?: boolean }) {
  const t = dicts[lang];
  const f = useMemo(() => formatter(lang), [lang]);
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const [sel, setSel] = useState(stations[0].slug);
  const cur = stations.find((s) => s.slug === sel)!;

  useEffect(() => {
    let dead = false;
    (async () => {
      const L = (await import("leaflet")).default;
      const geo = await fetch("/amazonia.geojson").then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (dead || !el.current || map.current) return;
      const m = L.map(el.current, { zoomControl: false, scrollWheelZoom: false, minZoom: 4, maxZoom: 10, zoomSnap: 0.25, maxBounds: [[-14, -80], [7, -44]] });
      map.current = m;
      L.control.zoom({ position: "topright", zoomInTitle: t.map.zoomIn, zoomOutTitle: t.map.zoomOut }).addTo(m);
      m.attributionControl.setPrefix(false).addAttribution("Natural Earth");
      if (geo) L.geoJSON(geo, {
        interactive: false,
        style: (x) => {
          const p = x!.properties;
          if (p.k === "land") return { stroke: true, color: "#8FB09E", weight: 1, fillColor: p.br ? "#BFD8C6" : "#D5E3D8", fillOpacity: 1 };
          if (p.k === "state") return { color: "#8FB09E", weight: 1, dashArray: "3 4" };
          if (p.k === "lake") return { stroke: false, fillColor: "#7FA7A0", fillOpacity: 1 };
          const c = RIVER_COLOR[p.n];
          return c ? { color: c, weight: 5, lineCap: "round" } : { color: "#7FA7A0", weight: p.s <= 5 ? 2 : 1 };
        },
      }).addTo(m);
      for (const s of stations) {
        const h = s.now ? Math.round(s.now.frac * 100) : 0;
        const icon = L.divIcon({
          className: "pin-wrap", iconSize: [44, 48], iconAnchor: [22, 44],
          html: `<span class="pin pin-${s.now?.state ?? "none"}"><i class="w-${s.river}" style="height:${h}%"></i></span>`,
        });
        const mk = L.marker([s.lat, s.lng], { icon, title: s.name, alt: s.name, keyboard: true }).addTo(m).on("click", () => setSel(s.slug));
        const [direction, offset] = LABEL[s.slug] ?? ["right", [6, -22]];
        mk.bindTooltip(s.name, { permanent: true, direction, offset, className: "pin-label" });
        markers.current.set(s.slug, mk);
      }
      m.fitBounds(L.latLngBounds(stations.map((s) => [s.lat, s.lng])), { paddingTopLeft: [28, 50], paddingBottomRight: [70, 28] });
    })();
    return () => { dead = true; map.current?.remove(); map.current = null; markers.current.clear(); };
  }, [stations, t]);

  useEffect(() => { for (const [k, m] of markers.current) m.getElement()?.classList.toggle("on", k === sel); }, [sel]);

  const choose = (s: MapStation) => {
    setSel(s.slug);
    map.current?.panTo([s.lat, s.lng], { animate: !matchMedia("(prefers-reduced-motion: reduce)").matches });
  };

  return (
    <div className={`map ${tall ? "map-tall" : ""}`}>
      <div ref={el} className="map-canvas" />
      <aside className="map-panel" aria-live="polite">
        <h3>{cur.name}</h3>
        <p className="sub">{t.river[cur.river]}</p>
        {cur.now ? (
          <>
            <p className="map-level">{f.m(cur.now.cm)}</p>
            <p><StateTag t={t} state={cur.now.state} /></p>
            {cur.now.d7 !== null && <p>{Math.abs(cur.now.d7) < 2 ? t.home.steady : fill(cur.now.d7 > 0 ? t.home.rose : t.home.fell, { v: f.diff(cur.now.d7) })}</p>}
            <p className="sub">{fill(t.updated, { date: f.long(cur.now.day) })}</p>
            <Link className="btn" href={`/${lang}/historico/${cur.slug}`}>{t.map.details}</Link>
          </>
        ) : <p>{t.map.nodata}</p>}
        <div className="map-list">
          {stations.map((s) => <button key={s.slug} type="button" aria-pressed={s.slug === sel} onClick={() => choose(s)}>{s.name}</button>)}
        </div>
      </aside>
      <ul className="legend map-legend" aria-label={t.map.legend}>
        {(["low", "normal", "high"] as const).map((k) => <li key={k}><i className={`state-dot s-${k}`} />{t.state[k]}</li>)}
      </ul>
    </div>
  );
}

function StateTag({ t, state }: { t: (typeof dicts)["pt"]; state: State }) {
  return <span className="state"><i className={`state-dot s-${state}`} />{t.state[state]}</span>;
}
