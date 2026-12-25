import Link from "next/link";
import { Encontro } from "@/components/Encontro";
import { MapView } from "@/components/MapView";
import { HeatMap } from "@/components/HeatMap";
import { ForecastChart } from "@/components/ForecastChart";
import { YearChart } from "@/components/YearChart";
import { JsonLd, website } from "@/components/JsonLd";
import { fill } from "@/i18n/format";
import { today } from "@/lib/analysis";
import { getAll, getLatestReadings, getForecast } from "@/lib/data";
import { meta, pageLang } from "@/lib/page";
import { at, isoDay, lastDay, yearOf } from "@/lib/series";
import { lastOfAll, mapStation, yearData } from "@/lib/view";

export const revalidate = 900;
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, t } = await pageLang(params);
  const m = meta(`/${lang}`, t.seo.home.title, t.seo.home.text);
  return { ...m, title: { absolute: `${t.seo.home.title} | ${t.title}` } };
}

export default async function Home({ params }: P) {
  const { lang, t, f } = await pageLang(params);
  const [all, readings] = await Promise.all([getAll(), getLatestReadings()]);
  const main = all.slice(0, 2).map(({ station, series }) => {
    const now = today(series);
    const r = readings[station.code];
    // O dia da série segue o horário de Brasília, como na ANA; na tela vale o de Manaus.
    const sameDay = now && r && new Date(Date.parse(r.at) - 3 * 3_600_000).toISOString().slice(0, 10) === isoDay(now.day);
    return { station, series, now, read: sameDay ? { day: Math.floor((Date.parse(r.at) - 4 * 3_600_000) / 86_400_000), time: f.time(r.at) } : undefined };
  });
  const withData = main.filter((m) => m.now);
  const next = await Promise.all(withData.map(async (m) => ({ ...m, fc: await getForecast(m.station) })));
  const end = lastOfAll(all);
  return (
    <>
      <JsonLd data={website(lang)} />
      <Encontro t={t} f={f} sides={[main[0], main[1]]} />
      <div className="wrap wrap-home">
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
              {next.map(({ station, series, fc }) => fc && (
                <div key={station.slug} className={`next next-${station.river}`}>
                  <h3>{t.river[station.river]}, {station.name}</h3>
                  <p>{fill(t.home.nextText, { a: f.m(fc.points[6].cm), b: f.m(fc.points[29].cm), lo: f.m(fc.points[29].lo), hi: f.m(fc.points[29].hi) })}</p>
                  <ForecastChart small lang={lang} title={`${t.home.nextTitle}: ${station.name}`} day={fc.day} past={Array.from({ length: 30 }, (_, i) => at(series, fc.day - 29 + i))} points={fc.points.map(({ h, cm, lo, hi, lo50, hi50 }) => ({ h, cm, lo, hi, lo50, hi50 }))} />
                  <Link href={`/${lang}/previsao/${station.slug}`}>{t.home.seeForecast}</Link>
                </div>
              ))}
            </div>
          </section>
        )}
        <section className="cta-alerts">
          <div><h2>{t.alerts.homeT}</h2><p>{t.alerts.intro}</p></div>
          <Link className="btn" href={`/${lang}/alertas`}>{t.alerts.homeCta}</Link>
        </section>
        <section>
          <h2>{t.home.basinTitle}</h2>
          <p className="lead">{t.home.basinText}</p>
          <MapView lang={lang} end={end} stations={all.map((x) => mapStation(x.station, x.series, end))} />
          <p className="more"><Link className="btn" href={`/${lang}/mapa`}>{t.home.openMap}</Link></p>
        </section>
        {main[0].now && (
          <section>
            <h2>{fill(t.heat.title, { n: yearOf(lastDay(main[0].series)) - yearOf(main[0].series.start) + 1 })}</h2>
            <p className="sub">{main[0].station.name}, {t.river.negro}</p>
            <HeatMap lang={lang} slug="manaus" />
            <p className="more"><Link className="btn" href={`/${lang}/estatisticas/manaus`}>{t.nav.stats}</Link></p>
          </section>
        )}
      </div>
    </>
  );
}
