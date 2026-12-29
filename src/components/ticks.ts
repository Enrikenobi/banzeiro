import { dayOf, fromDay, yearOf } from "@/lib/series";
import type { Fmt } from "@/i18n/format";

/** Os valores ficam no CSS, um para o modo claro e outro para o escuro. */
export const COLORS = { main: "var(--c-main)", red: "var(--c-red)", green: "var(--c-green)", ochre: "var(--c-ochre)", negro: "var(--c-negro)", solimoes: "var(--c-solimoes)", band: "var(--c-band)" };
/** Cor de cada rio em gráficos e marcadores. */
export const RIVER = { negro: "var(--r-negro)", solimoes: "var(--r-solimoes)", amazonas: "var(--r-amazonas)", madeira: "var(--r-madeira)", purus: "var(--r-purus)", jurua: "var(--r-jurua)", japura: "var(--r-japura)", javari: "var(--r-javari)", uaupes: "var(--r-uaupes)", sucunduri: "var(--r-sucunduri)", jutai: "var(--r-jutai)", ica: "var(--r-ica)", icana: "var(--r-icana)", tarauaca: "var(--r-tarauaca)", uatuma: "var(--r-uatuma)" };
/** Anos na comparação: o atual na cor do rio, a maior cheia em azul e a maior seca em vermelho. */
export const SLOTS = ["", COLORS.main, COLORS.red, COLORS.green];

/** Marcas do eixo para dias do calendário (0 a 364). */
export const calendarTicks = (f: Fmt) => Array.from({ length: 12 }, (_, m) => ({ x: dayOf(2001, m, 1) - dayOf(2001, 0, 1), label: f.month(m) }));

export function dayTicks(a: number, b: number, f: Fmt) {
  const span = b - a;
  const out: { x: number; label: string }[] = [];
  if (span <= 120) {
    const step = Math.max(1, Math.round(span / 7));
    for (let d = b; d >= a; d -= step) out.unshift({ x: d, label: f.dayMon(d) });
  } else if (span <= 900) {
    const s = fromDay(a);
    for (let i = 1; ; i++) {
      const d = dayOf(s.getUTCFullYear(), s.getUTCMonth() + i, 1);
      if (d > b) break;
      out.push({ x: d, label: f.month(fromDay(d).getUTCMonth()) + (fromDay(d).getUTCMonth() === 0 ? ` ${yearOf(d)}` : "") });
    }
  } else {
    const years = span / 365;
    const step = years > 60 ? 10 : years > 25 ? 5 : years > 12 ? 2 : 1;
    for (let y = Math.ceil(yearOf(a) / step) * step; y <= yearOf(b); y += step) out.push({ x: dayOf(y, 0, 1), label: String(y) });
  }
  return out;
}
