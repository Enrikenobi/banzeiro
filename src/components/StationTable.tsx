import Link from "next/link";
import type { Dict, Lang } from "@/i18n";
import type { Fmt } from "@/i18n/format";
import type { Today } from "@/lib/analysis";
import { yearOf } from "@/lib/series";
import type { Station } from "@/lib/stations";

export function StationTable({ lang, t, f, rows }: { lang: Lang; t: Dict; f: Fmt; rows: { station: Station; now: Today | null }[] }) {
  const c = t.table;
  return (
    <div className="table-scroll">
      <table>
        <thead><tr>{[c.station, c.level, c.d7, c.d30, c.vsMean, c.state, c.range, c.date].map((h) => <th scope="col" key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(({ station: s, now }) => (
          <tr key={s.slug}>
            <th scope="row"><Link href={`/${lang}/historico/${s.slug}`}>{s.name}</Link><span className="sub block">{t.river[s.river]}</span></th>
            {now ? (
              <>
                <td><b>{f.m(now.cm)}</b></td><td>{now.d7 === null ? "" : f.signed(now.d7)}</td><td>{now.d30 === null ? "" : f.signed(now.d30)}</td>
                <td>{now.state === "none" ? "" : f.signed(now.cm - now.dateMean)}</td>
                <td><span className="state"><i className={`state-dot s-${now.state}`} />{t.state[now.state]}</span></td>
                <td><Meter now={now} f={f} river={s.river} /></td><td>{yearOf(now.day) === new Date().getUTCFullYear() ? f.dayMon(now.day) : f.short(now.day)}</td>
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
