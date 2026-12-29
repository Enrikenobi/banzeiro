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
  day: "2026-12-19",
  url: "https://fatoamazonico.com.br/wp-content/uploads/2026/12/BOLETIM-ESTIAGEM-20.12.26.pdf",
  status: Object.fromEntries(geo.cities.map((c) => [c.slug, ALERT.includes(c.slug) ? "alert" : "emergency"])) as Record<string, Status>,
  /** Boletim mais novo de que só temos os totais. */
  totals: { day: "2026-12-26", emergency: 55, alert: 7, url: "https://amazonas1.com.br/estiagem-atinge-205-mil-familias-no-amazonas/" },
};

/** Total de cidades com reconhecimento federal, segundo a Agência Brasil. */
export const FEDERAL_TOTAL = { day: "2026-12-03", n: 57, url: "https://agenciabrasil.ebc.com.br/meio-ambiente/noticia/2026-12/amazonas-tem57-municipios-com-situacao-de-emergencia-decretada" };

const FIRE = ["apui", "autazes", "barreirinha", "boa-vista-do-ramos", "boca-do-acre", "borba", "caapiranga", "canutama", "careiro", "careiro-da-varzea", "coari", "eirunepe", "envira", "guajara", "humaita", "ipixuna", "iranduba", "itacoatiara", "itapiranga", "labrea", "manacapuru", "manaquiri", "manaus", "manicore", "maues", "nova-olinda-do-norte", "novo-airao", "novo-aripuana", "parintins", "pauini", "presidente-figueiredo", "rio-preto-da-eva", "silves", "tapaua", "tefe", "urucurituba"];
const MIDR = "https://www.gov.br/mdr/pt-br/noticias/";

export const STATE_ACTS: Act[] = [
  { no: "55.486", day: "2026-09-21", hazards: ["drought"], days: 180, cities: "all", url: "https://wattsandwild.com/wwr-amazonas-decreto-estiagem-2026" },
  { no: "55.751", day: "2026-10-10", hazards: ["fire"], days: 180, cities: FIRE, url: "https://datavenia.info/2026/10/13/amazonas-emergencia-36-municipios-incendios-forca-tarefa/" },
];

/**
 * Portarias da Defesa Civil Nacional, pelo dia no Diário Oficial da União, conferidas nas notícias do ministério (MIDR).
 * Cuidado com xarás ao ler essas notícias: Humaitá também é cidade do Rio Grande do Sul.
 */
export const FEDERAL_ACTS: Act[] = [
  { day: "2026-08-28", hazards: ["flood"], cities: ["iranduba"], url: "https://www.gov.br/mdr/pt-br/noticias-midr/reconhecida-emergencia-em-16-cidades-afetadas-por-desastres-1" },
  { day: "2026-09-18", hazards: ["drought"], cities: ["benjamin-constant"], url: `${MIDR}reconhecida-emergencia-em-26-cidades-afetadas-por-desastres` },
  { no: "3.151", day: "2026-09-22", hazards: ["drought"], cities: ["itamarati"], url: `${MIDR}reconhecida-emergencia-na-cidade-amazonense-de-itamarati-afetada-pela-estiagem` },
  { day: "2026-09-25", hazards: ["drought"], cities: ["atalaia-do-norte", "eirunepe"], url: `${MIDR}reconhecida-emergencia-em-12-cidades-afetadas-por-desastres-1` },
  { no: "3.350", day: "2026-10-02", hazards: ["drought"], cities: ["envira"], url: `${MIDR}reconhecida-emergencia-em-19-cidades-afetadas-por-desastres-1` },
  { day: "2026-10-07", hazards: ["drought"], cities: ["barreirinha", "manacapuru", "tefe"], url: `${MIDR}reconhecida-emergencia-em-13-cidades-afetadas-por-desastres-4` },
  { day: "2026-10-09", hazards: ["drought"], cities: ["caapiranga", "careiro", "nhamunda"], url: `${MIDR}reconhecida-emergencia-em-17-cidades-afetadas-por-desastres-1` },
  { no: "3.486", day: "2026-10-11", hazards: ["fire"], cities: FIRE, url: "https://atlaspublico.com.br/noticias/defesa-civil-nacional-reconhece-emergencia-por-incendios-91598" },
  { day: "2026-10-13", hazards: ["drought"], cities: ["amatura", "presidente-figueiredo"], url: `${MIDR}reconhecida-emergencia-em-duas-cidades-amazonenses-afetadas-pela-estiagem` },
  { no: "3.489", day: "2026-10-14", hazards: ["drought"], cities: ["alvaraes", "carauari", "jutai", "novo-aripuana", "rio-preto-da-eva", "santo-antonio-do-ica", "silves"], url: `${MIDR}reconhecida-emergencia-em-oito-cidades-amazonenses-afetadas-por-desastres` },
  { no: "3.489", day: "2026-10-14", hazards: ["wind"], cities: ["labrea"], url: `${MIDR}reconhecida-emergencia-em-oito-cidades-amazonenses-afetadas-por-desastres` },
  { day: "2026-10-16", hazards: ["drought"], cities: ["parintins"], url: `${MIDR}reconhecida-emergencia-em-28-cidades-afetadas-por-desastres` },
  { no: "3.584", day: "2026-10-19", hazards: ["drought"], cities: ["sao-paulo-de-olivenca"], url: `${MIDR}reconhecida-emergencia-na-cidade-amazonense-de-sao-paulo-de-olivenca-afetada-pela-estiagem` },
  { day: "2026-10-22", hazards: ["drought"], cities: ["careiro-da-varzea", "ipixuna", "nova-olinda-do-norte", "tapaua"], url: `${MIDR}reconhecida-emergencia-em-21-cidades-afetadas-por-desastres-2` },
  { no: "3.655", day: "2026-10-23", hazards: ["drought"], cities: ["beruri", "manaquiri", "maraa"], url: `${MIDR}reconhecida-emergencia-em-26-cidades-afetadas-por-desastres-1` },
  { no: "3.700", day: "2026-10-26", hazards: ["fire"], cities: ["nhamunda"], url: `${MIDR}reconhecida-emergencia-na-cidade-amazonense-de-nhamunda-atingida-por-incendio-florestal` },
  { no: "3.882", day: "2026-11-10", hazards: ["drought"], cities: ["labrea", "manicore", "uarini"], url: `${MIDR}reconhecida-emergencia-em-tres-cidades-amazonenses` },
  { no: "3.999", day: "2026-11-16", hazards: ["drought"], cities: ["novo-airao"], url: `${MIDR}reconhecida-emergencia-na-cidade-amazonense-de-novo-airao-afetada-pela-estiagem` },
  { no: "4.032", day: "2026-11-18", hazards: ["fire"], cities: ["beruri"], url: `${MIDR}reconhecida-emergencia-na-cidade-amazonense-de-beruri-atingida-por-incendio-florestal` },
  { no: "4.104", day: "2026-11-26", hazards: ["drought"], cities: ["pauini", "urucurituba"], url: `${MIDR}reconhecida-emergencia-em-duas-cidades-amazonenses-afetadas-pela-estiagem-1` },
  { no: "4.218", day: "2026-12-02", hazards: ["drought"], cities: ["anama", "apui", "boa-vista-do-ramos", "codajas", "itacoatiara", "japura", "santa-isabel-do-rio-negro", "sao-gabriel-da-cachoeira", "tonantins"], url: `${MIDR}reconhecida-emergencia-em-nove-cidades-amazonenses-afetadas-pela-estiagem` },
  { no: "4.296", day: "2026-12-07", hazards: ["drought"], cities: ["autazes", "jurua"], url: `${MIDR}reconhecida-emergencia-em-tres-cidades-amazonenses-afetadas-pela-estiagem` },
  { no: "4.323", day: "2026-12-07", hazards: ["drought"], cities: ["humaita"], url: `${MIDR}reconhecida-emergencia-em-tres-cidades-amazonenses-afetadas-pela-estiagem` },
  { day: "2026-12-15", hazards: ["drought"], cities: ["iranduba"], url: `${MIDR}reconhecida-emergencia-em-31-cidades-afetadas-por-desastres-1` },
  { day: "2026-12-16", hazards: ["drought"], cities: ["borba"], url: `${MIDR}reconhecida-emergencia-em-10-cidades-afetadas-por-desastres-1` },
  { no: "4.591", day: "2026-12-21", hazards: ["fire", "drought"], cities: ["urucara"], url: `${MIDR}reconhecida-emergencia-em-51-cidades-afetadas-por-desastres` },
  { day: "2026-12-22", hazards: ["drought"], cities: ["boca-do-acre"], url: `${MIDR}reconhecida-emergencia-em-27-cidades-afetadas-por-desastres` },
  { day: "2026-12-23", hazards: ["drought", "fire"], cities: ["barcelos"], url: `${MIDR}reconhecida-emergencia-em-20-cidades-afetadas-por-desastres-3` },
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
