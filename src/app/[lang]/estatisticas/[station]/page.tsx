import { RangeBars } from "@/components/RangeBars";
import { StationNav } from "@/components/StationNav";
import { fill } from "@/i18n/format";
import { monthly, timing, yearly, type YearStat } from "@/lib/analysis";
import { getSeries } from "@/lib/data";
import { meta, pageStation } from "@/lib/page";

export const revalidate = 900;
export const generateStaticParams = () => [];
type P = { params: Promise<{ lang: string; station: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, t, station } = await pageStation(params);
  return meta(`/${lang}/estatisticas/${station.slug}`, `${t.nav.stats}, ${station.name}`, t.description);
}
export default async function Page({ params }: P) {
  const { lang, t, f, station } = await pageStation(params);
  const c = t.stats;
  const s = await getSeries(station.code);
  const ys = yearly(s);
  const head = <div className="head"><div><h1>{c.title}</h1><p className="lead">{station.name}, {t.river[station.river]}</p></div><StationNav lang={lang} section="estatisticas" slug={station.slug} /></div>;
  if (!ys.length) return <div className="wrap">{head}<p className="note">{t.noData}</p></div>;
  const full = ys.filter((y) => y.complete);
  const amp = full.length ? full.reduce((a, y) => a + y.max - y.min, 0) / full.length : null;
  const over = station.flood ? ys.filter((y) => y.max >= station.flood!) : null;
  const mo = monthly(s);
  const tm = timing(ys);
  const top = Math.max(1, ...tm.peak, ...tm.low);
  const rank = (title: string, list: YearStat[], k: "max" | "min") => (
    <div><h2>{title}</h2><table><thead><tr><th scope="col">{c.rank}</th><th scope="col">{c.year}</th><th scope="col">{c.level}</th><th scope="col">{c.date}</th></tr></thead>
      <tbody>{list.slice(0, 10).map((y, i) => <tr key={y.year}><td>{i + 1}</td><th scope="row">{y.year}</th><td>{f.m(y[k])}</td><td>{f.dayMonth(k === "max" ? y.maxDay : y.minDay)}</td></tr>)}</tbody></table></div>
  );
  return (
    <div className="wrap">
      {head}
      <dl className="facts">
        <div><dt>{c.yearsMeasured}</dt><dd>{f.n(ys.length)}</dd><dd className="sub">{ys[0].year} – {ys[ys.length - 1].year}</dd></div>
        {amp !== null && <div><dt>{c.amplitude}</dt><dd>{f.m(amp)}</dd></div>}
        {over && <div><dt>{c.overFlood}</dt><dd>{fill(c.overFloodText, { n: over.length, t: ys.length })}</dd><dd className="sub">{fill(c.since2000, { n: over.filter((y) => y.year >= 2000).length })}. {t.flood.flood}: {f.m(station.flood!)}</dd></div>}
      </dl>
      <section><h2>{c.yearsTitle}</h2><p className="lead">{c.yearsText}</p>
        <RangeBars label={c.yearsTitle} unit={t.chart.meters} height={340} ref_={station.flood ? { y: station.flood, label: `${t.flood.flood} ${f.m(station.flood)}` } : undefined}
          bars={ys.map((y) => ({ key: String(y.year), tick: y.year % 10 === 0 || ys.length < 25 ? String(y.year) : undefined, lo: y.min, hi: y.max, light: !y.complete, title: String(y.year), tip: [`${t.chart.max}: ${f.m(y.max)}, ${f.dayMon(y.maxDay)}`, `${t.chart.min}: ${f.m(y.min)}, ${f.dayMon(y.minDay)}`] }))} /></section>
      <section className="duo">{rank(c.floods, [...ys].sort((a, b) => b.max - a.max), "max")}{rank(c.droughts, [...ys].filter((y) => y.complete || y.days > 200).sort((a, b) => a.min - b.min), "min")}</section>
      <section><h2>{c.monthsTitle}</h2><p className="lead">{c.monthsText}</p>
        <RangeBars label={c.monthsTitle} unit={t.chart.meters} height={300}
          bars={mo.map((m, i) => ({ key: String(i), tick: f.month(i), lo: m.min, hi: m.max, mean: m.mean, title: f.month(i), tip: [`${t.chart.mean}: ${f.m(m.mean)}`, `${t.chart.max}: ${f.m(m.max)}`, `${t.chart.min}: ${f.m(m.min)}`] })).filter((m) => Number.isFinite(m.lo))} /></section>
      <section><h2>{c.timingTitle}</h2><p className="lead">{c.timingText}</p>
        <div className="table-scroll"><table className="timing"><thead><tr><td />{mo.map((_, i) => <th scope="col" key={i}>{f.month(i)}</th>)}</tr></thead>
          <tbody>{([[c.peaks, tm.peak, "p"], [c.lows, tm.low, "l"]] as const).map(([label, arr, k]) => (
            <tr key={k}><th scope="row">{label}</th>{arr.map((n: number, i: number) => <td key={i}><i className={`t-${k}`} style={{ height: `${(n / top) * 72}px` }} />{n || ""}</td>)}</tr>))}</tbody></table></div></section>
    </div>
  );
}
