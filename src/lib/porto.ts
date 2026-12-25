import type { DailyRow } from "./ana";

const URL_ = "https://portodemanaus.com.br/nivel-do-rio-negro/";
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/**
 * Leitura diária da régua do Porto de Manaus. A página traz uma tabela por mês
 * (Dia, Cota em metros, variação), cada uma depois de um rótulo como "Dezembro 2026".
 */
export function parsePorto(html: string): DailyRow[] {
  const out = new Map<string, DailyRow>();
  let month = -1, year = 0;
  for (const m of html.matchAll(/elementor-icon-list-text"[^>]*>([^<]*)<|<table[\s\S]*?<\/table>/g)) {
    if (m[1] !== undefined) {
      const label = m[1].trim().toLowerCase();
      const k = MONTHS.findIndex((x) => label.startsWith(x));
      const y = /\b(\d{4})\b/.exec(label);
      if (k >= 0) { month = k; year = 0; }
      if (y) year = Number(y[1]);
      continue;
    }
    if (month < 0 || !year) continue;
    const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    for (const r of m[0].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
      const cells = [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1].replace(/<[^>]+>/g, "").trim().replace(",", "."));
      const d = Number(cells[0]), meters = Number(cells[1]);
      if (!cells[1] || !Number.isInteger(d) || d < 1 || d > days || !(meters > 10 && meters < 32)) continue;
      const day = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      out.set(day, { day, cm: Math.round(meters * 100), source: "porto" });
    }
    month = -1; year = 0;
  }
  return [...out.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
}

export async function fetchPorto(): Promise<DailyRow[]> {
  const res = await fetch(URL_, { signal: AbortSignal.timeout(30_000), cache: "no-store" });
  if (!res.ok) throw new Error(`Porto de Manaus respondeu ${res.status}`);
  const rows = parsePorto(await res.text());
  if (!rows.length) throw new Error("A página do Porto de Manaus mudou de formato");
  return rows;
}

/**
 * O sensor automático fica alguns centímetros fora da régua do Porto. Nos dias em que o Porto
 * ainda não publicou, soma ao sensor a diferença mediana dos últimos 3 dias em comum.
 */
export function alignToPorto(sensor: DailyRow[], porto: { day: string; cm: number }[]): DailyRow[] {
  if (!porto.length) return sensor;
  const ref = new Map(porto.map((p) => [p.day, p.cm]));
  const last = porto[porto.length - 1].day;
  const diffs = sensor.filter((r) => ref.has(r.day)).slice(-3).map((r) => ref.get(r.day)! - r.cm).sort((a, b) => a - b);
  if (!diffs.length) return sensor;
  const offset = diffs[diffs.length >> 1];
  return sensor.map((r) => (r.day > last ? { ...r, cm: r.cm + offset } : r));
}
