/** Índice oceânico do El Niño: desvio da temperatura do Pacífico, em °C, média de 3 meses. NOAA. */
const URL = "https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt";
const SEASONS = ["DJF", "JFM", "FMA", "MAM", "AMJ", "MJJ", "JJA", "JAS", "ASO", "SON", "OND", "NDJ"];

/** Valor por mês central do trimestre; a chave é ano × 12 + mês (0 a 11). */
export type Oni = Map<number, number>;

export function parseOni(text: string): { month: number; value: number }[] {
  const rows = text.split("\n").flatMap((l) => {
    const m = /^\s*([A-Z]{3})\s+(\d{4})\s+[\d.]+\s+(-?\d+\.\d+)\s*$/.exec(l);
    const k = m ? SEASONS.indexOf(m[1]) : -1, value = Number(m?.[3]);
    return m && k >= 0 && Math.abs(value) < 6 ? [{ month: Number(m[2]) * 12 + k, value }] : [];
  });
  if (rows.length < 800) throw new Error("O arquivo do El Niño (NOAA) mudou de formato");
  return rows;
}

export async function fetchOni() {
  const r = await fetch(URL, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (!r.ok) throw new Error(`NOAA respondeu ${r.status}`);
  return parseOni(await r.text());
}
