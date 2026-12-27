export type River = "negro" | "solimoes" | "amazonas";
export type Station = {
  code: string; slug: string; name: string; river: River; lat: number; lng: number;
  /** Cotas de referência em cm (boletins da ANA e do SGB). */
  flood?: number; severeFlood?: number;
  /** Primeiro dia usado nas contas, quando o zero da régua mudou antes disso. */
  since?: string;
  /** Nome da estação no boletim do SGB, quando a ANA deixou de publicar a tempo ou costuma falhar. */
  sgb?: string;
  /** Só tem leitura uma vez por semana, no boletim do SGB. */
  weekly?: boolean;
  /** Estações rio acima usadas na previsão, da mais perto à mais longe. */
  upstream?: string[];
};

export const STATIONS: Station[] = [
  { code: "14990000", slug: "manaus", name: "Manaus", river: "negro", lat: -3.1383, lng: -60.0272, flood: 2750, severeFlood: 2900, upstream: ["manacapuru", "itapeua", "fonte-boa", "tabatinga", "barcelos", "sao-gabriel"] },
  { code: "14100000", slug: "manacapuru", name: "Manacapuru", river: "solimoes", lat: -3.3106, lng: -60.6094, flood: 1820, severeFlood: 1960, upstream: ["itapeua", "fonte-boa", "tabatinga"] },
  { code: "14480002", slug: "barcelos", name: "Barcelos", river: "negro", lat: -0.9658, lng: -62.9314, upstream: ["tapuruquara", "sao-gabriel"] },
  { code: "14400000", slug: "tapuruquara", name: "Santa Isabel do Rio Negro", river: "negro", lat: -0.4219, lng: -65.0192, sgb: "S.I.N.Tapuruquara (Negro)", weekly: true, upstream: ["sao-gabriel"] },
  { code: "14320001", slug: "sao-gabriel", name: "São Gabriel da Cachoeira", river: "negro", lat: -0.1361, lng: -67.0847, sgb: "S. G. C. (Negro)", weekly: true },
  { code: "10100000", slug: "tabatinga", name: "Tabatinga", river: "solimoes", lat: -4.2347, lng: -69.9447 },
  { code: "12351000", slug: "fonte-boa", name: "Fonte Boa", river: "solimoes", lat: -2.4914, lng: -66.0619, upstream: ["tabatinga"] },
  { code: "13150000", slug: "itapeua", name: "Coari (Itapéua)", river: "solimoes", lat: -4.058, lng: -63.0278, sgb: "Itapeuá (Solimões)", weekly: true, upstream: ["fonte-boa", "tabatinga"] },
  { code: "15040000", slug: "careiro", name: "Careiro", river: "amazonas", lat: -3.1964, lng: -59.8347, sgb: "Careiro (P. Careiro)", upstream: ["manaus", "manacapuru", "fonte-boa", "tabatinga"] },
  { code: "16030000", slug: "itacoatiara", name: "Itacoatiara", river: "amazonas", lat: -3.1536, lng: -58.4114, flood: 1400, severeFlood: 1420, since: "2009-01-01", upstream: ["manaus", "manacapuru", "fonte-boa", "tabatinga"] },
  { code: "16350002", slug: "parintins", name: "Parintins", river: "amazonas", lat: -2.6306, lng: -56.7517, flood: 843, severeFlood: 930, since: "1975-01-01", upstream: ["manaus", "manacapuru", "fonte-boa"] },
  { code: "17050001", slug: "obidos", name: "Óbidos", river: "amazonas", lat: -1.9192, lng: -55.5131, upstream: ["manaus", "manacapuru", "fonte-boa"] },
];

/** Nome curto, para listas e mapas apertados. */
export const shortName = (s: Station) => s.name.replace(/ (da|do|\().*/, "");
export const stationBySlug = (slug: string) => STATIONS.find((s) => s.slug === slug);
export const NEGRO = STATIONS[0];
export const SOLIMOES = STATIONS[1];
