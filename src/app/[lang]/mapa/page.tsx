import { MapView } from "@/components/MapView";
import { StationTable } from "@/components/StationTable";
import { today } from "@/lib/analysis";
import { getAll } from "@/lib/data";
import { meta, pageLang } from "@/lib/page";
import { mapStation } from "@/lib/view";

export const revalidate = 900;
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, t } = await pageLang(params);
  return meta(`/${lang}/mapa`, t.nav.map, t.description);
}
export default async function Page({ params }: P) {
  const { lang, t, f } = await pageLang(params);
  const all = await getAll();
  return (
    <div className="wrap">
      <div className="head"><div><h1>{t.map.title}</h1><p className="lead">{t.map.text}</p></div></div>
      <MapView tall lang={lang} stations={all.map((x) => mapStation(x.station, x.series))} />
      <StationTable lang={lang} t={t} f={f} rows={all.map((x) => ({ station: x.station, now: today(x.series) }))} />
    </div>
  );
}
