import { PageHead } from "@/components/PageHead";
import { getStationSummaries } from "@/lib/data";
import { meta, pageLang } from "@/lib/page";
import { STATIONS } from "@/lib/stations";

export const revalidate = 900;
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, t } = await pageLang(params);
  return meta(`/${lang}/sobre`, t.nav.about, t.description);
}
export default async function Page({ params }: P) {
  const { t, f } = await pageLang(params);
  const a = t.about;
  const summaries = await getStationSummaries();
  const flood = STATIONS.filter((s) => s.flood);
  return (
    <>
    <PageHead title={a.title} />
    <div className="wrap prose facts">
      {([[a.sourceT, a.source], [a.cotaT, a.cota], [a.dailyT, a.daily], [a.freshT, a.fresh], [a.mapT, a.map], [a.limitsT, a.limits], [a.nameT, a.name]] as const).map(([h, p]) => <section key={h}><h2>{h}</h2><p>{p}</p></section>)}
      <section><h2>{a.floodT}</h2>
        <div className="table-scroll"><table><thead><tr><th scope="col">{t.station}</th><th scope="col">{t.flood.flood}</th><th scope="col">{t.flood.severe}</th></tr></thead>
          <tbody>{flood.map((s) => <tr key={s.slug}><th scope="row">{s.name}</th><td>{f.m(s.flood!)}</td><td>{f.m(s.severeFlood!)}</td></tr>)}</tbody></table></div></section>
      <section><h2>{a.apiT}</h2>
        <div>
          <p>{a.api}</p>
          <ul className="plain api-list">
            <li><a href="/api/v1/stations"><code>GET /api/v1/stations</code></a></li>
            <li><a href="/api/v1/forecast/manaus"><code>GET /api/v1/forecast/manaus</code></a></li>
            <li><a href="/api/v1/forecast/itacoatiara"><code>GET /api/v1/forecast/itacoatiara</code></a></li>
          </ul>
        </div>
      </section>
      <section><h2>{a.statusT}</h2>
        <div className="table-scroll fit"><table><thead><tr><th scope="col">{t.station}</th><th scope="col" className="wide">ANA</th><th scope="col">{a.firstDay}</th><th scope="col">{a.lastDay}</th><th scope="col">{a.days}</th></tr></thead>
          <tbody>{STATIONS.map((s) => {
            const sum = summaries.get(s.code);
            return <tr key={s.slug}><th scope="row">{s.name}<span className="sub only-small">ANA {s.code}</span></th><td className="wide">{s.code}</td>{sum && sum.first !== null && sum.last !== null ? <><td>{f.short(sum.first)}</td><td>{f.short(sum.last)}</td><td>{f.n(sum.days)}</td></> : <td colSpan={3}>{t.map.nodata}</td>}</tr>;
          })}</tbody></table></div></section>
    </div>
    </>
  );
}
