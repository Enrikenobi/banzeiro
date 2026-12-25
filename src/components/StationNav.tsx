"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { dicts, type Lang } from "@/i18n";
import { STATIONS, type River } from "@/lib/stations";

export function StationNav({ lang, section, slug }: { lang: Lang; section: string; slug: string }) {
  const t = dicts[lang];
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className="station-nav" aria-busy={pending}><span>{t.station}</span>
      <select value={slug} onChange={(e) => { const v = e.target.value; start(() => router.push(`/${lang}/${section}/${v}`)); }}>
        {(["negro", "solimoes", "amazonas"] as River[]).map((r) => (
          <optgroup key={r} label={t.river[r]}>{STATIONS.filter((s) => s.river === r).map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</optgroup>
        ))}
      </select>
    </label>
  );
}
