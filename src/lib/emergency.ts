/**
 * Situação de emergência nas 62 cidades do Amazonas, como publicada pelo poder público.
 * Nada aqui é calculado a partir das cotas. Cada mudança passa por conferência antes de ir ao ar.
 */
import geo from "@/data/municipios.json";
import { toDay } from "./series";
import type { Station } from "./stations";

export type Status = "normal" | "watch" | "alert" | "emergency" | "calamity";
export type Hazard = "drought" | "fire" | "flood" | "wind";
export type Act = {
  /** Sem número: a publicação foi noticiada, mas o número não foi conferido. */
  no?: string;
  /** Dia da publicação. */
  day: string;
  hazards: Hazard[];
  /** Prazo em dias, quando a fonte informa. */
  days?: number;
  /** "all": vale para o estado inteiro. */
  cities: string[] | "all";
  url: string;
};

const ALERT = ["beruri", "canutama", "fonte-boa", "guajara", "manaus", "sao-sebastiao-do-uatuma", "tabatinga"];

/** Boletim da Operação Estiagem, da Defesa Civil do Amazonas: o último com o nome de cada cidade. */
export const BULLETIN = {
  day: "2026-12-06",
  url: "https://revistacenarium.com.br/wp-content/uploads/2026/12/BOLETIM-6.12-1.pdf",
  status: Object.fromEntries(geo.cities.map((c) => [c.slug, ALERT.includes(c.slug) ? "alert" : "emergency"])) as Record<string, Status>,
  /** Boletim mais novo de que só temos os totais. */
  totals: { day: "2026-12-26", emergency: 55, alert: 7, url: "https://amazonas1.com.br/estiagem-atinge-205-mil-familias-no-amazonas/" },
};

/** Total de cidades com reconhecimento federal, segundo a Agência Brasil. */
export const FEDERAL_TOTAL = { day: "2026-12-03", n: 57, url: "https://agenciabrasil.ebc.com.br/meio-ambiente/noticia/2026-12/amazonas-tem57-municipios-com-situacao-de-emergencia-decretada" };

const FIRE = ["apui", "autazes", "barreirinha", "boa-vista-do-ramos", "boca-do-acre", "borba", "caapiranga", "canutama", "careiro", "careiro-da-varzea", "coari", "eirunepe", "envira", "guajara", "humaita", "ipixuna", "iranduba", "itacoatiara", "itapiranga", "labrea", "manacapuru", "manaquiri", "manaus", "manicore", "maues", "nova-olinda-do-norte", "novo-airao", "novo-aripuana", "parintins", "pauini", "presidente-figueiredo", "rio-preto-da-eva", "silves", "tapaua", "tefe", "urucurituba"];
const DOU = "https://www.in.gov.br/web/dou/-/portaria-n-";
const AAM = "https://aam.org.br/estiagem-no-amazonas-uniao-publica-novo-reconhecimento-de-emergencia-e-prefeituras-podem-solicitar-recursos/";

export const STATE_ACTS: Act[] = [
  { no: "55.486", day: "2026-09-21", hazards: ["drought"], days: 180, cities: "all", url: "https://wattsandwild.com/wwr-amazonas-decreto-estiagem-2026" },
  { no: "55.751", day: "2026-10-10", hazards: ["fire"], days: 180, cities: FIRE, url: "https://datavenia.info/2026/10/13/amazonas-emergencia-36-municipios-incendios-forca-tarefa/" },
];

/** Portarias da Defesa Civil Nacional, pelo dia no Diário Oficial da União. */
export const FEDERAL_ACTS: Act[] = [
  { day: "2026-08-28", hazards: ["flood"], cities: ["iranduba"], url: "https://www.gov.br/mdr/pt-br/noticias-midr/reconhecida-emergencia-em-16-cidades-afetadas-por-desastres-1" },
  { day: "2026-09-25", hazards: ["drought"], cities: ["atalaia-do-norte", "eirunepe"], url: "https://www.terra.com.br/noticias/amazonas-governo-reconhece-emergencia-por-estiagem-em-duas-cidades,659de33b921e93bbbc6fe5b9cc1e08f9pq2emrou.html" },
  { no: "3.350", day: "2026-10-02", hazards: ["drought"], cities: ["envira"], url: `${DOU}3.350-de-1-de-outubro-de-2026-736019180` },
  { no: "3.486", day: "2026-10-11", hazards: ["fire"], cities: FIRE, url: `${DOU}3.486-de-10-de-outubro-de-2026-737757182` },
  { no: "3.489", day: "2026-10-14", hazards: ["drought"], cities: ["alvaraes", "carauari", "jutai", "novo-aripuana", "rio-preto-da-eva", "santo-antonio-do-ica", "silves"], url: `${DOU}3.489-de-13-de-outubro-de-2026-738049371` },
  { no: "3.489", day: "2026-10-14", hazards: ["wind"], cities: ["labrea"], url: `${DOU}3.489-de-13-de-outubro-de-2026-738049371` },
  { day: "2026-10-15", hazards: ["drought"], cities: ["parintins"], url: "https://www.gov.br/mdr/pt-br/noticias-midr/reconhecida-emergencia-em-28-cidades-afetadas-por-desastres" },
  { no: "3.655", day: "2026-10-23", hazards: ["drought"], cities: ["beruri", "manaquiri", "maraa"], url: `${DOU}3.655-de-22-de-outubro-de-2026-739954560` },
  { no: "3.882", day: "2026-11-10", hazards: ["drought"], cities: ["labrea", "manicore", "uarini"], url: `${DOU}3.882-de-9-de-novembro-de-2026-743274438` },
  { day: "2026-11-16", hazards: ["drought"], cities: ["novo-airao"], url: AAM },
  { no: "4.032", day: "2026-11-18", hazards: ["fire"], cities: ["beruri"], url: `${DOU}4.032-de-17-de-novembro-de-2026-744975471` },
  { day: "2026-11-26", hazards: ["drought"], cities: ["pauini", "urucurituba"], url: AAM },
  { no: "4.218", day: "2026-12-02", hazards: ["drought"], cities: ["anama", "apui", "boa-vista-do-ramos", "codajas", "itacoatiara", "japura", "santa-isabel-do-rio-negro", "sao-gabriel-da-cachoeira", "tonantins"], url: `${DOU}4-218-de-1-de-dezembro-de-2026-747692078` },
  { no: "4.296", day: "2026-12-07", hazards: ["drought"], cities: ["autazes", "jurua"], url: "https://pesquisa.in.gov.br/imprensa/jsp/visualiza/index.jsp?data=07/12/2026&jornal=515&pagina=118" },
  { day: "2026-12-07", hazards: ["drought"], cities: ["humaita"], url: "https://minutomt.com.br/geral/reconhecida-emergencia-em-tres-cidades-amazonenses-afetadas-pela-estiagem/" },
  { no: "4.591", day: "2026-12-21", hazards: ["fire", "drought"], cities: ["urucara"], url: `${DOU}4.591-de-18-de-dezembro-de-2026-751676020` },
];

/** Contorno da cidade como pontos, a partir do caminho relativo do SVG. */
const rings = (d: string) => d.split("z").filter(Boolean).map((r) => {
  const [m, l] = r.slice(1).split("l"), nums = l.split(" ").map(Number);
  let [x, y] = m.split(" ").map(Number);
  const pts: [number, number][] = [[x, y]];
  for (let i = 0; i + 1 < nums.length; i += 2) { x += nums[i]; y += nums[i + 1]; pts.push([x, y]); }
  return pts;
});
const inside = (d: string, x: number, y: number) => rings(d).some((r) => {
  let hit = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ax, ay] = r[i], [bx, by] = r[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
});
/** Cidade onde fica a estação: pelo nome ou, se não houver igual, pela posição. Fora do Amazonas, nenhuma. */
export function cityOf(s: Pick<Station, "slug" | "name" | "lat" | "lng">): string | undefined {
  const x = 4 + (s.lng - geo.west) * geo.k, y = 4 + (geo.north - s.lat) * geo.k;
  const same = geo.cities.find((c) => c.name === s.name);
  // A régua do Careiro fica no município vizinho, Careiro da Várzea: o nome só vale quando a posição não aponta outra cidade.
  return (geo.cities.find((c) => inside(c.d, x, y)) ?? same)?.slug;
}

const applies = (a: Act, slug: string) => a.cities === "all" || a.cities.includes(slug);
/** Último dia de validade, ou null quando a fonte não informa o prazo. */
export const endOf = (a: Act) => (a.days ? toDay(a.day) + a.days : null);
const inForce = (a: Act, today: number) => (endOf(a) ?? Number.POSITIVE_INFINITY) >= today;
export const actsFor = (list: Act[], slug: string, today: number) => list.filter((a) => applies(a, slug) && inForce(a, today)).reverse();

export function counts() {
  const all = Object.values(BULLETIN.status), n = (s: Status) => all.filter((x) => x === s).length;
  return { normal: n("normal"), watch: n("watch"), alert: n("alert"), emergency: n("emergency"), calamity: n("calamity") };
}
/** Depois disso a página inicial deixa de citar o boletim: a situação pode ser outra. */
export const HOME_DAYS = 45;
/** A partir de quantos dias a lista aparece destacada como antiga. */
export const OLD_DAYS = 7;
