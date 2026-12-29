"use client";
import { useEffect, useMemo, useState } from "react";
import { dicts, type Lang } from "@/i18n";
import { formatter } from "@/i18n/format";
import { RIVERS, stationBySlug, type River } from "@/lib/stations";
import { MAX_CUSTOM_RULES, type CustomDir, type CustomRule } from "@/lib/alerts";
import { clearAlerts, claim, currentSub, readAlerts, readRules, saveSub } from "./alertsClient";

/** Código do link de quem cuida do site (#dono=…). O trecho depois do # não vai para o servidor nem para os registros. */
const ownerCode = () => location.hash.match(/^#dono=([\w-]{20,})$/)?.[1];
const OWNER = { ok: "Pronto. Este aparelho recebe um aviso se a coleta falhar.", bad: "Este link já foi usado ou não vale mais.", first: "Toque em Ligar alertas para receber também o aviso de falha da coleta." };

type Row = { slug: string; name: string; river: River; note: string; nowCm: number | null };
type State = "loading" | "unsupported" | "ios" | "denied" | "off" | "on";

export function AlertsForm({ lang, rows }: { lang: Lang; rows: Row[] }) {
  const t = dicts[lang].alerts;
  const f = useMemo(() => formatter(lang), [lang]);
  const [state, setState] = useState<State>("loading");
  // Um rio só com régua anotada não tem estação para avisar.
  const shown = RIVERS.filter((river) => rows.some((r) => r.river === river));
  const [pick, setPick] = useState<string[]>(["manaus"]);
  // Rios abertos na lista: os que já têm estação marcada.
  const [open, setOpen] = useState<River[]>(["negro"]);
  const [rules, setRules] = useState<CustomRule[]>([]);
  const [rSlug, setRSlug] = useState(rows[0]?.slug ?? "manaus");
  const [rDir, setRDir] = useState<CustomDir>("above");
  const [rMeters, setRMeters] = useState("");
  const [rErr, setRErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const saved = readAlerts(), savedRules = readRules();
    if (saved) { setPick(saved); setOpen(RIVERS.filter((r) => saved.some((slug) => stationBySlug(slug)?.river === r))); }
    if (savedRules.length) setRules(savedRules);
    if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      return setState(ios ? "ios" : "unsupported");
    }
    if (Notification.permission === "denied") return setState("denied");
    currentSub().then(async (s) => {
      const on = Boolean(s && ((saved && saved.length > 0) || savedRules.length > 0)), code = ownerCode();
      setState(on ? "on" : "off");
      if (code) setMsg(on ? await claim(code).then(() => OWNER.ok, () => OWNER.bad) : OWNER.first);
    }).catch(() => setState("off"));
  }, []);

  const addRule = () => {
    setRErr(""); setMsg("");
    if (rules.length >= MAX_CUSTOM_RULES) return setRErr(t.customLimit);
    const val = Number(rMeters.trim().replace(",", "."));
    if (!Number.isFinite(val) || val < -5 || val > 40) return setRErr(t.customBad);
    const cm = Math.round(val * 100);
    if (rules.some((x) => x.slug === rSlug && x.dir === rDir && x.cm === cm)) return setRErr(t.customDup);
    setRules([...rules, { slug: rSlug, dir: rDir, cm }]);
    setRMeters("");
  };
  const dropRule = (idx: number) => { setMsg(""); setRErr(""); setRules(rules.filter((_, i) => i !== idx)); };

  const save = async () => {
    if (!pick.length && !rules.length) return setMsg(t.pick);
    setBusy(true); setMsg("");
    try {
      // O pedido de permissão precisa vir logo depois do toque.
      const p = await Notification.requestPermission();
      if (p !== "granted") { if (p === "denied") setState("denied"); return; }
      const was = state;
      await saveSub(lang, pick, rules);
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
      clearAlerts();
      setRules([]);
      setState("off"); setMsg(t.stopped);
    } catch (e) { console.warn(e); setMsg(t.error); } finally { setBusy(false); }
  };

  const can = state === "on" || state === "off" || state === "loading";
  const selectedRow = rows.find((r) => r.slug === rSlug);
  const placeholder = selectedRow?.nowCm != null ? (selectedRow.nowCm / 100).toFixed(1) : "18.0";
  const nameOf = (slug: string) => rows.find((r) => r.slug === slug)?.name ?? slug;

  return (
    <form className="alerts" onSubmit={(e) => { e.preventDefault(); save(); }}>
      {state === "on" && <p className="alerts-on"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>{t.onState}</p>}
      {!can && <p className="alerts-no" role="status">{t[state as "unsupported" | "ios" | "denied"]}</p>}
      <fieldset disabled={!can || busy}>
        <legend>{t.choose}</legend>
        {shown.map((river) => { const own = rows.filter((r) => r.river === river), n = own.filter((r) => pick.includes(r.slug)).length; return (
          <details key={river} className="alert-river" open={open.includes(river)} onToggle={(e) => { const on = e.currentTarget.open; setOpen((o) => (on === o.includes(river) ? o : on ? [...o, river] : o.filter((x) => x !== river))); }}>
            <summary><h3>{dicts[lang].river[river]}</h3><span className={n ? "picked" : "sub"}>{n}/{own.length}</span></summary>
            <ul>{own.map((r) => (
              <li key={r.slug}><label className="alert-row">
                <input type="checkbox" checked={pick.includes(r.slug)} onChange={(e) => { setMsg(""); setPick(e.target.checked ? [...pick, r.slug] : pick.filter((x) => x !== r.slug)); }} />
                <span><b>{r.name}</b><small>{r.note}</small></span>
              </label></li>
            ))}</ul>
          </details>); })}
      </fieldset>
      <fieldset className="custom-alerts" disabled={!can || busy}>
        <legend>{t.customT}</legend>
        <p className="sub">{t.customLead}</p>
        <div className="custom-add">
          <select aria-label={dicts[lang].station} value={rSlug} onChange={(e) => setRSlug(e.target.value)}>
            {shown.map((river) => <optgroup key={river} label={dicts[lang].river[river]}>{rows.filter((r) => r.river === river).map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}</optgroup>)}
          </select>
          <select aria-label={t.customT} value={rDir} onChange={(e) => setRDir(e.target.value as CustomDir)}>
            <option value="above">{t.customDir.above}</option>
            <option value="below">{t.customDir.below}</option>
          </select>
          <input type="text" inputMode="decimal" aria-label={t.customMeters} placeholder={placeholder} value={rMeters} onChange={(e) => setRMeters(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addRule(); } }} />
          <button type="button" className="btn btn-outline" onClick={addRule} disabled={rules.length >= MAX_CUSTOM_RULES}>{t.customAdd}</button>
        </div>
        {rErr && <p className="custom-err" role="alert">{rErr}</p>}
        {rules.length > 0 && (
          <ul className="custom-list">
            {rules.map((r, idx) => (
              <li key={`${r.slug}:${r.dir}:${r.cm}`}>
                <span><b>{nameOf(r.slug)}</b> · {t.customDir[r.dir]} <b>{f.m(r.cm)}</b></span>
                <button type="button" onClick={() => dropRule(idx)} aria-label={t.customRemove}>×</button>
              </li>
            ))}
          </ul>
        )}
      </fieldset>
      {can && (
        <div className="alerts-go">
          <p className="alerts-msg" role="status">{msg}</p>
          <button type="submit" className="btn" disabled={busy || state === "loading"}>{busy ? t.busy : state === "on" ? t.save : t.on}</button>
          {state === "on" && <button type="button" className="btn-plain" disabled={busy} onClick={stop}>{t.off}</button>}
        </div>
      )}
    </form>
  );
}
