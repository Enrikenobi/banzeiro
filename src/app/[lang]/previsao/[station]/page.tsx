import { AnalogChart, ForecastChart } from "@/components/ForecastChart";
import { BulletinShare } from "@/components/BulletinShare";
import { OutlookPlot } from "@/components/OutlookPlot";
import { StationHead } from "@/components/PageHead";
import { ScenarioTool } from "@/components/ScenarioTool";
import { Tex, texNum } from "@/components/Tex";
import { fill } from "@/i18n/format";
import { droughtLimit } from "@/lib/alerts";
import { HORIZON, similarYears, today } from "@/lib/analysis";
import { getForecast, getOutlook, getSeries } from "@/lib/data";
import { daysSince } from "@/lib/late";
import { getRecord } from "@/lib/record";
import { pageStation, stationMeta } from "@/lib/page";
import { historicalTrajectories } from "@/lib/scenarios";
import { at, lastDay, near, yearOf } from "@/lib/series";
import { SITE } from "@/lib/site";

export const revalidate = 900;
export const generateStaticParams = () => [];
type P = { params: Promise<{ lang: string; station: string }> };
export async function generateMetadata({ params }: P) {
  return stationMeta("previsao", await pageStation(params));
}
export default async function Page({ params }: P) {
  const { lang, t, f, station } = await pageStation(params);
  const c = t.forecast;
  const sPromise = getSeries(station.code);
  const [s, fc, ol, rec] = await Promise.all([sPromise, getForecast(station), getOutlook(station), getRecord(station.code, sPromise)]);
  const sim = similarYears(s);
  const now = today(s);
  const drought = droughtLimit(s);
  const head = <StationHead {...{ lang, t, f, station }} series={s} section="previsao" title={c.title} text={c.intro} />;
  if (station.dammed) return <>{head}<div className="wrap"><p className="note">{t.dammed}</p></div></>;
  if (s.v.length && daysSince(lastDay(s)) > HORIZON) return <>{head}<div className="wrap"><p className="note" role="note">{fill(t.stale, { date: f.long(lastDay(s)) })} {station.manual && t.manual}</p></div></>;
  // A conta pede as cotas de 7 e de 20 dias antes: depois de uma falha da estação, a previsão volta sozinha.
  if (!fc) return <>{head}<div className="wrap"><p className="note">{!s.v.length ? t.noData : near(s, lastDay(s) - 7, 1) === null || near(s, lastDay(s) - 20, 3) === null ? t.gapRecent : t.notEnough}</p></div></>;
  // Com a última leitura há mais de 30 dias, todos os prazos da previsão já passaram.
  const curves = historicalTrajectories(s, fc.day);
  const old = daysSince(fc.day) > 10;
  const p = (h: number) => fc.points[h - 1];
  const past = Array.from({ length: 60 }, (_, i) => at(s, fc.day - 59 + i));
  const num = (x: number) => f.n(x, 2);
  const m = (cm: number) => texNum(num(cm / 100));
  /** Parcela com sinal, em metros, para somar na fórmula. */
  const term = (cm: number) => `${Math.round(cm) < 0 ? "-" : "+"}${texNum(num(Math.abs(cm) / 100))}`;
  const short = [7, 15, 30];
  return (
    <>
    {head}
    <div className="wrap">
      {old && <p className="note" role="note">{fill(t.stale, { date: f.long(lastDay(s)) })}</p>}
      <div className="fore">
      <dl className="ahead">{[7, 15, 30].map((h) => {
        const diff = p(h).cm - fc.cm;
        const dir = Math.abs(diff) < 2 ? "flat" : diff > 0 ? "up" : "down";
        return <div key={h}><dt>{fill(c.in, { n: h })}</dt><dd>{f.m(p(h).cm)}</dd><dd className={`ahead-diff ahead-${dir}`}>{f.signed(diff)}</dd><dd className="sub">{fill(c.range, { lo: f.mNum(p(h).lo), hi: f.m(p(h).hi) })}</dd></div>;
      })}</dl>
      <div className="fore-chart">
      <ForecastChart lang={lang} river={station.river} day={fc.day} past={past} points={fc.points} flood={station.flood} />
      <p className="sub">{c.bandsNote}</p>
      </div></div>
      <p className="note only-small">{c.intro}</p>
      <ScenarioTool
        lang={lang}
        day={fc.day}
        baseCm={fc.cm}
        points={fc.points.map(({ h, cm, lo, hi }) => ({ h, cm, lo, hi }))}
        curves={curves}
        flood={station.flood}
        severeFlood={station.severeFlood}
        drought={drought}
      />
      <BulletinShare
        input={{
          lang,
          slug: station.slug,
          name: station.name,
          river: station.river,
          day: fc.day,
          cm: fc.cm,
          d7: now?.d7 ?? null,
          vsMean: now ? now.cm - now.dateMean : null,
          flood: station.flood,
          drought,
          fc7: p(7).cm,
          fc15: p(15).cm,
          fc30: { cm: p(30).cm, lo: p(30).lo, hi: p(30).hi },
          url: `${SITE}/${lang}/previsao/${station.slug}`,
        }}
      />
      {ol && (
        <section className="big"><h2>{fill(ol.kind === "peak" ? c.peakTitle : c.lowTitle, { y: ol.year })}</h2>
          <p className="lead">{fill(ol.kind === "peak" ? c.peakText : c.lowText, { v: f.m(ol.cm), lo: f.m(ol.lo), hi: f.m(ol.hi) })} {ol.r2 < 0.3 && c.weak}</p>
          <OutlookPlot lang={lang} river={station.river} o={{ kind: ol.kind, year: ol.year, cm: ol.cm, lo: ol.lo, hi: ol.hi, pairs: ol.pairs }} />
          <p className="note">{fill(c.outlookHow, { a: ol.pairs[0].year, e: f.diff(ol.mae), b: f.diff(ol.naive) })}</p>
          <details className="calc"><summary>{c.seeMath}</summary>
            <p>{(station.upstream?.length ?? 0) > 0 && (ol.inputs.some((u, i) => i && u.station) ? c.outlookUp : c.outlookOwn)} {ol.inputs.some((u) => !u.station) && c.outlookOni}</p>
          <Tex block>{String.raw`\begin{aligned}\hat{y} &= a + \sum_{i=1}^{${ol.inputs.length}} b_i\,x_i \\ &= ${m(ol.a)} ${ol.inputs.map((u, i) => `${i && i % 2 === 0 ? "\\\\ &\\quad " : ""}${u.b < 0 ? "-" : "+"} ${texNum(f.n(Math.abs(u.station ? u.b : u.b / 100), 3))} \\cdot ${u.station ? m(u.value) : u.value < 0 ? `(${texNum(num(u.value))})` : texNum(num(u.value))}`).join(" ")} \\ &\approx ${m(ol.a + ol.inputs.reduce((t, u) => t + u.b * u.value, 0))}\ \text{m}\end{aligned}`}</Tex>
          <dl className="symbols">{ol.inputs.map((u, i) => <div key={i}><dt><Tex>{`x_{${i + 1}}`}</Tex></dt><dd>{u.station ? `${u.station.name}, ${f.m(u.value)} (${f.dayMon(u.day)})` : `${c.oni}, ${num(u.value)}\u00a0°C (${f.monYear(u.day)})`}</dd></div>)}</dl></details></section>
      )}
      {rec && (
        <section className="record"><h2>{c.recT}</h2>
          <p className="lead">{fill(c.recSince, { a: f.long(rec.since) })} {!rec.scores.length && fill(c.recFirst, { b: f.long(rec.since + 2) })}</p>
          {rec.scores.length > 0 && <div className="table-scroll fit"><table><thead><tr>{[c.horizon, c.recDays, c.err, c.naive, c.recIn].map((x) => <th scope="col" key={x}>{x}</th>)}</tr></thead>
            <tbody>{rec.scores.map((r) => <tr key={r.h}><th scope="row">{r.h === 1 ? c.in1 : fill(c.in, { n: r.h })}</th><td>{f.n(r.n)}</td><td>{f.diff(r.err)}</td><td>{f.diff(r.naive)}</td><td>{fill(c.recOf, { n: r.inside, t: r.n })}</td></tr>)}</tbody></table></div>}
        </section>
      )}
      <section className="how"><h2>{c.howTitle}</h2>
        <ol>
          <li><details><summary><h3>{c.s1}</h3></summary><p>{fc.inputs.length > 1 ? c.s1t : c.s1o}</p>
            <div className="table-scroll stack"><table><thead><tr>{[c.station, c.read, c.level, c.c7, c.c20].map((x) => <th scope="col" key={x}>{x}</th>)}</tr></thead>
              <tbody>{fc.inputs.map(({ station: u, day, values: [a, b, d] }) => <tr key={u.slug}><th scope="row">{u.name}</th><td data-l={c.read}>{f.dayMon(day)}</td><td data-l={c.level}>{f.m(a)}</td><td data-l={c.c7}>{f.signed(b)}</td><td data-l={c.c20}>{f.signed(d)}</td></tr>)}</tbody></table></div></details></li>
          <li><details><summary><h3>{c.s2}</h3></summary><p>{fill(c.s2t, { n: fc.years, a: fc.from })}</p>
            <Tex block>{String.raw`\hat{c}_{t+h} = c_t + \alpha_h + \sum_{i=1}^{${fc.inputs.length}} \sum_{j=1}^{3} \beta_{hij}\,\frac{x_{ij} - \mu_{ij}}{\sigma_{ij}}`}</Tex>
            <dl className="symbols">{[String.raw`\hat{c}_{t+h}`, "c_t", String.raw`\alpha_h`, "x_{ij}", String.raw`\mu_{ij},\ \sigma_{ij}`, String.raw`\beta_{hij}`].map((x, i) => <div key={x}><dt><Tex>{x}</Tex></dt><dd>{c.symbols[i]}</dd></div>)}</dl>
            <p>{c.fitT}</p>
            <Tex block>{String.raw`\min_{\alpha,\,\beta}\ \sum_{k=1}^{N} \left( c_{k+h} - \hat{c}_{k+h} \right)^2 + \lambda N \sum_{i,\,j} \beta_{hij}^{\,2}`}</Tex></details></li>
          <li><details><summary><h3>{c.s3}</h3></summary><p>{c.s3t}</p>
            <div className="table-scroll fit"><table className="sum"><thead><tr><td />{short.map((h) => <th scope="col" key={h}>{fill(c.in, { n: h })}</th>)}</tr></thead>
              <tbody>
                <tr><th scope="row">{c.base}</th>{short.map((h) => <td key={h}>{f.signed(fc.base[h - 1])}</td>)}</tr>
                {fc.inputs.map((u) => <tr key={u.station.slug}><th scope="row">{u.station.name}</th>{short.map((h) => <td key={h}>{f.signed(u.effect[h - 1])}</td>)}</tr>)}
                <tr className="total"><th scope="row">{c.total}</th>{short.map((h) => <td key={h}>{f.signed(p(h).cm - fc.cm)}</td>)}</tr>
              </tbody></table></div>
            <p>{c.example}:</p>
            <Tex block>{String.raw`\begin{aligned}\hat{c}_{t+7} &= ${m(fc.cm)} ${term(fc.base[6])} ${fc.inputs.map((u, i) => `${i && i % 3 === 0 ? "\\\\ &\\quad " : ""}${term(u.effect[6])}`).join(" ")} \\ &\approx ${m(p(7).cm)}\ \text{m}\end{aligned}`}</Tex></details></li>
          <li><details><summary><h3>{c.s4}</h3></summary><p>{fill(c.s4t, { n: fc.tests })} {fill(c.better, { a: f.diff(p(7).mae), b: f.diff(p(7).naive) })}</p>
            <Tex block>{String.raw`\begin{gathered}e_k = c_{k+h} - \hat{c}_{k+h} \qquad \bar{e}_h = \frac{1}{N} \sum_{k=1}^{N} \left| e_k \right| \\[4pt] \left[\ \hat{c}_{t+h} + Q_{10\%}(e),\ \ \hat{c}_{t+h} + Q_{90\%}(e)\ \right]\end{gathered}`}</Tex>
            <div className="table-scroll fit"><table><thead><tr><th scope="col">{c.horizon}</th><th scope="col">{c.err}</th><th scope="col">{c.naive}</th><th scope="col">{t.chart.likely}</th></tr></thead>
              <tbody>{[1, 3, 7, 15, 30].map((h) => <tr key={h}><th scope="row">{h === 1 ? c.in1 : fill(c.in, { n: h })}</th><td>{f.diff(p(h).mae)}</td><td>{f.diff(p(h).naive)}</td><td>{f.m(p(h).lo)} – {f.m(p(h).hi)}</td></tr>)}</tbody></table></div></details></li>
        </ol></section>
      {sim && (
        <section><h2>{c.simT}</h2><p className="lead">{c.simText}</p>
          <AnalogChart lang={lang} river={station.river} analogs={sim.analogs.map(({ year, change, weight }) => ({ year, change, weight }))} />
          <details className="calc"><summary>{c.simSee}</summary>
            <Tex block>{String.raw`\begin{gathered}d_a = \sqrt{\sum_{j=1}^{3} \left( \frac{x_j - x_{aj}}{\sigma_j} \right)^{2}} \\[6pt] w_a = \frac{(d_a + ${texNum(num(0.25))})^{-1}}{\sum_{b} (d_b + ${texNum(num(0.25))})^{-1}}\end{gathered}`}</Tex>
            <div className="table-scroll stack"><table><thead><tr>{[c.analog, c.refDay, c.level, c.c7, c.c30, c.dist, c.weight, c.after7, c.after30].map((x) => <th scope="col" key={x}>{x}</th>)}</tr></thead>
              <tbody>
                <tr><th scope="row">{c.now}</th><td data-l={c.refDay}>{f.dayMon(sim.day)}</td><td data-l={c.level}>{f.m(sim.features[0])}</td><td data-l={c.c7}>{f.signed(sim.features[1])}</td><td data-l={c.c30}>{f.signed(sim.features[2])}</td><td /><td /><td /><td /></tr>
                <tr><th scope="row">{c.typical}</th><td />{sim.scale.map((x, i) => <td key={i} data-l={[c.level, c.c7, c.c30][i]}>{f.diff(x)}</td>)}<td /><td /><td /><td /></tr>
                {sim.analogs.map((a) => <tr key={a.year}><th scope="row">{a.year}</th><td data-l={c.refDay}>{f.dayMon(a.day)}{yearOf(a.day) !== a.year ? ` ${yearOf(a.day)}` : ""}</td><td data-l={c.level}>{f.m(a.features[0])}</td><td data-l={c.c7}>{f.signed(a.features[1])}</td><td data-l={c.c30}>{f.signed(a.features[2])}</td><td data-l={c.dist}>{num(a.distance)}</td><td data-l={c.weight}>{f.pct(a.weight)}</td><td data-l={c.after7}>{f.signed(a.change[6])}</td><td data-l={c.after30}>{f.signed(a.change[29])}</td></tr>)}
              </tbody></table></div></details></section>
      )}
    </div>
    </>
  );
}
