"use client";
import { useCallback, useEffect, useState } from "react";
import type { Series } from "@/lib/series";

export function useSeries(slug: string) {
  const [state, set] = useState<{ s: Series | null; error: boolean }>({ s: null, error: false });
  const load = useCallback(() => {
    let live = true;
    set({ s: null, error: false });
    fetch(`/api/series/${slug}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((s: Series) => live && set({ s, error: false }))
      .catch(() => live && set({ s: null, error: true }));
    return () => { live = false; };
  }, [slug]);
  useEffect(() => load(), [load]);
  return { ...state, retry: load };
}
