import { CompareRivers, CompareYears } from "@/components/CompareView";
import { StationNav } from "@/components/StationNav";
import { getSeries } from "@/lib/data";
import { meta, pageStation } from "@/lib/page";
import { lastDay } from "@/lib/series";
import { NEGRO, SOLIMOES } from "@/lib/stations";
import { anomaly } from "@/lib/view";

export const revalidate = 900;
export const generateStaticParams = () => [];
type P = { params: Promise<{ lang: string; station: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, t, station } = await pageStation(params);
  return meta(`/${lang}/comparar/${station.slug}`, `${t.nav.compare}, ${station.name}`, t.description);
}
export default async function Page({ params }: P) {
  const { lang, t, station } = await pageStation(params);
  const [n, s] = await Promise.all([getSeries(NEGRO.code), getSeries(SOLIMOES.code)]);
  const end = Math.max(lastDay(n), lastDay(s));
  return (
    <div className="wrap">
      <div className="head"><div><h1>{t.compare.title}</h1><p className="lead">{station.name}, {t.river[station.river]}</p></div><StationNav lang={lang} section="comparar" slug={station.slug} /></div>
      <section><h2>{t.compare.yearsTitle}</h2><p className="lead">{t.compare.yearsText}</p>
        <CompareYears key={station.slug} lang={lang} slug={station.slug} flood={station.flood} /></section>
      {n.v.length > 0 && s.v.length > 0 && (
        <section><h2>{t.compare.riversTitle}</h2><p className="lead">{t.compare.riversText}</p>
          <CompareRivers lang={lang} from={end - 364} negro={anomaly(n, end)} solimoes={anomaly(s, end)} /></section>
      )}
    </div>
  );
}
