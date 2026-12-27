"use client";
import { useEffect } from "react";
import { dicts, isLang } from "@/i18n";

/** Aviso de que a página não carregou, no idioma do endereço. Serve também para quando nem o layout abriu. */
export function Broken({ error, lang, retry }: { error: Error & { digest?: string }; lang?: string; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  const l = lang && isLang(lang) ? lang : "pt", t = dicts[l];
  return (
    <div className="wrap broken" role="alert">
      <h1>{t.broken.title}</h1>
      <p>{t.broken.text}</p>
      <p className="more"><button type="button" className="btn" onClick={retry}>{t.retry}</button> <a href={`/${l}`}>{t.backHome}</a></p>
    </div>
  );
}
