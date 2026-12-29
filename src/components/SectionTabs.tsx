"use client";
import Link, { useLinkStatus } from "next/link";
import { dicts, type Lang } from "@/i18n";

const SECTIONS = ["previsao", "historico", "comparar", "estatisticas"] as const;

function Pending() {
  const { pending } = useLinkStatus();
  return <i className={`tab-load ${pending ? "on" : ""}`} aria-hidden />;
}

/** As quatro páginas da mesma estação, a um toque. No computador, o menu do topo já faz isso. */
export function SectionTabs({ lang, section, slug }: { lang: Lang; section: string; slug: string }) {
  const { nav } = dicts[lang];
  const label = { previsao: nav.forecast, historico: nav.history, comparar: nav.compare, estatisticas: nav.stats };
  const here = (SECTIONS as readonly string[]).indexOf(section);
  return (
    <nav className="section-tabs" aria-label={dicts[lang].station}>
      {SECTIONS.map((k, i) => (
        <Link key={k} href={`/${lang}/${k}/${slug}`} aria-current={k === section ? "page" : undefined}
          onClick={() => { document.documentElement.dataset.dir = i < here ? "back" : "next"; }}>{label[k]}<Pending /></Link>
      ))}
    </nav>
  );
}
