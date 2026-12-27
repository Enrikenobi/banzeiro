"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const KEY = "banzeiro-refresh";
const MIN_GAP_MS = 5 * 60_000;

/** Pede uma nova coleta ao abrir o site e a cada 20 min; o servidor decide se já é hora. */
export function Refresher({ label }: { label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    const go = async (force = false) => {
      if (!force) {
        try {
          const prev = Number(sessionStorage.getItem(KEY) ?? 0);
          if (Date.now() - prev < MIN_GAP_MS) return;
          sessionStorage.setItem(KEY, String(Date.now()));
        } catch { /* modo privado sem sessionStorage */ }
      }
      const slow = setTimeout(() => live && setBusy(true), 2500);
      try {
        const r = await fetch("/api/refresh", { method: "POST" });
        const j = r.ok ? await r.json() : null;
        if (live && j?.updated) router.refresh();
      } catch { /* sem rede: a página segue com os dados que já tem */ }
      clearTimeout(slow);
      if (live) setBusy(false);
    };
    go();
    const id = setInterval(() => document.visibilityState === "visible" && go(true), 20 * 60_000);
    return () => { live = false; clearInterval(id); };
  }, [router]);
  return busy ? <p className="refreshing" role="status">{label}</p> : null;
}
