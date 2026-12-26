import { ConsentChoice } from "@/components/Consent";
import { REPO } from "@/components/GitHub";
import { PageHead } from "@/components/PageHead";
import { meta, pageLang } from "@/lib/page";

type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P) {
  const { lang, t } = await pageLang(params);
  return meta(`/${lang}/privacidade`, t.privacy.title, t.privacy.intro);
}
export default async function Page({ params }: P) {
  const { lang, t } = await pageLang(params);
  const p = t.privacy;
  return (
    <>
      <PageHead title={p.title} text={p.intro} />
      <div className="wrap prose facts">
        <section><h2>{p.visitsT}</h2><div>{p.visits.map((x) => <p key={x}>{x}</p>)}<ConsentChoice lang={lang} /></div></section>
        {p.parts.map(([h, ...text]) => <section key={h}><h2>{h}</h2><div>{text.map((x) => <p key={x}>{x}</p>)}</div></section>)}
        <section><h2>{p.contactT}</h2><div><p>{p.contact}</p><p><a href={`${REPO}/issues`}>{p.contactLink}</a></p><p>{p.updated}</p></div></section>
      </div>
    </>
  );
}
