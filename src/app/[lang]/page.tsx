import Link from "next/link";
import { Encontro } from "@/components/Encontro";
import { MapView } from "@/components/MapView";
import { StationTable } from "@/components/StationTable";
import { YearChart } from "@/components/YearChart";
import { fill } from "@/i18n/format";
import { forecast, today } from "@/lib/analysis";
import { getAll, getLatestReadings } from "@/lib/data";
import { meta, pageLang } from "@/lib/page";
import { isoDay } from "@/lib/series";
import { mapStation, yearData } from "@/lib/view";

export const revalidate = 900;
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, t } = await pageLang(params);
  return { ...meta(`/${lang}`, "", t.description), title: { absolute: `${t.title}: ${t.tagline}` } };
}

export default async function Home({ params }: P) {
  const { lang, t, f } = await pageLang(params);
  const [all, readings] = await Promise.all([getAll(), getLatestReadings()]);
  const main = all.slice(0, 2).map(({ station, series }) => {
    const now = today(series);
    const r = readings[station.code];
    const sameDay = now && r && new Date(Date.parse(r.at) - 3 * 3_600_000).toISOString().slice(0, 10) === isoDay(now.day);
    return { station, series, now, time: sameDay ? f.time(r.at) : undefined };
  });
  const withData = main.filter((m) => m.now);
  const next = withData.map((m) => ({ ...m, fc: forecast(m.series) }));
  return (
    <>
      <Encontro t={t} f={f} sides={[main[0], main[1]]} />
      <div className="wrap">
        {withData.length > 0 && (
          <section>
            <h2>{t.home.yearTitle}</h2>
            <p className="lead">{t.home.yearText}</p>
            <ul className="ranks">{withData.map(({ station, now }) => <li key={station.slug}><b>{station.name}.</b> {fill(t.home.rankLow, { n: now!.lower, t: now!.yearsCompared })}</li>)}</ul>
            <YearChart lang={lang} data={withData.map((m) => yearData(m.station, m.series))} />
            <p className="more"><Link className="btn" href={`/${lang}/historico/manaus`}>{t.home.explore}</Link> <Link className="btn" href={`/${lang}/comparar/manaus`}>{t.home.compareCta}</Link></p>
          </section>
        )}
        {next.some((m) => m.fc) && (
          <section>
            <h2>{t.home.nextTitle}</h2>
            <div className="duo">
              {next.map(({ station, fc }) => fc && (
                <div key={station.slug} className={`next next-${station.river}`}>
                  <h3>{t.river[station.river]}, {station.name}</h3>
                  <p>{fill(t.home.nextText, { a: f.m(fc.points[6].cm), b: f.m(fc.points[29].cm), lo: f.m(fc.points[29].lo), hi: f.m(fc.points[29].hi) })}</p>
                  <Link href={`/${lang}/previsao/${station.slug}`}>{t.home.seeForecast}</Link>
                </div>
              ))}
            </div>
          </section>
        )}
        <section>
          <h2>{t.home.basinTitle}</h2>
          <p className="lead">{t.home.basinText}</p>
          <MapView lang={lang} stations={all.map((x) => mapStation(x.station, x.series))} />
          <StationTable lang={lang} t={t} f={f} rows={all.map((x) => ({ station: x.station, now: today(x.series) }))} />
        </section>
      </div>
    </>
  );
}
