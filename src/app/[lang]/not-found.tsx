"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { dicts, isLang } from "@/i18n";

export default function NotFound() {
  const { lang } = useParams<{ lang?: string }>();
  const l = lang && isLang(lang) ? lang : "pt", t = dicts[l];
  return <div className="wrap"><h1>{t.notFound}</h1><p><Link className="btn" href={`/${l}`}>{t.backHome}</Link></p></div>;
}
