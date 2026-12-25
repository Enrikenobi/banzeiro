import type { Dict, Lang } from "@/i18n";
import { fill, type Fmt } from "@/i18n/format";
import { today, type Today } from "@/lib/analysis";
import { yearOf, type Series } from "@/lib/series";
import type { Station } from "@/lib/stations";
import { StationNav } from "./StationNav";

const EDGE = "M0 0H1200V9q-37 13-75 0t-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0Z";

/** Topo das páginas internas. Nas de estação, a água do rio e a régua com o nível de hoje. */
export function PageHead({ title, text, river, rule, children }: { title: string; text?: React.ReactNode; river?: string; rule?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className={`band band-${river ?? "mata"} ${children ? "band-st" : ""}`}>
      <div className="band-in">
        <div className="band-title"><h1>{title}</h1>{text && <p>{text}</p>}</div>
        {children}
      </div>
      {rule ?? <svg className="band-edge" viewBox="0 0 1200 18" preserveAspectRatio="none" aria-hidden><path d={EDGE} /></svg>}
    </div>
  );
}

export function StationHead({ lang, t, f, station, series, section, title, text }: {
  lang: Lang; t: Dict; f: Fmt; station: Station; series: Series; section: string; title: string; text?: string;
}) {
  const now = today(series);
  return (
    <PageHead title={title} text={text} river={station.river} rule={now && <Rule now={now} t={t} f={f} />}>
      <div className="band-station">
        <StationNav lang={lang} section={section} slug={station.slug} />
        {now && (
          <div className="band-now">
            <p className="band-level">{f.mNum(now.cm)}<small> m</small></p>
            <p>{t.river[station.river]}<br />{now.d7 === null ? null : Math.abs(now.d7) < 2 ? t.home.steady : fill(now.d7 > 0 ? t.home.rose : t.home.fell, { v: f.diff(now.d7) })}<br />{fill(t.updated, { date: f.short(now.day) })}</p>
          </div>
        )}
      </div>
    </PageHead>
  );
}

/** A régua da estação deitada: da menor à maior cota já medida, com a água até o nível de hoje. */
function Rule({ now, t, f }: { now: Today; t: Dict; f: Fmt }) {
  const lo = Math.floor(now.recordMin.min / 100), hi = Math.ceil(now.recordMax.max / 100);
  const at = (cm: number) => `${((cm / 100 - lo) / (hi - lo)) * 100}%`;
  const ends = [[t.home.recordLow, now.recordMin.min, yearOf(now.recordMin.minDay)], [t.home.recordHigh, now.recordMax.max, yearOf(now.recordMax.maxDay)]] as const;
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
