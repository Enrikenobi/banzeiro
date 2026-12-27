import type { Dict, Lang } from "@/i18n";
import { fill, type Fmt } from "@/i18n/format";
import type { Today } from "@/lib/analysis";
import { yearOf } from "@/lib/series";
import type { Station } from "@/lib/stations";
import type { Hour } from "@/lib/weather";
import { daysSince, LATE } from "@/lib/late";
import { Lettering } from "./Lettering";
import { CountUp, RiverTouch, SceneClock } from "./Motion";
import { Birds, Boat, BoatLights, BoatSmall, BoatSmallLights, Boto, Canoe, Clouds, CraftGlow, Drops, Forest, Glitter, House, Jumper, Matupa, Meeting, Moon, Rain, Sun, Wake, WakeFast } from "./Scene";
import { TopLevel } from "./TopLevel";
import { SkyNow } from "./Weather";

export type Side = { station: Station; now: Today | null; read?: { day: number; time: string } };

// Alturas da cena, em % a partir do fundo: a mínima histórica e a cheia histórica.
const LOW = 38, HIGH = 63;
const pos = (cm: number, now: Today) => LOW + ((cm - now.recordMin.min) / Math.max(1, now.recordMax.max - now.recordMin.min)) * (HIGH - LOW);

/** Quanto mais o rio sobe em 7 dias, mais depressa a água corre: parado, a 60% do passo normal; subindo 1,5 m ou mais, ao dobro. */
const paceNum = (d7: number) => Math.min(2, Math.max(0.6, 0.6 + d7 / 107));
const pace = (d7: number) => paceNum(d7).toFixed(2);

/** O encontro das águas: cada rio na altura real de hoje, com a régua do porto entre os dois. */
export function Encontro({ lang, t, f, sides, hours }: { lang: Lang; t: Dict; f: Fmt; sides: [Side, Side]; hours: Hour[] }) {
  const levelL = sides[0].now ? pos(sides[0].now.cm, sides[0].now) : LOW + 8;
  const levelR = sides[1].now ? pos(sides[1].now.cm, sides[1].now) : LOW + 8;
  // Correnteza de cada rio hoje: o Solimões corre bem mais depressa que o Negro, e acelera na enchente.
  const pL = paceNum(sides[0].now?.d7 ?? 0), pR = paceNum(sides[1].now?.d7 ?? 0);
  const flowL = 0.85 + (pL - 0.6) * 0.25;
  const flowR = 1.45 + (pR - 0.6) * 0.55;
  // Duração do trajeto completo (em s): cada embarcação sente o motor/remo e a correnteza a favor ou contra.
  const tBoat = (60 * (0.84 + 0.12 * flowR) / (0.9 + 0.1 * flowL)).toFixed(1);
  const tSmall = (34 / (0.76 + 0.16 * flowR)).toFixed(1);
  const tCanoe = (76 / (0.72 + 0.18 * flowR)).toFixed(1);
  const tMatupa = (96 / (0.55 + 0.3 * flowR)).toFixed(1);
  const tMatupa2 = (114 / (0.55 + 0.3 * flowR)).toFixed(1);
  const tStroke = (2.75 - (pR - 0.6) * 0.32).toFixed(2);
  const crossStyle = {
    "--lvl-l": `${levelL}%`,
    "--lvl-r": `${levelR}%`,
    "--dy": `${(levelL - levelR).toFixed(2)}%`,
    "--dy-rev": `${(levelR - levelL).toFixed(2)}%`,
    "--t-boat": `${tBoat}s`,
    "--t-small": `${tSmall}s`,
    "--t-canoe": `${tCanoe}s`,
    "--t-matupa": `${tMatupa}s`,
    "--t-matupa2": `${tMatupa2}s`,
    "--t-stroke": `${tStroke}s`,
  } as React.CSSProperties;
  return (
    <section className="encontro">
      <SceneClock />
      <RiverTouch />
      <div className="sky">
        <h1><Lettering id="lt" /><span className="vh">{t.title}</span></h1>
        <p>{t.tagline}</p>
        <SkyNow lang={lang} hours={hours} />
      </div>
      <Sun />
      <Moon />
      <Clouds />
      <Birds />
      <Forest />
      <Rain />
      <div className="crossing" style={crossStyle} aria-hidden>
        <div className="lane lane-b"><div className="boat-sm"><BoatSmall /><BoatSmallLights /><WakeFast /></div></div>
        <div className="lane lane-matupa"><Matupa /></div>
        <div className="lane lane-matupa lane-matupa-2"><Matupa /></div>
        <div className="lane lane-a"><div className="boat"><Boat /><BoatLights /><Wake /></div></div>
        <div className="lane lane-canoe"><Canoe /></div>
      </div>
      {sides.map((s, i) => <Water key={s.station.slug} side={s} level={i === 0 ? levelL : levelR} t={t} f={f} right={i === 1} />)}
      <div className="crossing crossing-glow" style={crossStyle} aria-hidden>
        <div className="lane lane-b"><CraftGlow kind="small" /></div>
        <div className="lane lane-a"><CraftGlow kind="big" /></div>
        <div className="lane lane-canoe"><CraftGlow kind="canoe" /></div>
      </div>
      <Meeting />
      <Regua sides={sides} f={f} />
      <TopLevel watch=".encontro" items={sides.flatMap((s) => (s.now ? [[t.river[s.station.river].replace(/^R[ií]o /, "").replace(" River", ""), f.m(s.now.cm)] as [string, string]] : []))} />
    </section>
  );
}

function Water({ side: { station, now, read }, level, t, f, right }: { side: Side; level: number; t: Dict; f: Fmt; right: boolean }) {
  const mean = now ? now.cm - now.dateMean : 0;
  const days = now ? daysSince(now.day) : 0;
  return (
    <div className={`water water-${station.river} ${right ? "right" : "left"}`} style={{ "--level": `${level}%`, "--sink": `${((1 - LOW / level) * 100).toFixed(1)}%`, "--pace": pace(now?.d7 ?? 0) } as React.CSSProperties}>
      {now && (
        <>
          <p className={`mark high ${now.cm >= now.recordMax.max ? "in" : ""}`} style={{ bottom: `${HIGH}%` }}><span>{t.home.recordHigh}</span> {f.m(now.recordMax.max)} <span className="yr">{yearOf(now.recordMax.maxDay)}</span></p>
          <p className="mark low" style={{ bottom: `${LOW}%` }}><span>{t.home.recordLow}</span> {f.m(now.recordMin.min)} <span className="yr">{yearOf(now.recordMin.minDay)}</span></p>
        </>
      )}
      <div className="body">
        <div className="wave-clip wave-far" aria-hidden><Wave /></div>
        {right ? <Boto /> : <Jumper />}
        {right && <div className="afloat" aria-hidden><House /></div>}
        <div className="wave-clip" aria-hidden><Wave /></div>
        <div className="flow" aria-hidden><svg className="ripples"><defs><pattern id={right ? "rp-r" : "rp-l"} width="260" height="96" patternUnits="userSpaceOnUse">
          <path d="M14 20q14-9 28 0t28 0M150 44q12-8 24 0t24 0M54 74q12-8 24 0t24 0 24 0" fill="none" strokeWidth="2.5" strokeLinecap="round" /></pattern></defs><rect width="100%" height="100%" fill={`url(#${right ? "rp-r" : "rp-l"})`} /></svg><Drops id={right ? "dr" : "dl"} /><Glitter houseGlow={right} /></div>
      </div>
      <div className="read">
        <h2>{t.river[station.river]} <span>{station.name}</span></h2>
        {now ? (
          <>
            <p className="level"><span className="vh">{f.mNum(now.cm)}</span><CountUp texts={steps(now, f)} /><small> m</small></p>
            <p className="trend">{now.d7 === null ? null : Math.abs(now.d7) < 2 ? t.home.steady : fill(now.d7 > 0 ? t.home.rose : t.home.fell, { v: f.diff(now.d7) })}</p>
            <p>{Math.abs(mean) < 3 ? t.home.onMean : fill(mean > 0 ? t.home.aboveMean : t.home.belowMean, { v: f.diff(mean) })}</p>
            <p className="when">{days >= LATE ? <span className="late">{fill(t.updated, { date: f.long(now.day) })}, {fill(t.daysAgo, { n: f.n(days) })}</span> : read ? fill(t.updatedAt, { date: f.dayMonth(read.day), time: read.time }) : fill(t.updated, { date: f.long(now.day) })}</p>
          </>
        ) : <p>{t.noData}</p>}
      </div>
    </div>
  );
}

const Wave = () => <svg className="wave" viewBox="0 0 800 14" preserveAspectRatio="none"><path d="M0 14V8q25-12 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0V14Z" /></svg>;

/** Da menor cota já medida até a de hoje, já formatado no servidor. É o mesmo caminho que a água faz na cena. */
const steps = (now: Today, f: Fmt) => { const a = now.recordMin.min; return Array.from({ length: 41 }, (_, i) => f.mNum(a + ((now.cm - a) * i) / 40)); };

function Regua({ sides, f }: { sides: [Side, Side]; f: Fmt }) {
  return (
    <div className="regua" aria-hidden>
      {sides.map(({ now, station }, i) => {
        if (!now) return null;
        const lo = Math.floor(now.recordMin.min / 100), hi = Math.ceil(now.recordMax.max / 100);
        return (
          <div key={station.slug} className={i ? "scale r" : "scale l"}>
            {Array.from({ length: hi - lo + 1 }, (_, k) => lo + k).map((m) => (
              <span key={m} className={m % 5 === 0 ? "maj" : ""} style={{ bottom: `${pos(m * 100, now)}%` }}>{m % 5 === 0 ? f.n(m) : null}</span>
            ))}
            <span className="rec" style={{ bottom: `${pos(now.recordMax.max, now)}%` }} />
            <span className="rec" style={{ bottom: `${pos(now.recordMin.min, now)}%` }} />
            <span className="now" style={{ bottom: `${pos(now.cm, now)}%` }} />
          </div>
        );
      })}
    </div>
  );
}
