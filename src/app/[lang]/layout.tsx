import { GitHub, REPO } from "@/components/GitHub";
import "@fontsource-variable/atkinson-hyperlegible-next";
import "../globals.css";
import type { Metadata, Viewport } from "next";
import { Offline } from "@/components/AppActions";
import { Header } from "@/components/Header";
import { SKY_JS, THEME_JS } from "@/components/sky";
import { Refresher } from "@/components/Refresher";
import { dicts, isLang, LOCALE } from "@/i18n";
import { pageLang } from "@/lib/page";
import { SITE } from "@/lib/site";

type P = { params: Promise<{ lang: string }> };

export const viewport: Viewport = { themeColor: "#CBE2DC", width: "device-width", initialScale: 1, viewportFit: "cover" };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await params;
  const t = dicts[isLang(lang) ? lang : "pt"];
  return {
    metadataBase: new URL(SITE),
    title: { default: t.seo.home.title, template: `%s | ${t.title}` },
    description: t.description,
    manifest: "/manifest.webmanifest",
    icons: { apple: "/icons/apple.png" },
    appleWebApp: { capable: true, title: "Banzeiro", statusBarStyle: "default" },
    twitter: { card: "summary_large_image" },
  };
}
export const generateStaticParams = () => [];

export default async function Layout({ children, params }: P & { children: React.ReactNode }) {
  const { lang, t } = await pageLang(params);
  return (
    <html lang={LOCALE[lang]} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: `${SKY_JS};${THEME_JS}` }} /></head>
      <body>
        <Header lang={lang} />
        <main id="main">{children}</main>
        <Offline lang={lang} text={t.app.offline} />
        <Refresher label={t.checking} />
        <footer className="foot"><p>{t.footer}</p><p className="foot-code"><a href={REPO}><GitHub />{t.app.code}</a> {t.app.license}</p></footer>
      </body>
    </html>
  );
}
