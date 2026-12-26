"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { dicts, type Lang } from "@/i18n";
import { readConsent, setConsent, useConsent } from "./consentStore";

const Analytics = dynamic(() => import("@vercel/analytics/next").then((m) => m.Analytics), { ssr: false });
/** Envia só o caminho da página: o que vem depois de "?" ou "#" pode identificar alguém. */
const clean = <E extends { url: string }>(e: E): E | null => {
  if (readConsent() !== "yes") return null;
  const u = new URL(e.url);
  return { ...e, url: u.origin + u.pathname };
};

/** Pergunta uma vez se a visita pode ser contada. Nada é carregado nem enviado antes do sim. */
export function Consent({ lang }: { lang: Lang }) {
  const t = dicts[lang].privacy, consent = useConsent(), path = usePathname();
  // Na página inicial, a pergunta espera a rolagem para não cobrir o nível dos rios.
  const home = path === `/${lang}`, [moved, setMoved] = useState(false);
  useEffect(() => {
    if (!home || consent !== "ask") return;
    const look = () => { if (scrollY > 120) setMoved(true); };
    look();
    addEventListener("scroll", look, { passive: true });
    return () => removeEventListener("scroll", look);
  }, [home, consent]);
  if (consent === "yes") return <Analytics beforeSend={clean} />;
  if (consent !== "ask" || path.endsWith("/privacidade") || (home && !moved)) return null;
  return (
    <section className="consent" aria-label={t.title}>
      <p>{t.ask} <Link href={`/${lang}/privacidade`}>{t.title}</Link></p>
      <div><button type="button" onClick={() => setConsent("no")}>{t.no}</button><button type="button" onClick={() => setConsent("yes")}>{t.yes}</button></div>
    </section>
  );
}

/** A mesma escolha, na página de privacidade, para mudar quando quiser. */
export function ConsentChoice({ lang }: { lang: Lang }) {
  const t = dicts[lang].privacy, consent = useConsent();
  return (
    <div className="consent-choice">
      <p id="consent-q">{t.choice}</p>
      <div className="seg" role="group" aria-labelledby="consent-q">
        <button type="button" aria-pressed={consent === "no"} onClick={() => setConsent("no")}>{t.no}</button>
        <button type="button" aria-pressed={consent === "yes"} onClick={() => setConsent("yes")}>{t.yes}</button>
      </div>
    </div>
  );
}
