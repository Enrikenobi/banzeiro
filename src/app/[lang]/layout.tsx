import "@fontsource/rye/latin-400.css";
import "@fontsource-variable/atkinson-hyperlegible-next";
import "../globals.css";
import type { Metadata, Viewport } from "next";
import { Header } from "@/components/Header";
import { Refresher } from "@/components/Refresher";
import { dicts, isLang, LOCALE } from "@/i18n";
import { pageLang } from "@/lib/page";

type P = { params: Promise<{ lang: string }> };

export const viewport: Viewport = { themeColor: "#CBE2DC", width: "device-width", initialScale: 1 };
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await params;
  const t = dicts[isLang(lang) ? lang : "pt"];
  return {
    metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
    title: { default: `${t.title}: ${t.tagline}`, template: `%s, ${t.title}` },
    description: t.description,
    openGraph: { title: `${t.title}: ${t.tagline}`, description: t.description, siteName: t.title, type: "website", images: [{ url: "/og.jpg", width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image" },
  };
}
export const generateStaticParams = () => [];

export default async function Layout({ children, params }: P & { children: React.ReactNode }) {
  const { lang, t } = await pageLang(params);
  return (
    <html lang={LOCALE[lang]}>
      <body>
        <Header lang={lang} />
        <main id="main">{children}</main>
        <Refresher label={t.checking} />
        <footer className="foot"><p>{t.footer}</p></footer>
      </body>
    </html>
  );
}
