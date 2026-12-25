import { PageHead } from "@/components/PageHead";
import { getAll } from "@/lib/data";
import { meta, pageLang } from "@/lib/page";
import { lastDay } from "@/lib/series";

export const revalidate = 900;
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, t } = await pageLang(params);
  return meta(`/${lang}/sobre`, t.nav.about, t.description);
}
export default async function Page({ params }: P) {
  const { t, f } = await pageLang(params);
  const a = t.about;
  const all = await getAll();
  const flood = all.filter((x) => x.station.flood);
  return (
    <>
    <PageHead title={a.title} />
    <div className="wrap prose">
      {([[a.sourceT, a.source], [a.cotaT, a.cota], [a.dailyT, a.daily], [a.freshT, a.fresh], [a.mapT, a.map], [a.limitsT, a.limits]] as const).map(([h, p]) => <section key={h}><h2>{h}</h2><p>{p}</p></section>)}
      <section><h2>{a.floodT}</h2><p>{a.floodText}</p>
        <div className="table-scroll"><table><thead><tr><th scope="col">{t.station}</th><th scope="col">{t.flood.flood}</th><th scope="col">{t.flood.severe}</th></tr></thead>
          <tbody>{flood.map(({ station: s }) => <tr key={s.slug}><th scope="row">{s.name}</th><td>{f.m(s.flood!)}</td><td>{f.m(s.severeFlood!)}</td></tr>)}</tbody></table></div></section>
      <section><h2>{a.statusT}</h2>
        <div className="table-scroll fit"><table><thead><tr><th scope="col">{t.station}</th><th scope="col" className="wide">ANA</th><th scope="col">{a.firstDay}</th><th scope="col">{a.lastDay}</th><th scope="col">{a.days}</th></tr></thead>
          <tbody>{all.map(({ station: s, series }) => <tr key={s.slug}><th scope="row">{s.name}<span className="sub only-small">ANA {s.code}</span></th><td className="wide">{s.code}</td>{series.v.length ? <><td>{f.short(series.start)}</td><td>{f.short(lastDay(series))}</td><td>{f.n(series.v.filter((x) => x !== null).length)}</td></> : <td colSpan={3}>{t.map.nodata}</td>}</tr>)}</tbody></table></div></section>
      <section><h2>{a.nameT}</h2><p>{a.name}</p></section>
    </div>
    </>
  );
}
