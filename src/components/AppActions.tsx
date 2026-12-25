"use client";
import { useEffect, useState } from "react";
import type { Dict } from "@/i18n";
import { keepSub } from "./alertsClient";

type Prompt = Event & { prompt: () => Promise<unknown> };
// O navegador avisa uma vez só, às vezes antes de a tela montar.
let saved: Prompt | null = null;
const wake = new Set<() => void>();
if (typeof window !== "undefined") {
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); saved = e as Prompt; wake.forEach((f) => f()); });
  addEventListener("appinstalled", () => { saved = null; wake.forEach((f) => f()); });
}

/** Instalar na tela inicial: botão onde o navegador permite, instrução no iPhone, nada quando já está instalado. */
export function InstallRow({ t }: { t: Dict }) {
  const [can, setCan] = useState<"" | "ask" | "ios">("");
  useEffect(() => {
    const look = () => {
      if (matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone) return setCan("");
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      setCan(saved ? "ask" : ios ? "ios" : "");
    };
    look();
    wake.add(look);
    return () => { wake.delete(look); };
  }, []);
  const icon = <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><path d="M12 3v11M7.5 9.5L12 14l4.5-4.5M4 17v3h16v-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  if (can === "ask") return <li><button type="button" onClick={() => { saved?.prompt(); }}>{icon}<span>{t.app.install}<small>{t.app.installText}</small></span></button></li>;
  if (can === "ios") return <li><p>{icon}<span>{t.app.install}<small>{t.app.installIos}</small></span></p></li>;
  return null;
}

export function ShareRow({ t }: { t: Dict }) {
  const [done, setDone] = useState(false);
  const share = async () => {
    const data = { title: document.title, url: location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url); setDone(true); setTimeout(() => setDone(false), 2500); }
    } catch { /* a pessoa desistiu de compartilhar */ }
  };
  return (
    <button type="button" onClick={share}>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><path d="M12 15V3M8 6.5L12 3l4 3.5M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <span role="status">{done ? t.app.copied : t.app.share}</span>
    </button>
  );
}

/** Registra o modo sem internet e avisa quando a conexão cai. */
export function Offline({ lang, text }: { lang: string; text: string }) {
  const [off, setOff] = useState(false);
  useEffect(() => {
    const look = () => setOff(!navigator.onLine);
    look();
    addEventListener("online", look); addEventListener("offline", look);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).then((r) => {
        keepSub(lang).catch(() => { /* tenta na próxima visita */ });
        // Guarda as abas principais uma vez por visita, quando o aparelho estiver folgado.
        if (sessionStorage.getItem("warm") === lang || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
        setTimeout(() => {
          r.active?.postMessage({ warm: [`/${lang}`, `/${lang}/historico/manaus`, `/${lang}/previsao/manaus`, `/${lang}/mapa`] });
          sessionStorage.setItem("warm", lang);
        }, 6000);
      }).catch(() => { /* sem suporte: o site segue normal */ });
    }
    return () => { removeEventListener("online", look); removeEventListener("offline", look); };
  }, [lang]);
  return off ? <p className="offline" role="status">{text}</p> : null;
}
