import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { dicts, isLang, type Dict } from "@/i18n";
import { fill, formatter, type Fmt } from "@/i18n/format";
import { today, type Today } from "@/lib/analysis";
import { getSeries } from "@/lib/data";
import { yearOf } from "@/lib/series";
import { NEGRO, SOLIMOES, stationBySlug, type River, type Station } from "@/lib/stations";

const W = 1200, H = 630;
const TONE: Record<River, { bg: string; ink: string; line: string }> = {
  negro: { bg: "#381C12", ink: "#FFFFFF", line: "#6B3B25" },
  solimoes: { bg: "#C88E42", ink: "#24130A", line: "#E3B06C" },
  amazonas: { bg: "#AA834B", ink: "#1C0E06", line: "#C5A26C" },
  madeira: { bg: "#B9794B", ink: "#1C0E06", line: "#D39C72" },
  purus: { bg: "#A98F4E", ink: "#1C0E06", line: "#C6AE72" },
  jurua: { bg: "#B08560", ink: "#1C0E06", line: "#CBA583" },
  japura: { bg: "#BE8750", ink: "#1C0E06", line: "#D8AA7C" },
  javari: { bg: "#A18A5C", ink: "#1C0E06", line: "#C0AB80" },
  uaupes: { bg: "#4B2B1D", ink: "#FFFFFF", line: "#7C4D37" },
  sucunduri: { bg: "#40301F", ink: "#FFFFFF", line: "#6E5638" },
  jutai: { bg: "#452A1E", ink: "#FFFFFF", line: "#6E4C38" },
  ica: { bg: "#B98A50", ink: "#1C0E06", line: "#8A5F33" },
  icana: { bg: "#4A2A22", ink: "#FFFFFF", line: "#7A4C40" },
  tarauaca: { bg: "#B0834E", ink: "#1C0E06", line: "#8A5F33" },
  uatuma: { bg: "#3B2E26", ink: "#FFFFFF", line: "#6A574A" },
};
const load = (name: string) => readFile(join(process.cwd(), "assets", name));
let kept: Promise<[Buffer, Buffer, Buffer, Buffer, string]> | undefined;
const assets = () => (kept ??= Promise.all([load("fontes/atkinson-400.woff"), load("fontes/atkinson-700.woff"), load("fontes/noto-sc-400.woff"), load("fontes/noto-sc-700.woff"), load("letreiro.png").then((b) => `data:image/png;base64,${b.toString("base64")}`)]).catch((e) => { kept = undefined; throw e; }));

type Side = { station: Station; now: Today };
const trend = (now: Today, t: Dict, f: Fmt) => now.d7 === null ? "" : Math.abs(now.d7) < 2 ? t.home.steady : fill(now.d7 > 0 ? t.home.rose : t.home.fell, { v: f.diff(now.d7) });
const wave = (w: number) => `M0 26V14${Array.from({ length: Math.ceil(w / 100) }, () => "q25-22 50 0t50 0").join("")}V26Z`;

/** Uma margem do cartão: o rio na cor dele, o nome da cidade e a cota do dia. */
function Water({ side: { station, now }, t, f, width, big }: { side: Side; t: Dict; f: Fmt; width: number; big: boolean }) {
  const c = TONE[station.river];
  return (
    <div style={{ display: "flex", flexDirection: "column", width, color: c.ink }}>
      <svg width={width} height="26" viewBox={`0 0 ${width} 26`}><path d={wave(width)} fill={c.bg} /></svg>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, marginTop: -1, background: c.bg, padding: "18px 56px 0" }}>
        <div style={{ display: "flex", flexDirection: big ? "row" : "column", gap: big ? 14 : 0, fontSize: 42, lineHeight: 1.2 }}><span style={{ fontWeight: 700 }}>{t.river[station.river]}</span><span>{station.name}</span></div>
        <div style={{ display: "flex", alignItems: "flex-end", fontSize: big ? 218 : 158, fontWeight: 700, lineHeight: 1, letterSpacing: "-0.03em", margin: big ? "8px 0 10px" : "14px 0 14px" }}>{f.mNum(now.cm)}<span style={{ fontSize: big ? 84 : 62, fontWeight: 400, marginLeft: 14, marginBottom: big ? 16 : 11, letterSpacing: 0 }}>m</span></div>
        <div style={{ display: "flex", fontSize: 40, fontWeight: 700 }}>{trend(now, t, f)}</div>
        <div style={{ display: "flex", fontSize: 32, marginTop: 10 }}>{fill(t.updated, { date: big ? f.long(now.day) : f.short(now.day) })}</div>
      </div>
    </div>
  );
}

/** A régua da estação, com a água na altura de hoje entre a menor e a maior cota já medida. */
function Gauge({ now, river, f }: { now: Today; river: River; f: Fmt }) {
  const lo = Math.floor(now.recordMin.min / 100), hi = Math.ceil(now.recordMax.max / 100), h = 440;
  const y = (cm: number) => h - ((cm / 100 - lo) / Math.max(1, hi - lo)) * h;
  const mark = (cm: number, year: number) => <div style={{ position: "absolute", display: "flex", right: 138, top: 48 + y(cm) - 22, fontSize: 28, background: TONE[river].bg, color: TONE[river].ink, padding: "2px 12px", borderRadius: 8 }}>{f.m(cm)} ({year})</div>;
  return (
    <div style={{ position: "absolute", right: 0, top: 0, width: 420, height: H, display: "flex" }}>
      {mark(now.recordMax.max, yearOf(now.recordMax.maxDay))}{mark(now.recordMin.min, yearOf(now.recordMin.minDay))}
      <div style={{ position: "absolute", right: 48, top: 40, width: 82, height: h + 16, display: "flex", background: "#FCF9F3", border: "8px solid #155863", borderRadius: 10, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: h - y(now.cm), background: river === "negro" ? "#723418" : "#B87B1B", display: "flex" }} />
        <svg width="66" height={h} viewBox={`0 0 66 ${h}`} style={{ position: "absolute", left: 0, top: 0 }}>
          {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((m) => <rect key={m} x="0" y={y(m * 100) - 1.5} width={m % 5 === 0 ? 34 : 18} height="3" fill="#1E1915" />)}
          {[now.recordMax.max, now.recordMin.min].map((cm) => <rect key={cm} x="0" y={y(cm) - 3} width="66" height="6" fill="#B8331B" />)}
        </svg>
      </div>
      <svg width="46" height="52" viewBox="0 0 46 52" style={{ position: "absolute", right: 6, top: 48 + y(now.cm) - 26 }}><path d="M2 26 44 2V50Z" fill="#E9AA28" stroke="#1E1915" strokeWidth="3" /></svg>
    </div>
  );
}

/**
 * Cartão que aparece quando alguém compartilha um link: /cartao/pt/manaus/2026-12-27.png.
 * O dia no endereço só serve para o WhatsApp e as redes buscarem uma imagem nova; o desenho usa a última leitura.
 */
export async function GET(_: Request, { params }: { params: Promise<{ lang: string; station: string; file: string }> }) {
  const { lang, station: slug, file } = await params;
  const picked = slug === "inicio" ? [NEGRO, SOLIMOES] : [stationBySlug(slug)];
  if (!isLang(lang) || !/^\d{4}-\d\d-\d\d\.png$/.test(file) || !picked[0]) return new Response(null, { status: 404 });
  const t = dicts[lang], f = formatter(lang);
  const sides = (await Promise.all((picked as Station[]).map(async (station) => ({ station, now: today(await getSeries(station.code)) })))).filter((s): s is Side => s.now !== null);
  if (!sides.length) return Response.redirect(new URL("/og.jpg", _.url));
  const [a4, a7, n4, n7, sign] = await assets();
  const one = sides.length === 1;
  return new ImageResponse(
    <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: "#EAE3D5", fontFamily: "Atkinson, Noto", position: "relative" }}>
      <div style={{ display: "flex", alignItems: "center", height: 144, padding: "0 56px" }}><img src={sign} width={300} height={80} alt="" /><span style={{ fontSize: 30, color: "#133B2E", marginLeft: 28 }}>banzeiro-am.vercel.app</span></div>
      <div style={{ display: "flex", flexGrow: 1 }}>{sides.map((s) => <Water key={s.station.slug} side={s} t={t} f={f} width={W / sides.length} big={one} />)}</div>
      {one && <Gauge now={sides[0].now} river={sides[0].station.river} f={f} />}
    </div>,
    { width: W, height: H, headers: { "Cache-Control": "public, max-age=3600, s-maxage=900, stale-while-revalidate=86400" },
      fonts: [{ name: "Atkinson", data: a4, weight: 400 }, { name: "Atkinson", data: a7, weight: 700 }, { name: "Noto", data: n4, weight: 400 }, { name: "Noto", data: n7, weight: 700 }] },
  );
}
