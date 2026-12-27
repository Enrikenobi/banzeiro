"use client";
import { useEffect, useState } from "react";
import { dicts, type Lang } from "@/i18n";
import { fill, formatter } from "@/i18n/format";
import { outlookNow, type Day, type Hour, type Kind } from "@/lib/weather";

/** Hora de Manaus e o tempo previsto para ela. Também diz à cena que céu desenhar. */
export function SkyNow({ lang, hours }: { lang: Lang; hours: Hour[] }) {
  const [now, set] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => set(Date.now());
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);
  const w = now === null ? null : outlookNow(hours, now / 3_600_000), kind = w?.now.kind;
  useEffect(() => {
    const d = document.documentElement;
    const val = kind ? (w?.wet && kind !== "storm" ? "rain" : kind === "rain" && !w?.wet ? "cloudy" : kind) : null;
    const put = () => {
      if (val) { if (d.dataset.weather !== val) d.dataset.weather = val; } else delete d.dataset.weather;
    };
    put();
    const mo = new MutationObserver(put);
    mo.observe(d, { attributes: true, attributeFilter: ["data-weather", "lang"] });
    return () => { mo.disconnect(); delete d.dataset.weather; };
  }, [kind, w?.wet]);
  if (now === null) return <p className="sky-now sky-now-empty" aria-hidden>{"\u00a0"}</p>;
  const t = dicts[lang].weather, f = formatter(lang);
  const time = (at: number) => f.time(new Date(at * 3_600_000).toISOString());
  const rain = w && (w.wet ? t.wet : w.next !== null ? fill(t.rainAt, { time: time(w.next) }) : fill(t.dry, { time: time(Math.floor(now / 3_600_000) + 12) }));
  return <p className="sky-now"><b>{fill(t.place, { time: f.time(new Date(now).toISOString()) })}</b>{w && <>{lang === "zh" ? "，" : ", "}{fill(t.temp, { v: f.n(w.now.temp) })}{lang === "zh" ? "，" : ", "}{rain}</>}</p>;
}

const CLOUD = "M9 25a6 6 0 0 1 .6-12A8.5 8.5 0 0 1 26 11.500a6.800 6.800 0 0 1 .5 13.500Z";
export function WeatherIcon({ kind }: { kind: Kind }) {
  const sun = kind === "clear" || kind === "partly", wet = kind === "rain" || kind === "storm";
  return (
    <svg viewBox="0 0 36 36" width="40" height="40" aria-hidden className="w-icon">
      {sun && <circle cx={kind === "clear" ? 18 : 24} cy={kind === "clear" ? 18 : 12} r={kind === "clear" ? 9 : 7} fill="var(--amarelo)" />}
      {kind !== "clear" && <path d={CLOUD} transform={kind === "partly" ? "translate(0 4)" : undefined} className={wet ? "w-dark" : "w-cloud"} />}
      {wet && <path d={kind === "storm" ? "M10 28l-2 5M27 28l-2 5" : "M11 28l-2 5M18 28l-2 5M25 28l-2 5"} stroke="var(--c-main)" strokeWidth="2.4" strokeLinecap="round" />}
      {kind === "storm" && <path d="M19 21l-5 7h4l-2 6 7-8h-4l3-5Z" fill="var(--amarelo)" />}
    </svg>
  );
}

/** Os próximos dias. A cada dia que vira, a página já vem refeita do servidor. */
export function WeatherDays({ lang, days }: { lang: Lang; days: Day[] }) {
  const t = dicts[lang].weather, f = formatter(lang);
  return (
    <section>
      <h2>{t.title}</h2>
      <ol className="w-days">
        {days.map((d, i) => (
          <li key={d.day} className={i === 0 ? "w-today" : undefined}>
            <b>{i === 0 ? t.today : f.weekday(d.day)}</b><WeatherIcon kind={d.kind} />
            <span className="w-kind">{t.kinds[d.kind]}</span>
            <span className="w-temp"><b>{f.n(d.hi)}°</b> {f.n(d.lo)}°</span>
            <span className={d.rain >= 1 ? "w-rain w-wet" : "w-rain"}>{d.rain < 1 ? t.noRain : `${f.n(d.rain)}\u00a0mm`}</span>
          </li>
        ))}
      </ol>
      <p className="sub"><a href="https://www.met.no/en">{t.credit}</a></p>
    </section>
  );
}
