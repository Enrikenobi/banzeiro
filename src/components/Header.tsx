"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { dicts, LANGS, LOCALE, type Lang } from "@/i18n";
import { Lettering } from "./Lettering";

export function Header({ lang }: { lang: Lang }) {
  const t = dicts[lang];
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const rest = path.replace(/^\/[a-z]{2}(?=\/|$)/, "");
  const parts = rest.split("/");
  const st = ["historico", "comparar", "estatisticas", "previsao"].includes(parts[1]) && parts[2] ? parts[2] : "manaus";
  const items = [
    ["", t.nav.home, `/${lang}`], ["historico", t.nav.history, `/${lang}/historico/${st}`], ["comparar", t.nav.compare, `/${lang}/comparar/${st}`],
    ["estatisticas", t.nav.stats, `/${lang}/estatisticas/${st}`], ["previsao", t.nav.forecast, `/${lang}/previsao/${st}`],
    ["mapa", t.nav.map, `/${lang}/mapa`], ["sobre", t.nav.about, `/${lang}/sobre`],
  ] as const;
  const home = !parts[1];
  return (
    <header className={`top ${home ? "top-home" : ""}`} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <a className="skip" href="#main">{t.nav.skip}</a>
      {!home && <Link href={`/${lang}`} className="brand" aria-label={`Banzeiro, ${t.nav.home}`}><Lettering id="lh" /></Link>}
      <button type="button" className="burger" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d={open ? "M5 5l14 14M19 5L5 19" : "M3 7q4.5-3 9 0t9 0M3 13q4.5-3 9 0t9 0M3 19q4.5-3 9 0t9 0"} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        {t.nav.menu}
      </button>
      <nav id="nav" className={open ? "open" : ""} aria-label={t.nav.menu}>
        {items.map(([k, label, href]) => <Link key={k} href={href} aria-current={(parts[1] ?? "") === k ? "page" : undefined}>{label}</Link>)}
      </nav>
      <div className="langs" role="group" aria-label={t.nav.language}>
        {LANGS.map((l) => (
          <Link key={l} href={`/${l}${rest}`} hrefLang={LOCALE[l]} lang={LOCALE[l]} title={dicts[l].langName} aria-label={dicts[l].langName} aria-current={l === lang ? "true" : undefined}
            onClick={() => { document.cookie = `lang=${l};path=/;max-age=31536000;samesite=lax`; }}>{l === "zh" ? "中文" : l.toUpperCase()}</Link>
        ))}
      </div>
    </header>
  );
}
