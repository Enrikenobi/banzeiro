import { MapView } from "@/components/MapView";
import { StationTable } from "@/components/StationTable";
import { today } from "@/lib/analysis";
import { getAll } from "@/lib/data";
import { fill } from "@/i18n/format";
import { STATIONS } from "@/lib/stations";
import { todayBr } from "@/lib/late";
import { meta, pageLang } from "@/lib/page";
import { PageHead } from "@/components/PageHead";
import { lastOfAll, mapStation } from "@/lib/view";

export const revalidate = 900;
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, t } = await pageLang(params);
  return meta(`/${lang}/mapa`, t.seo.mapa.title, fill(t.seo.mapa.text, { n: STATIONS.length }));
}
export default async function Page({ params }: P) {
  const { lang, t, f } = await pageLang(params);
  const all = await getAll();
  const end = lastOfAll(all);
  return (
    <div className="page-map">
    <PageHead title={t.map.title} text={t.map.text} />
    <div className="wrap wrap-wide">
      <MapView lang={lang} end={end} todayDay={todayBr()} stations={all.map((x) => mapStation(x.station, x.series, end))} />
      <StationTable lang={lang} t={t} f={f} rows={all.map((x) => ({ station: x.station, now: today(x.series) }))} />
    </div>
    </div>
  );
}
