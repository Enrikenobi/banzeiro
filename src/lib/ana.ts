import { XMLParser } from "fast-xml-parser";

const BASE = "https://telemetriaws1.ana.gov.br/ServiceANA.asmx";
const parser = new XMLParser({ ignoreAttributes: true, parseTagValue: false, removeNSPrefix: true });

export type DailyRow = { day: string; cm: number; source: "consistida" | "porto" | "bruta" | "telemetria" | "sgb" };
export type Reading = { at: string; cm: number };

/** Recolhe todos os elementos com o nome pedido, em qualquer profundidade do diffgram. */
function collect(node: unknown, name: string, out: Record<string, string>[] = []): Record<string, string>[] {
  if (Array.isArray(node)) for (const n of node) collect(n, name, out);
  else if (node && typeof node === "object")
    for (const [k, v] of Object.entries(node)) {
      if (k === name) out.push(...((Array.isArray(v) ? v : [v]) as Record<string, string>[]));
      else collect(v, name, out);
    }
  return out;
}

const num = (x: unknown) => {
  if (typeof x !== "string" || !x.trim()) return null;
  const n = Number(x.replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

/** Cada registro é um mês, com as colunas Cota01 a Cota31 em centímetros. */
export function parseHistory(xml: string): DailyRow[] {
  const best = new Map<string, DailyRow>();
  for (const r of collect(parser.parse(xml), "SerieHistorica")) {
    const m = /^(\d{4})-(\d{2})/.exec(String(r.DataHora ?? "").trim());
    if (!m) continue;
    const source = String(r.NivelConsistencia).trim() === "2" ? "consistida" : "bruta";
    const days = new Date(Date.UTC(+m[1], +m[2], 0)).getUTCDate();
    for (let d = 1; d <= days; d++) {
      const cm = num(r[`Cota${String(d).padStart(2, "0")}`]);
      if (cm === null) continue;
      const day = `${m[1]}-${m[2]}-${String(d).padStart(2, "0")}`;
      const old = best.get(day);
      if (!old || (old.source === "bruta" && source === "consistida")) best.set(day, { day, cm, source });
    }
  }
  return [...best.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
}

/** Leituras automáticas. A ANA informa o horário de Brasília. */
export function parseTelemetry(xml: string): Reading[] {
  const byTime = new Map<string, Reading>();
  for (const r of collect(parser.parse(xml), "DadosHidrometereologicos")) {
    const cm = num(r.Nivel);
    const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/.exec(String(r.DataHora ?? "").trim());
    if (cm !== null && m) {
      const at = `${m[1]}T${m[2]}:00-03:00`;
      byTime.set(at, { at, cm });
    }
  }
  return [...byTime.values()].sort((a, b) => (a.at < b.at ? -1 : 1));
}

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  const i = s.length >> 1;
  return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
};

/**
 * Descarta leituras com defeito do sensor: fora da faixa histórica (com 2 m de folga)
 * ou a mais de 1,5 m da mediana do próprio dia.
 */
export function cleanReadings(rs: Reading[], range: { min: number; max: number } | null): Reading[] {
  const inRange = range ? rs.filter((r) => r.cm >= range.min - 200 && r.cm <= range.max + 200) : rs;
  const days = new Map<string, number[]>();
  for (const r of inRange) days.set(r.at.slice(0, 10), [...(days.get(r.at.slice(0, 10)) ?? []), r.cm]);
  const med = new Map([...days].map(([d, v]) => [d, median(v)]));
  return inRange.filter((r) => Math.abs(r.cm - med.get(r.at.slice(0, 10))!) <= 150);
}

export function dailyFromReadings(rs: Reading[]): DailyRow[] {
  const days = new Map<string, number[]>();
  for (const r of rs) days.set(r.at.slice(0, 10), [...(days.get(r.at.slice(0, 10)) ?? []), r.cm]);
  return [...days].map(([day, v]) => ({ day, cm: Math.round(median(v)), source: "telemetria" as const }));
}

const br = (iso: string) => iso.split("-").reverse().join("/");

export class RateLimited extends Error {}

const GAP = 1200;
let queue: Promise<unknown> = Promise.resolve();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A ANA recusa rajadas (429): um pedido por vez, com intervalo, e no máximo duas novas tentativas. */
function get(op: string, params: Record<string, string>, timeout = 90_000): Promise<string> {
  const job = queue.then(async () => {
    for (let attempt = 0; ; attempt++) {
      let res: Response;
      try {
        res = await fetch(`${BASE}/${op}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(timeout), cache: "no-store" });
        if (res.ok) { const text = await res.text(); await wait(GAP); return text; }
      } catch (e) {
        if (attempt === 2) throw e;
        await wait(5000 * (attempt + 1));
        continue;
      }
      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable || attempt === 2) throw res.status === 429 ? new RateLimited(`ANA limitou os pedidos em ${op}`) : new Error(`ANA respondeu ${res.status} em ${op}`);
      const after = Number(res.headers.get("retry-after"));
      await wait(Math.min(after > 0 ? after * 1000 : 5000 * (attempt + 1), 30_000));
    }
  });
  queue = job.catch(() => {});
  return job;
}

export const fetchHistory = async (code: string, from: string) =>
  parseHistory(await get("HidroSerieHistorica", { codEstacao: code, dataInicio: br(from), dataFim: "", tipoDados: "1", nivelConsistencia: "" }));

export const fetchTelemetry = async (code: string, from: string, to: string) =>
  parseTelemetry(await get("DadosHidrometeorologicos", { codEstacao: code, dataInicio: br(from), dataFim: br(to) }, 45_000));
