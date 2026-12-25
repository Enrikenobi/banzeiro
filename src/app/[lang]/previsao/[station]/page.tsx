import { AnalogChart, ForecastChart } from "@/components/ForecastChart";
import { OutlookPlot } from "@/components/OutlookPlot";
import { StationHead } from "@/components/PageHead";
import { fill } from "@/i18n/format";
import { forecast, outlook } from "@/lib/analysis";
import { getSeries } from "@/lib/data";
import { meta, pageStation } from "@/lib/page";
import { at, lastDay, yearOf } from "@/lib/series";

export const revalidate = 900;
export const generateStaticParams = () => [];
type P = { params: Promise<{ lang: string; station: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, t, station } = await pageStation(params);
  return meta(`/${lang}/previsao/${station.slug}`, `${t.nav.forecast}, ${station.name}`, t.description);
}
export default async function Page({ params }: P) {
  const { lang, t, f, station } = await pageStation(params);
  const c = t.forecast;
  const s = await getSeries(station.code);
  const fc = forecast(s), ol = outlook(s);
  const head = <StationHead {...{ lang, t, f, station }} series={s} section="previsao" title={c.title} text={c.intro} />;
  if (!fc) return <>{head}<div className="wrap"><p className="note">{s.v.length ? t.notEnough : t.noData}</p></div></>;
  const old = Date.now() / 86_400_000 - fc.day > 10;
  const p = (h: number) => fc.points[h - 1];
  const past = Array.from({ length: 60 }, (_, i) => at(s, fc.day - 59 + i));
  const num = (x: number) => f.n(x, 2);
  const sum = fc.analogs.reduce((a, x) => a + x.weight * x.change[6], 0);
  return (
    <>
    {head}
    <div className="wrap">
      {old && <p className="note" role="note">{fill(t.stale, { date: f.long(lastDay(s)) })}</p>}
      <dl className="facts facts-big facts-3">{[7, 15, 30].map((h) => <div key={h}><dt>{fill(c.in, { n: h })}</dt><dd>{f.m(p(h).cm)}</dd><dd className="delta"><span className="wide">{fill(c.versus, { v: f.signed(p(h).cm - fc.cm) })}</span><span className="brief">{f.signed(p(h).cm - fc.cm)}</span></dd><dd className="sub">{fill(c.range, { lo: f.m(p(h).lo), hi: f.m(p(h).hi) })}</dd></div>)}</dl>
      <ForecastChart lang={lang} day={fc.day} past={past} points={fc.points} flood={station.flood} />
      {ol && (
        <section><h2>{fill(ol.kind === "peak" ? c.peakTitle : c.lowTitle, { y: ol.year })}</h2>
          <p className="lead">{fill(ol.kind === "peak" ? c.peakText : c.lowText, { v: f.m(ol.cm), lo: f.m(ol.lo), hi: f.m(ol.hi) })} {ol.r2 < 0.3 && c.weak}</p>
          <OutlookPlot lang={lang} o={ol} now={fc.cm} />
          <p className="note">{fill(c.outlookHow, { n: ol.n, a: f.m(ol.a), b: num(ol.b), r: f.pct(ol.r2) })}</p></section>
      )}
      <section className="how"><h2>{c.howTitle}</h2>
        <ol>
          <li><h3>{c.s1}</h3><p>{c.s1t}</p>
            <div className="table-scroll"><table><thead><tr><td /><th scope="col">{c.level}</th><th scope="col">{c.c7}</th><th scope="col">{c.c30}</th></tr></thead><tbody>
              <tr><th scope="row">{f.long(fc.day)}</th><td>{f.m(fc.features[0])}</td><td>{f.signed(fc.features[1])}</td><td>{f.signed(fc.features[2])}</td></tr>
              <tr><th scope="row">{c.typical}</th>{fc.scale.map((x, i) => <td key={i}>{f.diff(x)}</td>)}</tr></tbody></table></div></li>
          <li><h3>{c.s2}</h3><p>{c.s2t}</p>
            <p className="formula">d = √( ((Δ{c.level})/σ₁)² + ((Δ{c.c7})/σ₂)² + ((Δ{c.c30})/σ₃)² )</p>
            <div className="table-scroll"><table><thead><tr>{[c.analog, c.refDay, c.level, c.c7, c.c30, c.dist, c.weight, c.after7, c.after30].map((x) => <th scope="col" key={x}>{x}</th>)}</tr></thead>
              <tbody>{fc.analogs.map((a) => <tr key={a.year}><th scope="row">{a.year}</th><td>{f.dayMon(a.day)}{yearOf(a.day) !== a.year ? ` ${yearOf(a.day)}` : ""}</td><td>{f.m(a.features[0])}</td><td>{f.signed(a.features[1])}</td><td>{f.signed(a.features[2])}</td><td>{num(a.distance)}</td><td>{f.pct(a.weight)}</td><td>{f.signed(a.change[6])}</td><td>{f.signed(a.change[29])}</td></tr>)}</tbody></table></div></li>
          <li><h3>{c.s3}</h3><p>{c.s3t}</p><AnalogChart lang={lang} analogs={fc.analogs.map(({ year, change, weight }) => ({ year, change, weight }))} /><p className="formula">{c.example}: {f.m(fc.cm)} {sum < 0 ? "−" : "+"} {f.diff(sum)} = {f.m(p(7).cm)}</p></li>
          <li><h3>{c.s4}</h3><p>{fill(c.s4t, { n: fc.tests })} {fill(c.better, { a: f.diff(p(7).mae), b: f.diff(p(7).naive) })}</p>
            <div className="table-scroll"><table><thead><tr><th scope="col">{c.horizon}</th><th scope="col">{c.err}</th><th scope="col">{c.naive}</th><th scope="col">{t.chart.likely}</th></tr></thead>
              <tbody>{[1, 3, 7, 15, 30].map((h) => <tr key={h}><th scope="row">{h === 1 ? c.in1 : fill(c.in, { n: h })}</th><td>{f.diff(p(h).mae)}</td><td>{f.diff(p(h).naive)}</td><td>{f.m(p(h).lo)} – {f.m(p(h).hi)}</td></tr>)}</tbody></table></div></li>
        </ol></section>
    </div>
    </>
  );
}
