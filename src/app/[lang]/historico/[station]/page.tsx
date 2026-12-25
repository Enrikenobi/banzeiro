import { HistoryView } from "@/components/HistoryView";
import { StationHead } from "@/components/PageHead";
import { fill } from "@/i18n/format";
import { getSeries } from "@/lib/data";
import { dataset, JsonLd } from "@/components/JsonLd";
import { pageStation, stationMeta } from "@/lib/page";
import { HeatMap } from "@/components/HeatMap";
import { lastDay, yearOf } from "@/lib/series";

export const revalidate = 900;
export const generateStaticParams = () => [];
type P = { params: Promise<{ lang: string; station: string }> };
export async function generateMetadata({ params }: P) {
  return stationMeta("historico", await pageStation(params));
}
export default async function Page({ params }: P) {
  const { lang, t, f, station } = await pageStation(params);
  const s = await getSeries(station.code);
  return (
    <>
    <JsonLd data={dataset(lang, station, s)} />
    <StationHead {...{ lang, t, f, station }} series={s} section="historico" title={t.history.title} text={s.v.length > 0 ? fill(t.history.intro, { year: yearOf(s.start) }) : undefined} />
    <div className="wrap">
      <HistoryView key={station.slug} lang={lang} slug={station.slug} flood={station.flood} />
      {s.v.length > 0 && <section><h2>{fill(t.heat.title, { n: yearOf(lastDay(s)) - yearOf(s.start) + 1 })}</h2><HeatMap key={station.slug} lang={lang} slug={station.slug} /></section>}
    </div>
    </>
  );
}
