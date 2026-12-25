import { dicts, LOCALE, type Lang } from "@/i18n";
import { fill } from "@/i18n/format";
import { isoDay, lastDay, type Series } from "@/lib/series";
import { SITE } from "@/lib/site";
import type { Station } from "@/lib/stations";

/** Dados estruturados que os buscadores leem (schema.org). */
export const JsonLd = ({ data }: { data: object }) =>
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c") }} />;

export const website = (lang: Lang) => ({ "@type": "WebSite", name: "Banzeiro", url: `${SITE}/${lang}`, inLanguage: LOCALE[lang], description: dicts[lang].seo.home.text });

/** A série diária da estação, para a busca de conjuntos de dados do Google. */
export function dataset(lang: Lang, st: Station, s: Series) {
  const t = dicts[lang], v = { r: t.river[st.river], s: st.name };
  return {
    "@type": "Dataset", name: fill(t.seo.dataset, v), description: `${fill(t.seo.historico.text, v)} ${t.about.cota}`,
    url: `${SITE}/${lang}/historico/${st.slug}`, inLanguage: LOCALE[lang], isAccessibleForFree: true,
    creator: { "@type": "Organization", name: "Agência Nacional de Águas e Saneamento Básico (ANA)", url: "https://www.gov.br/ana" },
    variableMeasured: { "@type": "PropertyValue", name: t.forecast.level, unitText: "cm" },
    spatialCoverage: { "@type": "Place", name: st.name, geo: { "@type": "GeoCoordinates", latitude: st.lat, longitude: st.lng } },
    ...(s.v.length && { temporalCoverage: `${isoDay(s.start)}/${isoDay(lastDay(s))}`, dateModified: isoDay(lastDay(s)) }),
    distribution: { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${SITE}/api/series/${st.slug}` },
  };
}
