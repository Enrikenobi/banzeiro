/** Na ordem em que aparecem nas listas. */
export const RIVERS = ["negro", "solimoes", "amazonas", "madeira", "purus", "jurua", "japura", "javari", "uaupes", "sucunduri", "jutai", "ica", "icana", "tarauaca", "uatuma"] as const;
export type River = (typeof RIVERS)[number];
export const MAIN_RIVERS: River[] = ["negro", "solimoes", "amazonas"];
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
  /** Sem leitura automática que sirva: só a série histórica, que a ANA publica com meses de atraso. */
  manual?: boolean;
  /** Logo abaixo de barragem: o nível segue a operação da usina, então não há previsão nem alerta. */
  dammed?: boolean;
  /** Estações rio acima usadas na previsão, da mais perto à mais longe. */
  upstream?: string[];
};

export const STATIONS: Station[] = [
  { code: "14990000", slug: "manaus", name: "Manaus", river: "negro", lat: -3.1383, lng: -60.0272, flood: 2750, severeFlood: 2900, upstream: ["manacapuru", "coari", "fonte-boa", "tabatinga", "barcelos", "sao-gabriel"] },
  { code: "14100000", slug: "manacapuru", name: "Manacapuru", river: "solimoes", lat: -3.3106, lng: -60.6094, flood: 1820, severeFlood: 1960, upstream: ["coari", "fonte-boa", "tabatinga"] },
  { code: "14480002", slug: "barcelos", name: "Barcelos", river: "negro", lat: -0.9658, lng: -62.9314, upstream: ["tapuruquara", "sao-gabriel"] },
  { code: "14400000", slug: "tapuruquara", name: "Santa Isabel do Rio Negro", river: "negro", lat: -0.4219, lng: -65.0192, sgb: "S.I.N.Tapuruquara (Negro)", weekly: true, upstream: ["sao-gabriel"] },
  { code: "14320001", slug: "sao-gabriel", name: "São Gabriel da Cachoeira", river: "negro", lat: -0.1361, lng: -67.0847, sgb: "S. G. C. (Negro)", weekly: true },
  { code: "10100000", slug: "tabatinga", name: "Tabatinga", river: "solimoes", lat: -4.2347, lng: -69.9447 },
  { code: "12351000", slug: "fonte-boa", name: "Fonte Boa", river: "solimoes", lat: -2.4914, lng: -66.0619, upstream: ["tabatinga"] },
  // A régua de Tefé mudou de zero em setembro de 2024 (cerca de 5 m): só vale o que veio depois.
  { code: "12900001", slug: "tefe", name: "Tefé (Missões)", river: "solimoes", lat: -3.3758, lng: -64.6547, since: "2024-09-06", upstream: ["fonte-boa", "tabatinga"] },
  // Até 2026 o site usava Itapéua (13150000), a cerca de 7 km, que só tem leitura semanal. As duas marcam quase a mesma cota.
  { code: "13150003", slug: "coari", name: "Coari", river: "solimoes", lat: -4.0856, lng: -63.0833, upstream: ["fonte-boa", "tabatinga"] },
  { code: "15040000", slug: "careiro", name: "Careiro", river: "amazonas", lat: -3.1964, lng: -59.8347, sgb: "Careiro (P. Careiro)", upstream: ["manaus", "manacapuru", "fonte-boa", "tabatinga"] },
  { code: "16030000", slug: "itacoatiara", name: "Itacoatiara", river: "amazonas", lat: -3.1536, lng: -58.4114, flood: 1400, severeFlood: 1420, since: "2009-01-01", upstream: ["manaus", "manacapuru", "fonte-boa", "tabatinga"] },
  { code: "16350002", slug: "parintins", name: "Parintins", river: "amazonas", lat: -2.6306, lng: -56.7517, flood: 843, severeFlood: 930, since: "1975-01-01", upstream: ["manaus", "manacapuru", "fonte-boa"] },
  { code: "17050001", slug: "obidos", name: "Óbidos", river: "amazonas", lat: -1.9192, lng: -55.5131, upstream: ["manaus", "manacapuru", "fonte-boa"] },
  // Madeira, Purus e Juruá. "since" vem das mudanças de zero vistas na série da ANA: Humaitá e Lábrea antes de 1967,
  // Carauari em 25/06/2017 (salto de 15,78 m) e, em Arumã, os códigos de erro gravados como cota em 1989.
  { code: "15400000", slug: "porto-velho", name: "Porto Velho (RO)", river: "madeira", lat: -8.7483, lng: -63.9169 },
  { code: "15630000", slug: "humaita", name: "Humaitá", river: "madeira", lat: -7.5028, lng: -63.0183, since: "1967-01-01", sgb: "Humaitá (Madeira)", upstream: ["porto-velho"] },
  { code: "15700000", slug: "manicore", name: "Manicoré", river: "madeira", lat: -5.8167, lng: -61.3019, manual: true, upstream: ["humaita", "porto-velho"] },
  { code: "15860000", slug: "novo-aripuana", name: "Novo Aripuanã (Vista Alegre)", river: "madeira", lat: -4.8972, lng: -60.0253, upstream: ["humaita", "porto-velho"] },
  { code: "15900000", slug: "borba", name: "Borba", river: "madeira", lat: -4.3892, lng: -59.5986, manual: true, upstream: ["novo-aripuana", "humaita", "porto-velho"] },
  { code: "13710001", slug: "boca-do-acre", name: "Boca do Acre (Valparaíso)", river: "purus", lat: -8.6533, lng: -67.375 },
  { code: "13870000", slug: "labrea", name: "Lábrea", river: "purus", lat: -7.2581, lng: -64.7975, since: "1967-01-01", upstream: ["boca-do-acre"] },
  { code: "13880000", slug: "canutama", name: "Canutama", river: "purus", lat: -6.5389, lng: -64.3858, manual: true, upstream: ["labrea", "boca-do-acre"] },
  { code: "13962000", slug: "aruma", name: "Arumã (Beruri)", river: "purus", lat: -4.7286, lng: -62.1453, since: "1991-01-01", upstream: ["labrea", "boca-do-acre"] },
  { code: "13990000", slug: "beruri", name: "Beruri", river: "purus", lat: -3.8989, lng: -61.3742, sgb: "Beruri (Purus)", upstream: ["aruma", "labrea", "manacapuru"] },
  { code: "12520000", slug: "ipixuna", name: "Ipixuna", river: "jurua", lat: -7.0556, lng: -71.6892 },
  { code: "12550000", slug: "eirunepe", name: "Eirunepé", river: "jurua", lat: -6.6844, lng: -69.8811, manual: true, upstream: ["ipixuna"] },
  { code: "12700000", slug: "itamarati", name: "Itamarati (Santos Dumont)", river: "jurua", lat: -6.4403, lng: -68.2461, upstream: ["ipixuna"] },
  { code: "12840000", slug: "carauari", name: "Carauari (Gavião)", river: "jurua", lat: -4.8392, lng: -66.8506, since: "2017-06-25", upstream: ["itamarati", "ipixuna"] },
  { code: "12842000", slug: "jurua", name: "Juruá (Forte das Graças)", river: "jurua", lat: -3.6414, lng: -66.1031, upstream: ["itamarati", "ipixuna"] },
  // Japurá e Javari. Vila Bittencourt tem um mês gravado 80 m acima em 1974; Estirão do Repouso, leituras 3 m abaixo no meio de 1998.
  { code: "12845000", slug: "vila-bittencourt", name: "Vila Bittencourt", river: "japura", lat: -1.3947, lng: -69.4283, since: "1980-01-01" },
  { code: "12850000", slug: "acanaui", name: "Acanauí", river: "japura", lat: -1.8211, lng: -66.6092, upstream: ["vila-bittencourt"] },
  { code: "12872000", slug: "maraa", name: "Maraã", river: "japura", lat: -1.8611, lng: -65.5989, manual: true, upstream: ["acanaui", "vila-bittencourt"] },
  { code: "10200000", slug: "palmeiras-do-javari", name: "Palmeiras do Javari", river: "javari", lat: -5.1389, lng: -72.8136 },
  { code: "10500000", slug: "estirao-do-repouso", name: "Estirão do Repouso", river: "javari", lat: -4.3408, lng: -70.9056, since: "1998-10-01", upstream: ["palmeiras-do-javari"] },
  { code: "14260000", slug: "uaracu", name: "Uaraçu", river: "uaupes", lat: 0.4769, lng: -69.1281, manual: true },
  { code: "14280001", slug: "taraqua", name: "Taraquá", river: "uaupes", lat: 0.1303, lng: -68.5386, upstream: ["uaracu"] },
  // Na ANA, "Santarém Sucunduri". Fica no município de Apuí, longe da sede.
  { code: "15910000", slug: "sucunduri", name: "Sucunduri (Apuí)", river: "sucunduri", lat: -6.7956, lng: -59.0422 },
  // Rios que só têm a régua anotada, com meses de atraso. No Jutaí, Porto Seguro é a série sem mudança de zero:
  // a de Colocação Caxias Novo (12100000) fica 9 m acima entre 2016 e 2022. Em Envira, o zero mudou cerca de 3 m entre 2015 e 2017.
  { code: "12240000", slug: "porto-seguro", name: "Porto Seguro (Jutaí)", river: "jutai", lat: -3.3372, lng: -67.4917, manual: true },
  { code: "11444900", slug: "ipiranga-novo", name: "Ipiranga Novo", river: "ica", lat: -2.9297, lng: -69.6931, manual: true },
  { code: "14230000", slug: "missao-icana", name: "Missão Içana", river: "icana", lat: 1.0744, lng: -67.5947, manual: true },
  { code: "12680000", slug: "envira", name: "Envira", river: "tarauaca", lat: -7.4281, lng: -70.0225, since: "2017-01-01", manual: true },
  // Abaixo de Balbina. A mesma vazão marca cotas cada vez menores desde 2012: só os anos recentes servem de comparação.
  { code: "16100000", slug: "cachoeira-morena", name: "Cachoeira Morena", river: "uatuma", lat: -2.1061, lng: -59.3442, since: "2016-01-01", dammed: true },
];

/** Nome curto, para listas e mapas apertados. */
export const shortName = (s: Station) => s.name.replace(/ (da Cachoeira|do Rio Negro|\().*/, "");
export const stationsOf = (r: River) => STATIONS.filter((s) => s.river === r);
export const stationBySlug = (slug: string) => STATIONS.find((s) => s.slug === slug);
export const NEGRO = STATIONS[0];
export const SOLIMOES = STATIONS[1];
