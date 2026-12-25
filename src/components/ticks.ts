import { dayOf, fromDay, yearOf } from "@/lib/series";
import type { Fmt } from "@/i18n/format";

export const COLORS = { main: "#1F5FA8", red: "#C2331D", green: "#0E8A66", ochre: "#B9780A", negro: "#8A3F1C", solimoes: "#C98A1E", band: "#3E7F6B" };
/** Cor de cada rio em gráficos e marcadores. */
export const RIVER = { negro: "#7A3A1E", solimoes: "#BF7F1D", amazonas: "#A06A2C" };
export const SLOTS = [COLORS.main, COLORS.red, COLORS.green, COLORS.ochre];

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
