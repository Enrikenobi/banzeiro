import { CitiesView, type CityLevel } from "@/components/CitiesView";
import { PageHead } from "@/components/PageHead";
import { fill } from "@/i18n/format";
import { today } from "@/lib/analysis";
import { getAll } from "@/lib/data";
import { BULLETIN, cityOf, counts, FEDERAL_TOTAL, OLD_DAYS } from "@/lib/emergency";
import { daysSince, todayBr } from "@/lib/late";
import { meta, pageLang } from "@/lib/page";
import { toDay } from "@/lib/series";

export const revalidate = 900;
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, t } = await pageLang(params);
  return meta(`/${lang}/cidades`, t.cities.seoTitle, t.cities.seoText);
}
export default async function Page({ params }: P) {
  const { lang, t, f } = await pageLang(params);
  const c = t.cities, n = counts(), day = toDay(BULLETIN.day), age = daysSince(day), tot = BULLETIN.totals;
  // Só a estação dentro da própria cidade: a cota de outro rio confundiria. A mais atual vale, se houver duas.
  const levels: Record<string, CityLevel> = {};
  for (const { station, series } of await getAll()) {
    const city = cityOf(station), now = today(series);
    if (city && now && !(levels[city]?.day >= now.day)) levels[city] = { station: station.slug, name: station.name, cm: now.cm, day: now.day, state: now.state };
  }
  return (
    <>
      <PageHead title={c.title} text={c.intro} />
      <div className="wrap wrap-wide">
        <div className="cities-sum">
          <p>{fill(c.summary, { e: f.n(n.emergency), a: f.n(n.alert) })}</p>
          <p className="sub"><span className={age >= OLD_DAYS ? "late" : undefined}>{fill(c.listOf, { date: f.long(day), n: f.n(age) })}</span> {fill(c.totals, { date: f.long(toDay(tot.day)), e: f.n(tot.emergency), a: f.n(tot.alert) })} <a href={tot.url}>{c.source}</a></p>
        </div>
        <CitiesView lang={lang} today={todayBr()} levels={levels} />
        <section className="help">
          <h2>{c.helpT}</h2>
          <p><a className="btn" href="tel:199">{c.call199}</a> <a className="btn btn-outline" href="tel:193">{c.call193}</a></p>
          <p className="sub">{c.help}</p>
        </section>
        <div className="prose facts">
          <section><h2>{c.meanT}</h2><div>{c.mean.map((x) => <p key={x}>{x}</p>)}</div></section>
          <section><h2>{c.twoT}</h2><div><p>{c.two}</p><p>{fill(c.federalTotal, { n: f.n(FEDERAL_TOTAL.n), date: f.long(toDay(FEDERAL_TOTAL.day)) })} <a href={FEDERAL_TOTAL.url}>{c.source}</a></p></div></section>
          <section><h2>{c.limitsT}</h2><div>{c.limits.map((x) => <p key={x}>{x}</p>)}</div></section>
        </div>
      </div>
    </>
  );
}
