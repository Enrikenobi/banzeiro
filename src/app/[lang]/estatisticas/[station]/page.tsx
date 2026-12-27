import { ExtremesChart } from "@/components/ExtremesChart";
import { RangeBars } from "@/components/RangeBars";
import { StationHead } from "@/components/PageHead";
import { RIVER } from "@/components/ticks";
import { fill } from "@/i18n/format";
import { monthly, timing, yearly, type YearStat } from "@/lib/analysis";
import { getSeries } from "@/lib/data";
import { pageStation, stationMeta } from "@/lib/page";

export const revalidate = 900;
export const generateStaticParams = () => [];
type P = { params: Promise<{ lang: string; station: string }> };
export async function generateMetadata({ params }: P) {
  return stationMeta("estatisticas", await pageStation(params));
}
export default async function Page({ params }: P) {
  const { lang, t, f, station } = await pageStation(params);
  const c = t.stats;
  const s = await getSeries(station.code);
  const ys = yearly(s);
  const head = <StationHead {...{ lang, t, f, station }} series={s} section="estatisticas" title={c.title} />;
  if (!ys.length) return <>{head}<div className="wrap"><p className="note">{t.noData}</p></div></>;
  const full = ys.filter((y) => y.complete);
  const amp = full.length ? full.reduce((a, y) => a + y.max - y.min, 0) / full.length : null;
  const over = station.flood ? ys.filter((y) => y.max >= station.flood!) : null;
  const mo = monthly(s);
  const tm = timing(ys);
  const top = Math.max(1, ...tm.peak, ...tm.low);
  const high = ys.reduce((a, b) => (b.max > a.max ? b : a)), low = ys.reduce((a, b) => (b.min < a.min ? b : a));
  // Um ano incompleto só entra se tiver um dos recordes: o pico ou a mínima dele pode ter ficado sem medição.
  const shown = ys.filter((y) => y.complete || y === high || y === low).map(({ year, max, min }) => ({ year, max, min }));
  const rank = (title: string, list: YearStat[], k: "max" | "min") => (
    <div><h2>{title}</h2><table className="rank"><thead><tr><th scope="col">{c.rank}</th><th scope="col">{c.year}</th><th scope="col">{c.level}</th><th scope="col">{c.date}</th></tr></thead>
      <tbody>{list.slice(0, 10).map((y, i) => <tr key={y.year}><td>{i + 1}</td><th scope="row">{y.year}</th><td>{f.m(y[k])}</td><td>{f.dayMonth(k === "max" ? y.maxDay : y.minDay)}</td></tr>)}</tbody></table></div>
  );
  return (
    <>
    {head}
    <div className="wrap">
      <section><h2>{c.yearsTitle}</h2><p className="sub">{c.yearsText}</p>
        {shown.length > 1 && <ExtremesChart lang={lang} river={station.river} years={shown} high={high} low={low} flood={station.flood} />}</section>
      <dl className="lines lines-row">
        <div><dt>{c.yearsMeasured}</dt><dd>{f.n(ys.length)}</dd><dd className="sub">{ys[0].year} – {ys[ys.length - 1].year}</dd></div>
        {amp !== null && <div><dt>{c.amplitude}</dt><dd>{f.m(amp)}</dd></div>}
        {over && <div><dt>{c.overFlood}</dt><dd>{fill(c.overFloodText, { n: over.length, t: ys.length })}</dd><dd className="sub">{fill(c.since2000, { n: over.filter((y) => y.year >= 2000).length })}. {t.flood.flood}: {f.m(station.flood!)}</dd></div>}
      </dl>
      <section className="duo">{rank(c.floods, [...ys].sort((a, b) => b.max - a.max), "max")}{rank(c.droughts, [...ys].filter((y) => y.complete || y.days > 200).sort((a, b) => a.min - b.min), "min")}</section>
      <div className="pair">
      <section><h2>{c.monthsTitle}</h2>
        <RangeBars label={c.monthsTitle} unit={t.chart.meters} height={260} color={RIVER[station.river]}
          bars={mo.map((m, i) => ({ key: String(i), tick: f.month(i), lo: m.min, hi: m.max, mean: m.mean, title: f.month(i), tip: [`${t.chart.mean}: ${f.m(m.mean)}`, `${t.chart.max}: ${f.m(m.max)}`, `${t.chart.min}: ${f.m(m.min)}`] })).filter((m) => Number.isFinite(m.lo))} /></section>
      <section><h2>{c.timingTitle}</h2>
        <div className="turn" style={{ "--n": top } as React.CSSProperties}>
          <p className="turn-l turn-p">{c.peaks}</p>
          <ol className="turn-g">{mo.map((_, i) => (
            <li key={i}>
              <span className="turn-up"><b>{tm.peak[i] || ""}</b><i style={{ height: `${(tm.peak[i] / top) * 100}%` }} /></span>
              <span className="turn-m">{f.month(i)}</span>
              <span className="turn-down"><i style={{ height: `${(tm.low[i] / top) * 100}%` }} /><b>{tm.low[i] || ""}</b></span>
            </li>))}</ol>
          <p className="turn-l turn-s">{c.lows}</p>
        </div></section>
      </div>
    </div>
    </>
  );
}
