import type { MetadataRoute } from "next";
import { LANGS } from "@/i18n";
import { hasDb, query } from "@/lib/db";
import { BULLETIN } from "@/lib/emergency";
import { SECTIONS, SITE } from "@/lib/site";
import { STATIONS } from "@/lib/stations";

export const revalidate = 3600;

/** Todas as páginas, uma entrada por idioma, com a data da última cota de cada estação. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Sem banco, o mapa sai sem as datas: não pode derrubar a publicação.
  const rows = hasDb() ? await query<{ code: string; day: string }>(`SELECT station_code AS code, max(day)::text AS day FROM daily_levels GROUP BY 1`).catch(() => []) : [];
  const last = new Map(rows.map((r) => [r.code, r.day]));
  const newest = rows.map((r) => r.day).sort().at(-1);
  const pages: { path: string; day?: string }[] = [
    { path: "", day: newest }, { path: "/mapa", day: newest }, { path: "/alertas" }, { path: "/cidades", day: BULLETIN.day }, { path: "/sobre" }, { path: "/privacidade" },
    ...STATIONS.flatMap((s) => SECTIONS.map((x) => ({ path: `/${x}/${s.slug}`, day: last.get(s.code) }))),
  ];
  return pages.flatMap(({ path, day }) => LANGS.map((l) => ({
    url: `${SITE}/${l}${path}`, ...(day && { lastModified: day }),
    alternates: { languages: { ...Object.fromEntries(LANGS.map((x) => [x, `${SITE}/${x}${path}`])), "x-default": `${SITE}${path || "/"}` } },
  })));
}
