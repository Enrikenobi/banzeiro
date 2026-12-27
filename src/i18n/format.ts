import { fromDay } from "@/lib/series";
import { LOCALE, type Lang } from "./index";

export const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

export function formatter(lang: Lang) {
  const loc = LOCALE[lang];
  const n = (x: number, d = 0) => new Intl.NumberFormat(loc, { minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
  const date = (day: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(loc, { ...o, timeZone: "UTC" }).format(fromDay(day));
  const minus = (s: string) => s.replace("-", "−");
  return {
    n,
    /** Cota em metros, com duas casas. */
    m: (cm: number) => `${minus(n(cm / 100, 2))}\u00a0m`,
    mNum: (cm: number) => minus(n(cm / 100, 2)),
    /** Diferença sem sinal: centímetros abaixo de 1 m, metros acima. */
    diff: (cm: number) => (Math.abs(cm) < 99.5 ? `${n(Math.abs(cm))}\u00a0cm` : `${n(Math.abs(cm) / 100, 2)}\u00a0m`),
    signed: (cm: number) => `${Math.round(cm) > 0 ? "+" : Math.round(cm) < 0 ? "−" : ""}${Math.abs(cm) < 99.5 ? `${n(Math.abs(cm))}\u00a0cm` : `${n(Math.abs(cm) / 100, 2)}\u00a0m`}`,
    pct: (x: number) => `${n(x * 100)}%`,
    long: (day: number) => date(day, { day: "numeric", month: "long", year: "numeric" }),
    short: (day: number) => date(day, { day: "numeric", month: "short", year: "numeric" }),
    dayMonth: (day: number) => date(day, { day: "numeric", month: "long" }),
    dayMon: (day: number) => date(day, { day: "numeric", month: "short" }),
    month: (m: number) => date(Math.round(Date.UTC(2001, m, 15) / 86_400_000), { month: "short" }).replace(".", ""),
    weekday: (day: number) => date(day, { weekday: "short" }).replace(".", ""),
    monYear: (day: number) => date(day, { month: "short", year: "numeric" }),
    time: (iso: string) => new Intl.DateTimeFormat(loc, { hour: "2-digit", minute: "2-digit", timeZone: "America/Manaus" }).format(new Date(iso)),
  };
}
export type Fmt = ReturnType<typeof formatter>;
