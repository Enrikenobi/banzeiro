import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dicts, isLang, LANGS, LOCALE, type Dict, type Lang } from "@/i18n";
import { fill, formatter } from "@/i18n/format";
import type { SECTIONS } from "./site";
import { stationBySlug, type Station } from "./stations";

export async function pageLang(params: Promise<{ lang: string }>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return { lang, t: dicts[lang], f: formatter(lang) };
}

export async function pageStation(params: Promise<{ lang: string; station: string }>) {
  const { station: slug } = await params;
  const station = stationBySlug(slug);
  if (!station) notFound();
  return { ...(await pageLang(params)), station };
}

export function meta(path: string, title: string, description: string): Metadata {
  const bare = path.slice(3), lang = path.slice(1, 3);
  return {
    title, description,
    // x-default: sem idioma no endereço, o site escolhe pelo navegador.
    alternates: { canonical: path, languages: { ...Object.fromEntries(LANGS.map((l) => [l, `/${l}${bare}`])), "x-default": bare || "/" } },
    openGraph: { title, description, url: path, siteName: "Banzeiro", type: "website", locale: isLang(lang) ? LOCALE[lang].replace("-", "_") : undefined, images: [{ url: "/og.jpg", width: 1200, height: 630 }] },
  };
}

type Section = (typeof SECTIONS)[number];
export function stationMeta(section: Section, { lang, t, station }: { lang: Lang; t: Dict; station: Station }) {
  const v = { r: t.river[station.river], s: station.name };
  return meta(`/${lang}/${section}/${station.slug}`, fill(t.seo[section].title, v), fill(t.seo[section].text, v));
}
