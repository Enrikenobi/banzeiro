import Link from "next/link";
import type { Dict, Lang } from "@/i18n";
import { fill, type Fmt } from "@/i18n/format";
import { today, type Today } from "@/lib/analysis";
import { yearOf, type Series } from "@/lib/series";
import { RIVERS, shortName, stationsOf, type Station } from "@/lib/stations";
import { daysSince, LATE } from "@/lib/late";
import { SectionTabs } from "./SectionTabs";
import { StationNav } from "./StationNav";
import { TopLevel } from "./TopLevel";

/** Topo das páginas internas. Nas de estação, a água do rio e a régua com o nível de hoje. */
export function PageHead({ title, text, river, rule, foot, tabs, children }: { title: string; text?: React.ReactNode; river?: string; rule?: React.ReactNode; foot?: React.ReactNode; tabs?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className={`band band-${river ?? "mata"} ${children ? "band-st" : ""}`}>
      <div className="band-in">
        <div className="band-title"><h1>{title}</h1>{text && <p>{text}</p>}</div>
        {children}
      </div>
      {foot}
      {rule}
      {tabs}
    </div>
  );
}

export function StationHead({ lang, t, f, station, series, section, title, text }: {
  lang: Lang; t: Dict; f: Fmt; station: Station; series: Series; section: string; title: string; text?: string;
}) {
  const now = today(series), days = now ? daysSince(now.day) : 0;
  return (
    <PageHead title={title} text={text} river={station.river} rule={now && <Rule now={now} from={yearOf(series.start)} short={station.dammed} t={t} f={f} />} foot={<StationRow lang={lang} t={t} section={section} station={station} />} tabs={<SectionTabs lang={lang} section={section} slug={station.slug} />}>
      <div className="band-station">
        <StationNav lang={lang} section={section} slug={station.slug} />
        {now && <TopLevel watch=".band-now" items={[[shortName(station), f.m(now.cm)]]} />}
        {now && (
          <div className="band-now">
            <p className="band-level">{f.mNum(now.cm)}<small> m</small></p>
            <div className="band-meta">
              <span className="band-river">{t.river[station.river]}</span>
              {now.d7 !== null && <span className="band-trend">{Math.abs(now.d7) < 2 ? t.home.steady : fill(now.d7 > 0 ? t.home.rose : t.home.fell, { v: f.diff(now.d7) })}</span>}
              <span className="band-date">{days < LATE ? fill(t.updated, { date: f.short(now.day) }) : <span className="late">{fill(t.updated, { date: days < 300 ? f.dayMon(now.day) : f.short(now.day) })}, {fill(t.daysAgo, { n: f.n(days) })}</span>}</span>
            </div>
          </div>
        )}
        {now && days >= LATE && (station.weekly || station.manual) && <p className="late-why">{station.manual ? t.manual : t.weekly}</p>}
      </div>
    </PageHead>
  );
}

/** No computador, os rios e as estações do rio aberto. Nas telas menores fica a lista de escolha. */
function StationRow({ lang, t, section, station }: { lang: Lang; t: Dict; section: string; station: Station }) {
  return (
    <nav className="station-row" aria-label={t.station}>
      <span className="row-rivers">{RIVERS.map((r) => <Link key={r} href={`/${lang}/${section}/${stationsOf(r)[0].slug}`} prefetch={false} aria-current={r === station.river ? "true" : undefined}>{t.river[r]}</Link>)}</span>
      {stationsOf(station.river).map((s) => <Link key={s.slug} href={`/${lang}/${section}/${s.slug}`} prefetch={false} title={s.name} aria-current={s.slug === station.slug ? "page" : undefined}>{shortName(s)}</Link>)}
    </nav>
  );
}

/** A régua da estação deitada: da menor à maior cota já medida, com a água até o nível de hoje. */
function Rule({ now, from, short, t, f }: { now: Today; from: number; short?: boolean; t: Dict; f: Fmt }) {
  const lo = Math.floor(now.recordMin.min / 100), hi = Math.ceil(now.recordMax.max / 100);
  const at = (cm: number) => `${((cm / 100 - lo) / Math.max(1, hi - lo)) * 100}%`;
  // Com menos de 10 anos de medição, ou só com os anos comparáveis abaixo da barragem, o menor e o maior valor ainda não são recordes do rio.
  const [low, high] = short || now.state === "none" ? [fill(t.home.sinceLow, { y: from }), fill(t.home.sinceHigh, { y: from })] : [t.home.recordLow, t.home.recordHigh];
  const ends = [[low, now.recordMin.min, yearOf(now.recordMin.minDay)], [high, now.recordMax.max, yearOf(now.recordMax.maxDay)]] as const;
  return (
    <div className="rule">
      <div className="rule-board" aria-hidden>
        <div className="rule-in">
          <i className="rule-water" style={{ width: at(now.cm) }} />
          {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((m) => <span key={m} style={{ left: at(m * 100), height: m % 5 === 0 ? 11 : 7 }}>{m % 5 === 0 && <b>{f.n(m)}</b>}</span>)}
          {ends.map(([k, cm]) => <i key={k} className="rule-rec" style={{ left: at(cm) }} />)}
          <i className="rule-now" style={{ left: at(now.cm) }} />
        </div>
      </div>
      <p className="rule-ends">{ends.map(([k, cm, y]) => <span key={k}>{k} <span className="nw"><b>{f.m(cm)}</b> {y}</span></span>)}</p>
    </div>
  );
}
