import Link from "next/link";
import { Encontro } from "@/components/Encontro";
import { WeatherDays } from "@/components/Weather";
import { YearChart } from "@/components/YearChart";
import { JsonLd, website } from "@/components/JsonLd";
import { fill } from "@/i18n/format";
import { today } from "@/lib/analysis";
import { getAll, getForecast, getLatestReadings, getSeries, getWeather } from "@/lib/data";
import { BULLETIN, counts, HOME_DAYS } from "@/lib/emergency";
import { daysSince } from "@/lib/late";
import { card, meta, pageLang } from "@/lib/page";
import { isoDay, toDay } from "@/lib/series";
import { MAIN_RIVERS, NEGRO, SOLIMOES, shortName, STATIONS, type Station } from "@/lib/stations";
import { yearData } from "@/lib/view";
import { byDay } from "@/lib/weather";

export const revalidate = 900;

/** Recorte do mapa em public/mapa/janela.webp: oeste, leste, norte e sul. */
const [W, E, N, S] = [-70.95, -54.5, 0.95, -5.75];
const mercator = (lat: number) => Math.asinh(Math.tan((lat * Math.PI) / 180));
const onWindow = ({ lat, lng }: Station) => ({ x: ((lng - W) / (E - W)) * 100, y: ((mercator(N) - mercator(lat)) / (mercator(N) - mercator(S))) * 100 });
/** Lado do nome, para não cobrir o vizinho, e as estações com nome também no celular. */
const SIDE: Record<string, string> = { manaus: "up", manacapuru: "left", careiro: "down", itacoatiara: "up", parintins: "down", obidos: "up-left", "fonte-boa": "up", itapeua: "down", tapuruquara: "down", barcelos: "up" };
const BIG = ["manaus", "tabatinga", "sao-gabriel", "obidos"];
/** A imagem não chega ao sul do estado: nela ficam só as estações das calhas principais. */
const ON_WINDOW = STATIONS.filter((s) => MAIN_RIVERS.includes(s.river));
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, t } = await pageLang(params);
  const m = meta(`/${lang}`, t.seo.home.title, t.seo.home.text, card(lang, "inicio", await getSeries(NEGRO.code)));
  return { ...m, title: { absolute: `${t.seo.home.title} | ${t.title}` } };
}

export default async function Home({ params }: P) {
  const { lang, t, f } = await pageLang(params);
  const [pair, readings, hours, fcNegro, fcSolimoes] = await Promise.all([
    getAll([NEGRO, SOLIMOES]),
    getLatestReadings(),
    getWeather(),
    getForecast(NEGRO),
    getForecast(SOLIMOES),
  ]);
  const forecasts = [fcNegro, fcSolimoes];
  const days = byDay(hours, Math.floor((Date.now() / 3_600_000 - 4) / 24), 5);
  const main = pair.map(({ station, series }, idx) => {
    const now = today(series);
    const r = readings[station.code];
    // O dia da série segue o horário de Brasília, como na ANA; na tela vale o de Manaus.
    const sameDay = now && r && new Date(Date.parse(r.at) - 3 * 3_600_000).toISOString().slice(0, 10) === isoDay(now.day);
    return { station, series, now, fc: forecasts[idx], read: sameDay ? { day: Math.floor((Date.parse(r.at) - 4 * 3_600_000) / 86_400_000), time: f.time(r.at) } : undefined };
  });
  const urgent = counts().emergency + counts().calamity, bulletin = toDay(BULLETIN.day);
  const next = main.filter((m) => m.now);
  return (
    <>
      <JsonLd data={website(lang)} />
      <Encontro lang={lang} t={t} f={f} sides={[main[0], main[1]]} hours={hours.slice(0, 72)} />
      <div className="deep" aria-hidden />
      <div className="wrap wrap-home">
        {urgent > 0 && daysSince(bulletin) <= HOME_DAYS && (
          <p className="home-cities"><i className="city-dot c-emergency" /><span>{fill(t.cities.home, { e: f.n(urgent), date: f.dayMonth(bulletin) })}. <Link href={`/${lang}/cidades`}>{t.cities.homeCta}</Link></span></p>
        )}
        {next.length > 0 && (
          <section>
            <h2>{t.home.yearTitle}</h2>
            <YearChart lang={lang} data={next.map((m) => yearData(m.station, m.series, m.now!, m.fc?.points ?? []))} />
          </section>
        )}
        {days.length > 2 && <WeatherDays lang={lang} days={days} />}
        <section className="to-map">
          <Link href={`/${lang}/mapa`} className="map-cta">
            <span className="window" aria-hidden>
              <img src="/mapa/janela.webp" width="1600" height="653" alt="" loading="lazy" />
              {ON_WINDOW.map((s) => { const p = onWindow(s); return <span key={s.slug} className={`spot spot-${SIDE[s.slug] ?? "right"} ${BIG.includes(s.slug) ? "" : "spot-small"}`} style={{ left: `${p.x}%`, top: `${p.y}%` }}><b>{shortName(s)}</b></span>; })}
            </span>
            <span className="map-cta-bar">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path d="M9 4L3 6.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <span>{fill(t.home.openMap, { n: STATIONS.length })}</span>
            </span>
          </Link>
        </section>
      </div>
    </>
  );
}
