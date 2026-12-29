"use client";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { dicts, type Lang } from "@/i18n";
import { formatter } from "@/i18n/format";
import { daysSince, LATE } from "@/lib/late";
import { toDay } from "@/lib/series";
import { RIVERS, stationBySlug, stationsOf } from "@/lib/stations";
import { openSheet, Sheet } from "./Sheet";

type Now = { cm: number; d7: number | null; day: string };

/** Botão com o nome da estação. Abre a lista por rio, com a cota de hoje de cada uma. */
export function StationNav({ lang, section, slug }: { lang: Lang; section: string; slug: string }) {
  const t = dicts[lang];
  const f = useMemo(() => formatter(lang), [lang]);
  const router = useRouter();
  const [pending, start] = useTransition();
  const sheet = useRef<HTMLDialogElement>(null), list = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<Record<string, Now>>({});
  const here = stationBySlug(slug);

  const show = () => {
    openSheet(sheet.current);
    list.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "center" });
    // Sem internet, a lista abre só com os nomes.
    if (!Object.keys(now).length) fetch("/api/v1/stations").then((r) => (r.ok ? r.json() : null)).then((d: { stations: { slug: string; latest: Now | null }[] } | null) => {
      if (d) setNow(Object.fromEntries(d.stations.flatMap((s) => (s.latest ? [[s.slug, s.latest]] : []))));
    }).catch(() => {});
  };
  const go = (to: string) => { sheet.current?.close(); if (to !== slug) start(() => router.push(`/${lang}/${section}/${to}`)); };
  const jump = (r: string) => list.current?.querySelector(`[data-river="${r}"]`)?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

  return (
    <div className="station-nav" aria-busy={pending}>
      <button type="button" className="station-btn" aria-haspopup="dialog" onClick={show}>
        <span><span className="vh">{t.changeStation}: </span>{here?.name}</span>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <Sheet ref={sheet} label={t.changeStation} className="sheet-stations">
        <div className="river-jump">{RIVERS.map((r) => <button key={r} type="button" onClick={() => jump(r)}><i className={`w-${r}`} />{t.river[r].replace(/^(Rio|Río) /, "")}</button>)}</div>
        <div className="station-list" ref={list}>
          {RIVERS.map((r) => (
            <section key={r} data-river={r}>
              <h2>{t.river[r]}</h2>
              <ul>{stationsOf(r).map((s) => { const n = now[s.slug]; return (
                <li key={s.slug}><button type="button" aria-current={s.slug === slug ? "page" : undefined} onClick={() => go(s.slug)}>
                  <span>{s.name}</span>
                  {n && <span className="sl-now"><b>{f.m(n.cm)}</b><small>{daysSince(toDay(n.day)) >= LATE ? f.dayMon(toDay(n.day)) : n.d7 === null ? "" : f.signed(n.d7)}</small></span>}
                </button></li>); })}</ul>
            </section>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
