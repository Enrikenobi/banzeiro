import { getDocumentProxy } from "unpdf";
import type { DailyRow } from "./ana";

const BASE = "https://sace.sgb.gov.br/";

export type BulletinRow = { name: string; day: string; cm: number };
type Item = { str: string; x: number; y: number };

const get = async (path: string) => {
  const res = await fetch(BASE + path, { signal: AbortSignal.timeout(60_000), cache: "no-store" });
  if (!res.ok) throw new Error(`SGB respondeu ${res.status}`);
  return res;
};

/** Endereços dos boletins na página do SGB, do mais antigo ao mais novo. O nome do arquivo começa pela data. */
export function parseList(html: string): { day: string; url: string }[] {
  const urls = new Set([...html.matchAll(/boletins\/Amazonas\/20\d{6}_[^'"<>]*?\.pdf/g)].map((m) => m[0]));
  return [...urls].sort().map((url) => { const d = url.slice(18, 26); return { day: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`, url }; });
}

export async function listBulletins() {
  const list = parseList(await (await get("amazonas_boletins.php")).text());
  if (!list.length) throw new Error("A página de boletins do SGB mudou de formato");
  return list;
}

/**
 * Linhas "Estação (Rio) data cota data da máxima ..." das tabelas do boletim.
 * O PDF guarda pedaços de texto soltos, então cada linha é remontada pela altura na página.
 */
export function rowsFromItems(items: Item[]): BulletinRow[] {
  const lines: Item[][] = [];
  for (const it of items.filter((i) => i.str.trim()).sort((a, b) => b.y - a.y)) {
    const line = lines[lines.length - 1];
    if (line && Math.abs(line[0].y - it.y) < 3) line.push(it);
    else lines.push([it]);
  }
  return lines.flatMap((l) => {
    const text = l.sort((a, b) => a.x - b.x).map((i) => i.str).join(" ").replace(/\s+/g, " ").trim();
    const m = /^(.+?\)) (\d\d)\/(\d\d)\/(\d\d) (-?\d+(?:,\d+)?) \d\d\/\d\d\/\d\d /.exec(text);
    return m ? [{ name: m[1], day: `20${m[4]}-${m[3]}-${m[2]}`, cm: Number(m[5].replace(",", ".")) }] : [];
  });
}

export async function readBulletin(data: Uint8Array): Promise<BulletinRow[]> {
  const pdf = await getDocumentProxy(data);
  const out: BulletinRow[] = [];
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      const { items } = await (await pdf.getPage(n)).getTextContent();
      out.push(...rowsFromItems(items.flatMap((i) => ("str" in i ? [{ str: i.str, x: i.transform[4], y: i.transform[5] }] : []))));
    }
  } finally { await pdf.loadingTask.destroy(); }
  if (!out.length) throw new Error("O boletim do SGB mudou de formato");
  return out;
}
export const fetchBulletin = async (url: string) => readBulletin(new Uint8Array(await (await get(url)).arrayBuffer()));

const plain = (s: string) => s.normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase();

/**
 * Cotas de uma estação, com os boletins do mais antigo ao mais novo. Às vezes o boletim repete a cota
 * da semana anterior com data nova; valor idêntico em data diferente é descartado.
 */
export function readingsFrom(bulletins: BulletinRow[][], name: string): DailyRow[] {
  const out = new Map<string, DailyRow>();
  let prev: BulletinRow | undefined;
  for (const b of bulletins) {
    const row = b.find((r) => plain(r.name) === plain(name));
    if (!row) continue;
    if (prev?.cm !== row.cm) out.set(row.day, { day: row.day, cm: row.cm, source: "sgb" });
    prev = row;
  }
  return [...out.values()];
}
