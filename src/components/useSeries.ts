"use client";
import { useCallback, useEffect, useState } from "react";
import type { Series } from "@/lib/series";

/** Páginas com mais de um gráfico baixam a série uma vez só. */
const cache = new Map<string, Promise<Series>>();
function get(slug: string): Promise<Series> {
  let p = cache.get(slug);
  if (!p) {
    p = fetch(`/api/series/${slug}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
    cache.set(slug, p);
    p.catch(() => cache.delete(slug));
    setTimeout(() => cache.delete(slug), 10 * 60_000);
  }
  return p;
}

/** Com `on` falso, espera para baixar. */
export function useSeries(slug: string, on = true) {
  const [state, set] = useState<{ s: Series | null; error: boolean }>({ s: null, error: false });
  const load = useCallback(() => {
    let live = true;
    set({ s: null, error: false });
    get(slug)
      .then((s) => live && set({ s, error: false }))
      .catch(() => live && set({ s: null, error: true }));
    return () => { live = false; };
  }, [slug]);
  useEffect(() => (on ? load() : undefined), [on, load]);
  return { ...state, retry: load };
}
