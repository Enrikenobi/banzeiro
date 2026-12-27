import { GitHub, REPO } from "@/components/GitHub";
import { Lettering } from "@/components/Lettering";
import "@fontsource-variable/atkinson-hyperlegible-next";
import "@fontsource-variable/fraunces/opsz.css";
import "../globals.css";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Offline } from "@/components/AppActions";
import { Consent } from "@/components/Consent";
import { Header } from "@/components/Header";
import { SKY_JS, THEME_JS } from "@/components/sky";
import { Refresher } from "@/components/Refresher";
import { dicts, isLang, LOCALE } from "@/i18n";
import { pageLang } from "@/lib/page";
import { SITE } from "@/lib/site";

type P = { params: Promise<{ lang: string }> };

export const viewport: Viewport = { themeColor: "#EAE3D5", width: "device-width", initialScale: 1, viewportFit: "cover" };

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
        <Consent lang={lang} />
        <footer className="foot">
          <div className="foot-in">
            <div className="foot-brand">
              <span className="foot-logo" aria-hidden><Lettering id="lf" mini /></span>
              <p className="foot-note">{t.footer}</p>
            </div>
            <div className="foot-links">
              <p className="foot-code"><a href={REPO}><GitHub />{t.app.code}</a> <span>{t.app.license}</span></p>
              <p className="foot-code"><Link href={`/${lang}/privacidade`}>{t.privacy.title}</Link></p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
