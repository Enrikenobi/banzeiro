import { HistoryView } from "@/components/HistoryView";
import { StationHead } from "@/components/PageHead";
import { fill } from "@/i18n/format";
import { getSeries } from "@/lib/data";
import { meta, pageStation } from "@/lib/page";
import { HeatMap } from "@/components/HeatMap";
import { lastDay, yearOf } from "@/lib/series";

export const revalidate = 900;
export const generateStaticParams = () => [];
type P = { params: Promise<{ lang: string; station: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, t, station } = await pageStation(params);
  return meta(`/${lang}/historico/${station.slug}`, `${t.nav.history}, ${station.name}`, t.description);
}
export default async function Page({ params }: P) {
  const { lang, t, f, station } = await pageStation(params);
  const s = await getSeries(station.code);
  return (
    <>
    <StationHead {...{ lang, t, f, station }} series={s} section="historico" title={t.history.title} text={s.v.length > 0 ? fill(t.history.intro, { year: yearOf(s.start) }) : undefined} />
    <div className="wrap">
      <HistoryView key={station.slug} lang={lang} slug={station.slug} flood={station.flood} />
      {s.v.length > 0 && <section><h2>{fill(t.heat.title, { n: yearOf(lastDay(s)) - yearOf(s.start) + 1 })}</h2><HeatMap key={station.slug} lang={lang} slug={station.slug} /></section>}
    </div>
    </>
  );
}
