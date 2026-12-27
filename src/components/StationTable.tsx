import Link from "next/link";
import type { Dict, Lang } from "@/i18n";
import type { Fmt } from "@/i18n/format";
import type { Today } from "@/lib/analysis";
import { fill } from "@/i18n/format";
import { daysSince, LATE } from "@/lib/late";
import { yearOf } from "@/lib/series";
import type { Station } from "@/lib/stations";

export function StationTable({ lang, t, f, rows }: { lang: Lang; t: Dict; f: Fmt; rows: { station: Station; now: Today | null }[] }) {
  const c = t.table;
  return (
    <div className="table-scroll">
      <table className="stations">
        <thead><tr>{[c.station, c.level, c.d7, c.d30, c.vsMean, c.state, c.range, c.date].map((h, i) => <th scope="col" key={h} className={[3, 4, 6, 7].includes(i) ? "wide" : undefined}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(({ station: s, now }) => (
          <tr key={s.slug}>
            <th scope="row"><Link href={`/${lang}/historico/${s.slug}`}>{s.name}</Link><span className="sub block">{t.river[s.river]}</span>{now && daysSince(now.day) >= LATE && <span className="late only-small">{fill(t.daysAgo, { n: f.n(daysSince(now.day)) })}</span>}</th>
            {now ? (
              <>
                <td><b>{f.m(now.cm)}</b></td><td>{now.d7 === null ? "" : f.signed(now.d7)}</td><td className="wide">{now.d30 === null ? "" : f.signed(now.d30)}</td>
                <td className="wide">{now.state === "none" ? "" : f.signed(now.cm - now.dateMean)}</td>
                <td><span className="state"><i className={`state-dot s-${now.state}`} /><span className="state-t">{t.state[now.state]}</span></span></td>
                <td className="wide"><Meter now={now} f={f} river={s.river} /></td><td className="wide">{yearOf(now.day) === new Date().getUTCFullYear() ? f.dayMon(now.day) : f.short(now.day)}{daysSince(now.day) >= LATE && <span className="late">{fill(t.daysAgo, { n: f.n(daysSince(now.day)) })}</span>}</td>
              </>
            ) : <td colSpan={7} className="sub">{t.map.nodata}</td>}
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function Meter({ now, f, river }: { now: Today; f: Fmt; river: string }) {
  const frac = (now.cm - now.recordMin.min) / Math.max(1, now.recordMax.max - now.recordMin.min);
  return <span className="meter" title={`${f.m(now.recordMin.min)} – ${f.m(now.recordMax.max)}`}><i className={`w-${river}`} style={{ width: `${Math.max(2, frac * 100)}%` }} /><span className="vh">{f.pct(frac)}</span></span>;
}
