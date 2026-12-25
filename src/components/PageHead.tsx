import type { Dict, Lang } from "@/i18n";
import { fill, type Fmt } from "@/i18n/format";
import { today } from "@/lib/analysis";
import type { Series } from "@/lib/series";
import type { Station } from "@/lib/stations";
import { Boat, House } from "./Scene";
import { StationNav } from "./StationNav";

const EDGE = "M0 0H1200V9q-37 13-75 0t-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0-75 0Z";

/** Topo das páginas internas: a mata na margem e a água na cor do rio da estação. */
export function PageHead({ title, text, river, children }: { title: string; text?: React.ReactNode; river?: string; children?: React.ReactNode }) {
  return (
    <div className={`band band-${river ?? "mata"} ${children ? "band-st" : ""}`}>
      <div className="bank" aria-hidden>{river !== "negro" && river && <House />}{river !== "solimoes" && <Boat />}</div>
      <div className="band-in">
        <div className="band-title"><h1>{title}</h1>{text && <p>{text}</p>}</div>
        {children}
      </div>
      <svg className="band-edge" viewBox="0 0 1200 18" preserveAspectRatio="none" aria-hidden><path d={EDGE} /></svg>
    </div>
  );
}

export function StationHead({ lang, t, f, station, series, section, title, text }: {
  lang: Lang; t: Dict; f: Fmt; station: Station; series: Series; section: string; title: string; text?: string;
}) {
  const now = today(series);
  return (
    <PageHead title={title} text={text} river={station.river}>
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
