import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dicts, isLang, LANGS, LOCALE } from "@/i18n";
import { formatter } from "@/i18n/format";
import { stationBySlug } from "./stations";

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
  return {
    title, description,
    alternates: { canonical: path, languages: Object.fromEntries(LANGS.map((l) => [LOCALE[l], path.replace(/^\/[a-z]{2}/, `/${l}`)])) },
  };
}
