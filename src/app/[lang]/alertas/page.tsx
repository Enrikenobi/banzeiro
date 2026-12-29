import Link from "next/link";
import { AlertsForm } from "@/components/AlertsForm";
import { PageHead } from "@/components/PageHead";
import { fill } from "@/i18n/format";
import { droughtLimit, riseLimit } from "@/lib/alerts";
import { HORIZON } from "@/lib/analysis";
import { getAll } from "@/lib/data";
import { hasDb } from "@/lib/db";
import { daysSince } from "@/lib/late";
import { meta, pageLang } from "@/lib/page";
import { message, recent } from "@/lib/push";
import { at, lastDay } from "@/lib/series";
import { STATIONS } from "@/lib/stations";

export const revalidate = 900;
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, t } = await pageLang(params);
  return meta(`/${lang}/alertas`, t.alerts.title, t.alerts.intro);
}
export default async function Page({ params }: P) {
  const { lang, t, f } = await pageLang(params);
  const a = t.alerts;
  const [all, past] = await Promise.all([getAll(), hasDb() ? recent() : []]);
  // Abaixo de barragem, sem leitura automática, ou com o sensor calado há mais de 30 dias, não há o que avisar.
  const rows = all.filter((x) => !x.station.manual && !x.station.dammed && x.series.v.length > 0 && daysSince(lastDay(x.series)) <= HORIZON).map(({ station: s, series }) => {
    const limit = riseLimit(series), drought = droughtLimit(series), nowCm = series.v.length ? at(series, lastDay(series)) : null;
    return { slug: s.slug, name: s.name, river: s.river, nowCm, note: [s.flood && fill(a.noteFlood, { v: f.m(s.flood) }), drought !== null && fill(a.noteDrought, { v: f.m(drought) }), limit && fill(a.noteRise, { v: f.diff(limit) })].filter(Boolean).join(" ") };
    // Histórico curto demais para qualquer limite: a estação não teria o que avisar.
  }).filter((x) => x.note);
  return (
    <>
      <PageHead title={a.title} text={a.intro} />
      <div className="wrap wrap-alerts">
        <AlertsForm lang={lang} rows={rows} />
        <div className="prose">
          <section><h2>{a.whenT}</h2><ul className="plain">{a.when.map((x) => <li key={x}>{x}</li>)}</ul></section>
          <section><h2>{a.recentT}</h2>
            {past.length ? <ul className="past">{past.map((x) => {
              const m = message(lang, STATIONS.find((s) => s.slug === x.slug)!, x);
              return <li key={x.id}><Link href={m.url}>{m.title}</Link><span>{f.m(x.cm)}, {f.dayMonth(x.day)}</span></li>;
            })}</ul> : <p>{a.recentNone}</p>}
          </section>
          <section><h2>{a.officialT}</h2><p>{a.official}</p></section>
          <section><h2>{a.privacyT}</h2><p>{a.privacy} <Link href={`/${lang}/privacidade`}>{t.privacy.title}</Link></p></section>
        </div>
      </div>
    </>
  );
}
