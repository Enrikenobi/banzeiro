"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import geo from "@/data/municipios.json";
import { dicts, type Lang } from "@/i18n";
import { fill, formatter } from "@/i18n/format";
import type { State } from "@/lib/analysis";
import { type Act, actsFor, BULLETIN, endOf, FEDERAL_ACTS, STATE_ACTS, type Status } from "@/lib/emergency";
import { toDay } from "@/lib/series";

export type CityLevel = { station: string; name: string; cm: number; day: number; state: State };
type View = "state" | "federal";
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const has = (slug: string) => geo.cities.some((c) => c.slug === slug);

export function CitiesView({ lang, today, levels }: { lang: Lang; today: number; levels: Record<string, CityLevel> }) {
  const t = dicts[lang], c = t.cities;
  const f = useMemo(() => formatter(lang), [lang]);
  const [sel, setSel] = useState("manaus");
  const [view, setView] = useState<View>("state");
  const [q, setQ] = useState("");
  useEffect(() => { const x = new URLSearchParams(location.search).get("cidade"); if (x && has(x)) setSel(x); }, []);
  const choose = (slug: string) => { setSel(slug); history.replaceState(null, "", `?cidade=${slug}`); };

  const federal = useMemo(() => new Set(geo.cities.filter((x) => actsFor(FEDERAL_ACTS, x.slug, today).length).map((x) => x.slug)), [today]);
  const kind = (slug: string) => (view === "state" ? BULLETIN.status[slug] : federal.has(slug) ? "recognized" : "unknown");
  const label = (slug: string) => (view === "state" ? c.status[BULLETIN.status[slug]] : federal.has(slug) ? c.recognized : c.unknown);
  const seen = view === "state" ? (["calamity", "emergency", "alert", "watch", "normal"] as Status[]).filter((s) => Object.values(BULLETIN.status).includes(s)) : (["recognized", "unknown"] as const);
  // Quem começa com o que foi digitado vem antes.
  const find = plain(q.trim()), starts = (n: string) => (plain(n).startsWith(find) ? 0 : 1);
  const list = geo.cities.filter((x) => plain(x.name).includes(find)).sort((a, b) => starts(a.name) - starts(b.name));
  const cur = geo.cities.find((x) => x.slug === sel)!;
  const lv = levels[sel];

  return (
    <div className="cities">
      <div className="cities-main">
        <div className="seg" role="group" aria-label={c.mapShows}>
          {(["state", "federal"] as View[]).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{c.views[v]}</button>)}
        </div>
        {/* O mapa é um atalho para o toque e o mouse; a lista ao lado traz as mesmas cidades para teclado e leitor de tela. */}
        <svg className="cities-map" viewBox={`0 0 ${geo.w} ${geo.h}`} aria-hidden>
          <defs><pattern id="hachura" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" className="hatch-bg" /><path d="M0 0V9" className="hatch" /></pattern></defs>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: o mapa fica fora da leitura de tela; a lista faz o mesmo. */}
          {geo.cities.map((x) => <path key={x.slug} d={x.d} className={`city c-${kind(x.slug)}`} onClick={() => choose(x.slug)}><title>{`${x.name}: ${label(x.slug)}`}</title></path>)}
          <path d={cur.d} className="city-on" />
          <text x={Math.min(geo.w - 110, Math.max(110, cur.c[0]))} y={cur.c[1] + 9} className="city-name">{cur.name}</text>
        </svg>
        <ul className="legend">{seen.map((s) => <li key={s}><i className={`city-dot c-${s}`} />{s === "recognized" ? c.recognized : s === "unknown" ? c.unknown : c.status[s]}</li>)}</ul>
        {view === "federal" && <p className="sub cities-note">{c.unknownText}</p>}
      </div>

      <div className="cities-side">
        <label className="city-search"><span>{c.search}</span>
          <input type="search" value={q} placeholder={c.searchHint} autoComplete="off" onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && q.trim() && list[0]) { choose(list[0].slug); setQ(""); } }} />
        </label>
        <ul className="city-list" data-open={q.trim() ? "" : undefined}>
          {list.map((x) => <li key={x.slug}><button type="button" aria-pressed={x.slug === sel} onClick={() => { choose(x.slug); setQ(""); }}><i className={`city-dot c-${kind(x.slug)}`} />{x.name}<span className="vh">, {label(x.slug)}</span></button></li>)}
        </ul>
        {!list.length && <p className="sub">{c.none}</p>}
      </div>

      <section className="city-card" aria-live="polite">
        <h2>{cur.name}</h2>
        <div className="city-cols">
          <div>
            <h3>{c.stateT}</h3>
            <p className="city-status"><i className={`city-dot c-${BULLETIN.status[sel]}`} />{c.status[BULLETIN.status[sel]]}</p>
            <p className="sub"><a href={BULLETIN.url}>{fill(c.bulletinOf, { date: f.long(toDay(BULLETIN.day)) })}</a></p>
            <Acts list={actsFor(STATE_ACTS, sel, today)} kind={c.decree} noNumber={c.decreeNoNumber} />
          </div>
          <div>
            <h3>{c.federalT}</h3>
            <p className="city-status"><i className={`city-dot c-${federal.has(sel) ? "recognized" : "unknown"}`} />{federal.has(sel) ? c.recognized : c.unknown}</p>
            {federal.has(sel) ? <Acts list={actsFor(FEDERAL_ACTS, sel, today)} kind={c.ordinance} noNumber={c.ordinanceNoNumber} /> : <p className="sub">{c.unknownText}</p>}
          </div>
          <div>
            <h3>{c.riverT}</h3>
            {lv ? <>
              <p className="city-status">{f.m(lv.cm)}</p>
              <p className="sub">{lv.state !== "none" && <>{t.state[lv.state]}. </>}{fill(t.updated, { date: f.long(lv.day) })}.</p>
              <p><Link href={`/${lang}/historico/${lv.station}`}>{fill(c.seeRiver, { s: lv.name })}</Link></p>
              <p className="sub">{c.riverNote}</p>
            </> : <p className="sub">{c.noStation}</p>}
          </div>
        </div>
      </section>
    </div>
  );

  function Acts({ list: acts, kind: k, noNumber }: { list: Act[]; kind: string; noNumber: string }) {
    return (
      <ul className="acts">
        {acts.map((a) => { const end = endOf(a); return (
          <li key={`${a.no}${a.day}${a.hazards}`}>
            <a href={a.url}>{a.no ? fill(k, { n: a.no }) : noNumber}</a>
            <span>{a.hazards.map((h) => c.hazard[h]).join(", ")}{a.cities === "all" && `, ${c.wholeState}`}</span>
            <span className="sub">{fill(end ? c.fromTo : c.published, { a: f.short(toDay(a.day)), b: end ? f.short(end) : "" })}</span>
          </li>); })}
      </ul>
    );
  }
}
