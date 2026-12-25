import { HistoryView } from "@/components/HistoryView";
import { StationNav } from "@/components/StationNav";
import { fill } from "@/i18n/format";
import { getSeries } from "@/lib/data";
import { meta, pageStation } from "@/lib/page";
import { yearOf } from "@/lib/series";

export const revalidate = 900;
export const generateStaticParams = () => [];
type P = { params: Promise<{ lang: string; station: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, t, station } = await pageStation(params);
  return meta(`/${lang}/historico/${station.slug}`, `${t.nav.history}, ${station.name}`, t.description);
}
export default async function Page({ params }: P) {
  const { lang, t, station } = await pageStation(params);
  const s = await getSeries(station.code);
  return (
    <div className="wrap">
      <div className="head"><div><h1>{t.history.title}</h1><p className="lead">{station.name}, {t.river[station.river]}. {s.v.length > 0 && fill(t.history.intro, { year: yearOf(s.start) })}</p></div><StationNav lang={lang} section="historico" slug={station.slug} /></div>
      <HistoryView key={station.slug} lang={lang} slug={station.slug} flood={station.flood} />
    </div>
  );
}
