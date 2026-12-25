"use client";
import { useEffect, useState } from "react";
import { dicts, type Lang } from "@/i18n";
import { ALERTS_KEY, claim, currentSub, saveSub } from "./alertsClient";

/** Código do link de quem cuida do site (#dono=…). O trecho depois do # não vai para o servidor nem para os registros. */
const ownerCode = () => location.hash.match(/^#dono=([\w-]{20,})$/)?.[1];
const OWNER = { ok: "Pronto. Este aparelho recebe um aviso se a coleta falhar.", bad: "Este link já foi usado ou não vale mais.", first: "Toque em Ligar alertas para receber também o aviso de falha da coleta." };

type Row = { slug: string; name: string; note: string };
type State = "loading" | "unsupported" | "ios" | "denied" | "off" | "on";

export function AlertsForm({ lang, rows }: { lang: Lang; rows: Row[] }) {
  const t = dicts[lang].alerts;
  const [state, setState] = useState<State>("loading");
  const [pick, setPick] = useState<string[]>(["manaus"]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem(ALERTS_KEY) ?? "null") as string[] | null;
    if (saved?.length) setPick(saved);
    if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      return setState(ios ? "ios" : "unsupported");
    }
    if (Notification.permission === "denied") return setState("denied");
    currentSub().then(async (s) => {
      const on = Boolean(s && saved), code = ownerCode();
      setState(on ? "on" : "off");
      if (code) setMsg(on ? await claim(code).then(() => OWNER.ok, () => OWNER.bad) : OWNER.first);
    }).catch(() => setState("off"));
  }, []);

  const save = async () => {
    if (!pick.length) return setMsg(t.pick);
    setBusy(true); setMsg("");
    try {
      // O pedido de permissão precisa vir logo depois do toque.
      const p = await Notification.requestPermission();
      if (p !== "granted") { if (p === "denied") setState("denied"); return; }
      const was = state;
      await saveSub(lang, pick);
      const code = ownerCode();
      setState("on"); setMsg(code ? await claim(code).then(() => OWNER.ok, () => OWNER.bad) : was === "on" ? t.saved : t.welcomeHint);
    } catch (e) { console.warn(e); setMsg(t.error); } finally { setBusy(false); }
  };
  const stop = async () => {
    setBusy(true); setMsg("");
    try {
      const s = await currentSub();
      if (s) {
        const r = await fetch("/api/alerts", { method: "DELETE", body: JSON.stringify({ endpoint: s.endpoint }) });
        if (!r.ok) throw new Error(String(r.status));
        await s.unsubscribe();
      }
      localStorage.removeItem(ALERTS_KEY);
      setState("off"); setMsg(t.stopped);
    } catch (e) { console.warn(e); setMsg(t.error); } finally { setBusy(false); }
  };

  const can = state === "on" || state === "off" || state === "loading";
  return (
    <form className="alerts" onSubmit={(e) => { e.preventDefault(); save(); }}>
      {state === "on" && <p className="alerts-on"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>{t.onState}</p>}
      <fieldset disabled={!can || busy}>
        <legend>{t.choose}</legend>
        <ul>
          {rows.map((r) => (
            <li key={r.slug}><label className="alert-row">
              <input type="checkbox" checked={pick.includes(r.slug)} onChange={(e) => { setMsg(""); setPick(e.target.checked ? [...pick, r.slug] : pick.filter((x) => x !== r.slug)); }} />
              <span><b>{r.name}</b><small>{r.note}</small></span>
            </label></li>
          ))}
        </ul>
      </fieldset>
      {can ? (
        <div className="alerts-go">
          <p className="alerts-msg" role="status">{msg}</p>
          <button className="btn" disabled={busy || state === "loading"}>{busy ? t.busy : state === "on" ? t.save : t.on}</button>
          {state === "on" && <button type="button" className="btn-plain" disabled={busy} onClick={stop}>{t.off}</button>}
        </div>
      ) : <p className="alerts-no" role="status">{t[state as "unsupported" | "ios" | "denied"]}</p>}
    </form>
  );
}
