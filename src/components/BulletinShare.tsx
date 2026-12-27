"use client";
import { useMemo, useState } from "react";
import { dicts } from "@/i18n";
import { buildBulletins, type BulletinInput } from "@/lib/bulletin";

/** Cartão de boletim pronto para WhatsApp e leitura em rádio comunitária. */
export function BulletinShare({ input }: { input: BulletinInput }) {
  const b = dicts[input.lang].forecast.bulletin;
  const [tab, setTab] = useState<"whatsapp" | "radio">("whatsapp");
  const [copied, setCopied] = useState(false);
  const texts = useMemo(() => buildBulletins(input), [input]);
  const current = texts[tab];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(current);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch { /* sem permissão de área de transferência */ }
  };

  return (
    <section className="bulletin">
      <div className="bulletin-head">
        <div>
          <h2>{b.title}</h2>
          <p className="sub">{b.lead}</p>
        </div>
        <div className="seg" role="group" aria-label={b.title}>
          <button type="button" aria-pressed={tab === "whatsapp"} onClick={() => { setTab("whatsapp"); setCopied(false); }}>{b.whatsapp}</button>
          <button type="button" aria-pressed={tab === "radio"} onClick={() => { setTab("radio"); setCopied(false); }}>{b.radio}</button>
        </div>
      </div>
      <pre className="bulletin-box">{current}</pre>
      <div className="bulletin-actions">
        <button type="button" className="btn btn-outline" onClick={copy}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path d="M9 9h10v11H9zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {copied ? b.copied : b.copy}
        </button>
        {tab === "whatsapp" && (
          <a className="btn" href={`https://wa.me/?text=${encodeURIComponent(texts.whatsapp)}`} target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path d="M4 12l16-8-4 16-4.5-5.5L4 12zm7.5 2.5L16 9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            {b.sendWa}
          </a>
        )}
      </div>
    </section>
  );
}
