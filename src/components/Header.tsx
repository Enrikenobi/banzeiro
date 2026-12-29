"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { dicts, LANGS, LOCALE, type Lang } from "@/i18n";
import { GitHub, REPO } from "./GitHub";
import { InstallRow, ShareRow } from "./AppActions";
import { Lettering } from "./Lettering";
import { setTheme, syncTheme, useDark, useTheme, type Theme } from "./theme";

type Key = "" | "historico" | "comparar" | "estatisticas" | "previsao" | "mapa" | "alertas" | "cidades" | "sobre";
const ORDER: Key[] = ["", "previsao", "mapa", "alertas", "cidades", "historico", "comparar", "estatisticas", "sobre"];
const TABS: Key[] = ["", "previsao", "mapa", "alertas"];
const ICON: Record<Key | "more", string> = {
  "": "M3 9q3-3 6 0t6 0 6 0M3 14.5q3-3 6 0t6 0 6 0M3 20q3-3 6 0t6 0 6 0M12 5V2.5",
  historico: "M3 4v16h18M6.5 15l4-6 4 3.5L20 6",
  previsao: "M3 17q5 1 8-5M11 12q3-5 5.5-5.5M14 15.5l4.5-1M19 8l1.5-3-3.3.2M3 21h18",
  mapa: "M9 4L3 6.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20",
  comparar: "M5 20v-9M10 20V5M15 20v-6M20 20V8",
  estatisticas: "M12 3a9 9 0 1 0 9 9h-9zM16 2.8A9 9 0 0 1 21.2 8H16z",
  alertas: "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5q2 1.5 4 0",
  cidades: "M3 21h18M5 21V9l5-4 5 4v12M15 12h4v9M9 21v-4h2v4M8.5 12h3",
  sobre: "M12 11v6M12 7.5v.1M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  more: "M4 7h16M4 12h16M4 17h10",
};
const Icon = ({ k }: { k: Key | "more" }) => <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><path d={ICON[k]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const setLang = (l: Lang) => { document.cookie = `lang=${l};path=/;max-age=31536000;samesite=lax`; };

/** Mostra na própria aba que a tela está chegando. */
function Pending() {
  const { pending } = useLinkStatus();
  return <i className={`tab-load ${pending ? "on" : ""}`} aria-hidden />;
}

export function Header({ lang }: { lang: Lang }) {
  const t = dicts[lang];
  const path = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [lastSt, setLastSt] = useState("manaus");
  const theme = useTheme(), dark = useDark();
  const rest = path.replace(/^\/[a-z]{2}(?=\/|$)/, "");
  const parts = rest.split("/");
  const here = (parts[1] ?? "") as Key;
  const home = !parts[1];
  const activeSt = ["historico", "comparar", "estatisticas", "previsao"].includes(parts[1]) && parts[2] ? parts[2] : null;
  useEffect(() => { if (activeSt) setLastSt(activeSt); }, [activeSt]);
  const st = activeSt ?? lastSt;
  const label: Record<Key, string> = { "": t.nav.home, historico: t.nav.history, comparar: t.nav.compare, estatisticas: t.nav.stats, previsao: t.nav.forecast, mapa: t.nav.map, alertas: t.alerts.nav, cidades: t.cities.nav, sobre: t.nav.about };
  const href = (k: Key) => (k === "" ? `/${lang}` : k === "mapa" || k === "sobre" || k === "alertas" || k === "cidades" ? `/${lang}/${k}` : `/${lang}/${k}/${st}`);

  useEffect(() => { if (path) { sheet.current?.close(); syncTheme(); } }, [path]);
  // A tela nova entra pelo lado para onde a aba fica.
  const aim = (k: Key) => { document.documentElement.dataset.dir = ORDER.indexOf(k) < ORDER.indexOf(here) ? "back" : "next"; };
  const show = () => { sheet.current!.style.translate = ""; sheet.current?.showModal(); setOpen(true); };

  // Arrastar o menu para baixo fecha.
  const drag = useRef<{ y: number; d: number } | null>(null);
  const onDown = (e: React.PointerEvent) => { drag.current = { y: e.clientY, d: 0 }; sheet.current!.style.transition = "none"; e.currentTarget.setPointerCapture(e.pointerId); };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current || !sheet.current) return;
    drag.current.d = Math.max(0, e.clientY - drag.current.y);
    sheet.current.style.translate = `0 ${drag.current.d}px`;
  };
  const onUp = () => {
    if (!drag.current || !sheet.current) return;
    sheet.current.style.transition = "";
    // Se fechou, o menu continua descendo de onde o dedo soltou.
    if (drag.current.d > 90) sheet.current.close(); else sheet.current.style.translate = "";
    drag.current = null;
  };

  const langs = (
    <div className="langs" role="group" aria-label={t.nav.language}>
      {LANGS.map((l) => (
        <Link key={l} href={`/${l}${rest}`} hrefLang={LOCALE[l]} lang={LOCALE[l]} title={dicts[l].langName} aria-label={dicts[l].langName} aria-current={l === lang ? "true" : undefined}
          onClick={() => setLang(l)}>{l === "zh" ? "中文" : l.toUpperCase()}</Link>
      ))}
    </div>
  );
  return (
    <>
      <header className={`top ${home ? "top-home" : ""}`}>
        <a className="skip" href="#main">{t.nav.skip}</a>
        <Link href={`/${lang}`} className="brand" aria-label={`Banzeiro, ${t.nav.home}`} onClick={() => aim("")}><Lettering id="lh" mini /></Link>
        <nav className="top-nav" aria-label={t.nav.menu}>
          {(["", "historico", "comparar", "estatisticas", "previsao", "mapa", "cidades", "alertas", "sobre"] as Key[]).map((k) => <Link key={k} href={href(k)} aria-current={here === k ? "page" : undefined}>{label[k]}</Link>)}
        </nav>
        <div id="top-level" />
        {langs}
        <button type="button" className="theme-btn" aria-pressed={dark} aria-label={t.app.darkMode} title={t.app.darkMode} onClick={() => setTheme(dark ? "light" : "dark")}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d={dark ? "M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3L19 19M5 19l1.7-1.7M17.3 6.7L19 5" : "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button type="button" className="lang-btn" onClick={show} aria-label={`${t.nav.language}: ${t.langName}`}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
          {lang === "zh" ? "中文" : lang.toUpperCase()}
        </button>
      </header>

      <nav className="tabs" aria-label={t.nav.menu}>
        {TABS.map((k) => (
          <Link key={k} href={href(k)} aria-current={here === k ? "page" : undefined}
            onClick={(e) => { if (here === k && !(k !== "" && href(k) !== path)) { e.preventDefault(); scrollTo({ top: 0, behavior: "smooth" }); } else aim(k); }}>
            <span className="tab-pill"><Icon k={k} /></span>{label[k]}<Pending />
          </Link>
        ))}
        <button type="button" onClick={show} aria-haspopup="dialog" aria-expanded={open} data-on={!TABS.includes(here) || undefined}><span className="tab-pill"><Icon k="more" /></span>{t.app.more}</button>
      </nav>

      <dialog ref={sheet} className="sheet" aria-label={t.app.more} onClose={() => setOpen(false)} onClick={(e) => e.target === e.currentTarget && sheet.current?.close()}>
        <div className="sheet-in">
          <div className="grip" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}><i /></div>
          <ul className="rows">
            {(["cidades", "historico", "comparar", "estatisticas", "sobre"] as Key[]).map((k) => <li key={k}><Link href={href(k)} aria-current={here === k ? "page" : undefined} onClick={() => { aim(k); if (here === k) sheet.current?.close(); }}><Icon k={k} />{label[k]}</Link></li>)}
            <li><ShareRow t={t} /></li>
            <InstallRow t={t} />
            <li><a href={REPO}><GitHub />{t.app.code}</a></li>
          </ul>
          <p className="sheet-t" id="theme-t">{t.app.look}</p>
          <div className="seg seg-theme" role="group" aria-labelledby="theme-t">
            {(["auto", "light", "dark"] as Theme[]).map((x) => <button key={x} type="button" aria-pressed={theme === x} onClick={() => setTheme(x)}>{t.app.looks[x]}</button>)}
          </div>
          <p className="sheet-t">{t.nav.language}</p>
          <div className="lang-grid">
            {LANGS.map((l) => <Link key={l} href={`/${l}${rest}`} lang={LOCALE[l]} hrefLang={LOCALE[l]} aria-current={l === lang ? "true" : undefined} onClick={() => setLang(l)}>{dicts[l].langName}</Link>)}
          </div>
          <button type="button" className="sheet-x" onClick={() => sheet.current?.close()}>{t.app.close}</button>
        </div>
      </dialog>
    </>
  );
}
