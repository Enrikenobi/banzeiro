/** Desenhos da página inicial: mata, barco de recreio, casa flutuante e o encontro das duas águas. */

// Sorteio com semente fixa: o desenho sai igual no servidor e no navegador.
function rng(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
const n = (x: number) => Math.round(x * 10) / 10;
const W = 1600, H = 440;

type Dot = [x: number, y: number, r: number];
const blob = (dots: Dot[]) => dots.map(([x, y, r]) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r * 0.82)} 0 1 1 ${n(r * 2)} 0a${n(r)} ${n(r * 0.82)} 0 1 1 ${n(-r * 2)} 0`).join("");

function crowns(seed: number, y: number, amp: number, r0: number, r1: number, step: number) {
  const r = rng(seed), base: Dot[] = [], light: Dot[] = [];
  for (let x = -20; x < W + 40; x += step * (0.6 + r() * 0.8)) {
    const rad = r0 + r() * (r1 - r0), cy = y + Math.sin(x / 130 + seed) * amp + (r() - 0.5) * amp;
    base.push([x, cy, rad]);
    if (r() > 0.25) light.push([x - rad * 0.22, cy - rad * 0.3, rad * 0.52]);
  }
  return { base: blob(base), light: blob(light), fill: `M0 ${y}H${W}V${H}H0Z` };
}

/** Samaúma: tronco claro com sapopemas e copa em guarda-chuva acima da mata. */
function samauma(x: number, top: number, s: number, seed: number) {
  const r = rng(seed), a: Dot[] = [], b: Dot[] = [];
  for (let i = -4; i <= 4; i++) {
    const cx = x + i * 17 * s + (r() - 0.5) * 8, cy = top + 22 * s + Math.abs(i) ** 1.6 * 2.2 * s, rad = (21 - Math.abs(i) * 1.6) * s;
    a.push([cx, cy, rad]);
    if (i % 2 === 0) b.push([cx - 3 * s, cy - 6 * s, rad * 0.6]);
  }
  const y0 = top + 34 * s;
  return {
    crown: blob(a), light: blob(b),
    trunk: `M${n(x - 4 * s)} ${n(y0)}L${n(x - 5 * s)} ${H - 60}L${n(x - 26 * s)} ${H}H${n(x + 26 * s)}L${n(x + 5 * s)} ${H - 60}L${n(x + 4 * s)} ${n(y0)}ZM${n(x)} ${n(y0 + 40 * s)}L${n(x - 40 * s)} ${n(y0)}L${n(x)} ${n(y0 + 30 * s)}L${n(x + 42 * s)} ${n(y0 - 2)}Z`,
  };
}

/** Açaizeiro: estipe fino e folhas em arco. */
function acai(x: number, top: number, s: number) {
  const leaves = [-1, -0.72, -0.42, -0.12, 0.2, 0.5, 0.8, 1.05].map((k) => {
    const ex = x + k * 40 * s, ey = top + (Math.abs(k) ** 1.7 * 30 - 22) * s;
    return `M${n(x)} ${n(top)}Q${n(x + k * 21 * s)} ${n(top - 26 * s)} ${n(ex)} ${n(ey)}Q${n(x + k * 20 * s)} ${n(top - 12 * s)} ${n(x)} ${n(top + 3)}Z`;
  }).join("");
  return { leaves, stem: `M${n(x)} ${n(top)}Q${n(x + 6 * s)} ${n((top + H) / 2)} ${n(x + 1)} ${H}` };
}

const FAR = crowns(7, 84, 10, 16, 30, 26);
const MID = crowns(23, 118, 9, 20, 36, 30);
const FRONT = crowns(41, 158, 8, 26, 44, 34);
const TREES = [samauma(560, 40, 1.1, 5), samauma(1190, 30, 1.25, 9), samauma(150, 52, 1, 3), samauma(1480, 58, 0.9, 13)];
const PALMS = [acai(322, 112, 1), acai(352, 136, 0.8), acai(655, 128, 0.85), acai(948, 120, 0.95), acai(975, 142, 0.75), acai(1345, 118, 1), acai(1010, 132, 0.7), acai(60, 124, 0.9)];
const TRUNKS = (() => {
  const r = rng(77);
  let thin = "", wide = "";
  for (let x = 8; x < W; x += 13 + r() * 34) {
    const w = r(), top = 200 + r() * 40, lean = (r() - 0.5) * 14;
    const p = `M${n(x)} ${n(top)}Q${n(x + lean)} ${n(top + 110)} ${n(x + lean * 0.4)} ${H}`;
    if (w > 0.66) wide += p; else thin += p;
  }
  return { thin, wide };
})();

export function Forest() {
  return (
    <svg className="forest" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMin slice" aria-hidden>
      <defs><linearGradient id="under" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#1C5746" /><stop offset=".3" stopColor="#164737" /><stop offset="1" stopColor="#0A2A20" /></linearGradient></defs>
      <path className="f-far" d={FAR.fill + FAR.base} fill="#8DB9A4" />
      <g className="f-mid"><path d={MID.fill + MID.base} fill="#4C8A70" /><path d={MID.light} fill="#5D9A7E" /></g>
      {TREES.map((t, i) => <g key={i}><path d={t.trunk} fill="#B9B493" /><g className="sway"><path d={t.crown} fill="#2B6B53" /><path d={t.light} fill="#3E8264" /></g></g>)}
      <path d={FRONT.base} fill="#1C5746" /><rect y="158" width={W} height={H - 158} fill="url(#under)" />
      <path d={FRONT.light} fill="#276650" />
      <path d={TRUNKS.thin} stroke="#5E8068" strokeWidth="2.5" fill="none" opacity=".5" /><path d={TRUNKS.wide} stroke="#A9A98A" strokeWidth="6" fill="none" opacity=".42" />
      {PALMS.map((p, i) => <g key={i}><path d={p.stem} stroke="#A9A98A" strokeWidth="4" fill="none" opacity=".8" /><path className="palm" d={p.leaves} fill="#3F8F5F" /></g>)}
    </svg>
  );
}

export const Sun = () => <svg className="sun" viewBox="0 0 124 124" aria-hidden><circle className="sun-halo" cx="62" cy="62" r="60" fill="#F5B82E" opacity=".25" /><circle cx="62" cy="62" r="46" fill="#F5B82E" /></svg>;

export function Moon() {
  const r = rng(19);
  const stars = Array.from({ length: 46 }, () => [n(r() * 1000), n(r() ** 1.3 * 300), n(0.8 + r() * 1.7), n(r() * 4)]);
  return (
    <svg className="night" viewBox="0 0 1000 300" preserveAspectRatio="xMidYMin slice" aria-hidden>
      {stars.map(([x, y, s, d], i) => <circle key={i} className={i % 3 === 0 ? "star" : undefined} style={i % 3 === 0 ? { animationDelay: `-${d}s` } : undefined} cx={x} cy={y} r={s} fill="#FFF6DC" opacity=".85" />)}
    </svg>
  );
}

/** Garças atravessando o céu; cada asa bate no seu ritmo. */
export const Birds = () => (
  <>
    <div className="birds" aria-hidden>
      {[[0, 0, 1], [34, 20, 0.8], [62, 4, 0.7]].map(([x, y, s], i) => (
        <svg key={i} viewBox="0 0 34 14" style={{ left: x, top: y, width: 32 * s, animationDelay: `-${i * 0.23}s` }}><path d="M1 8q9-10 16 0q8-10 16 0" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>
      ))}
    </div>
    <div className="birds birds-far" aria-hidden>
      {[[0, 0, 0.65], [26, 12, 0.52]].map(([x, y, s], i) => (
        <svg key={i} viewBox="0 0 34 14" style={{ left: x, top: y, width: 32 * s, animationDelay: `-${i * 0.31}s` }}><path d="M1 8q9-10 16 0q8-10 16 0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
      ))}
    </div>
  </>
);

/** Boto-cor-de-rosa que salta de vez em quando. */
export const Boto = () => (
  <div className="boto" aria-hidden>
    <svg viewBox="0 0 120 60">
      <path d="M6 40C16 22 40 10 66 14C78 16 86 20 92 26L117 31Q119 34 115 35L92 36C80 46 52 46 34 42C26 41 20 44 12 52Q10 46 13 42Q6 44 0 40Q3 38 6 40Z" fill="#E79A9B" />
      <path d="M52 14Q58 6 66 6Q65 11 70 15Z" fill="#D27F83" /><path d="M66 40Q62 52 52 55Q55 46 56 41Z" fill="#D27F83" />
      <path d="M36 42C54 45 80 45 92 36L115 35Q100 32 88 33C74 40 54 41 36 42Z" fill="#F6C9C4" /><circle cx="86" cy="27" r="2.2" fill="#3A1D13" />
    </svg>
    <i /><i /><i />
  </div>
);

/** Barco de recreio: dois conveses, redes armadas e faixa pintada no casco. */
export function Boat() {
  const posts = [46, 72, 98, 124, 150, 176];
  return (
    <svg viewBox="0 0 230 112" aria-hidden>
      <path d="M36 16H190q8 0 10 7H30q1-7 6-7Z" fill="#174A86" /><path d="M31 23H199v4H31Z" fill="#fff" />
      <path className="deck" d="M38 27H192V52H38ZM30 78H204V54H30Z" fill="#163F34" />
      <path d="M26 50H204v6H26Z" fill="#fff" /><path d="M26 56H204v2H26Z" fill="#D8371F" />
      {posts.map((x) => <path key={x} d={`M${x} 27V50M${x} 56V80`} stroke="#fff" strokeWidth="3" />)}
      <path d="M48 32q11 13 22 0ZM74 32q11 13 22 0Z" fill="#F5B82E" /><path d="M100 32q11 13 22 0ZM48 61q11 13 22 0Z" fill="#D8371F" /><path d="M126 32q11 13 22 0ZM100 61q11 13 22 0Z" fill="#6FA8DC" /><path d="M74 61q11 13 22 0ZM126 61q11 13 22 0Z" fill="#F5B82E" />
      <path d="M152 27H188l6 23H152Z" fill="#fff" /><path d="M172 32h14l3 10H172Z" fill="#6FA8DC" /><path d="M157 32h10v10h-10Z" fill="#6FA8DC" />
      <path d="M38 45H150M30 74H178" stroke="#fff" strokeWidth="2" />
      <path d="M10 78H214q8-1 14-9q-4 26-24 43H26Q12 100 10 78Z" fill="#fff" /><path d="M13 88H217l-4 8H16Z" fill="#174A86" /><path d="M17 98H211l-4 5H20Z" fill="#D8371F" />
      <path d="M112 16V3" stroke="#0E3529" strokeWidth="2.5" /><path className="flag" d="M113 3h17l-5 4 5 4h-17Z" fill="#0E8A66" />
    </svg>
  );
}

/** Luzes do convés, acesas à noite por trás das redes. */
export const BoatLights = () => <svg className="lights" viewBox="0 0 230 112" aria-hidden><path d="M157 32h10v10h-10ZM172 32h14l3 10H172Z" fill="#FFD86B" />{[59, 85, 111, 137].map((x) => <circle key={x} cx={x} cy="30" r="2.6" fill="#FFE9A8" />)}{[59, 85, 111, 137, 163].map((x) => <circle key={x} cx={x} cy="59.500" r="2.6" fill="#FFE9A8" />)}</svg>;

/** Lancha expresso amazônica ("ajato"), rápida e aerodinâmica, cruzando do Solimões para o Negro. */
export function BoatSmall() {
  return (
    <svg viewBox="0 0 196 74" aria-hidden>
      {/* Mastro curto com luz de navegação e antena */}
      <path d="M98 20V11M112 20l10-9" stroke="#123640" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="98" cy="10" r="2" fill="#FCF9F3" />
      {/* Cabine aerodinâmica */}
      <path d="M44 43L68 22H154Q160 22 162 28L166 43Z" fill="#FCF9F3" />
      <path d="M65 22H154q5 0 7 4H61Z" fill="#155863" />
      {/* Para-brisa e fileira panorâmica de janelas */}
      <path d="M54 39L70 26H150L156 39Z" fill="#1B4965" />
      <path d="M62 39L75 26h10L72 39ZM98 39l8-13h8l-8 13Z" fill="#7AB8DE" opacity=".45" />
      <path d="M84 26v13M108 26v13M132 26v13" stroke="#FCF9F3" strokeWidth="2.2" />
      {/* Motor de popa */}
      <path d="M175 39h11q4 0 5 5l1 20h-11l-4-12h-3Z" fill="#26343B" />
      <path d="M178 42h8v4h-8Z" fill="#5D717A" />
      {/* Casco afinado planando sobre a água */}
      <path d="M5 42H176l-2 23H26Q13 57 5 42Z" fill="#FCF9F3" />
      <path d="M11 49H175l-1 6H17Z" fill="#155863" />
      <path d="M16 56H174l-1 3H20Z" fill="#E9AA28" />
      <path d="M21 60H174l-1 6H27Z" fill="#123640" />
    </svg>
  );
}

/** Luzes da lancha expresso à noite: cabine iluminada, farol de proa e luz de topo. */
export const BoatSmallLights = () => (
  <svg className="lights" viewBox="0 0 196 74" aria-hidden>
    <path d="M56 38L71 27H149L154 38Z" fill="#FFD86B" opacity=".92" />
    <path d="M84 26v13M108 26v13M132 26v13" stroke="#1E2C36" strokeWidth="2.2" />
    <circle cx="98" cy="10" r="3" fill="#FFE9A8" />
    <circle cx="14" cy="43" r="2.4" fill="#63E6B0" />
  </svg>
);

/** Esteira rápida e spray ("rabo-de-galo") atrás da popa da lancha. */
export const WakeFast = () => (
  <svg className="wake-fast" viewBox="0 0 260 54" preserveAspectRatio="none" aria-hidden>
    <path d="M0 44Q18 14 48 22Q32 30 56 34Q96 32 142 39T260 48V54H0Z" fill="#FFFDF8" opacity=".9" />
    <path d="M8 46Q28 24 62 31Q118 35 186 43L244 49V54H8Z" fill="#FFF3D4" opacity=".6" />
    <circle cx="28" cy="16" r="2.6" fill="#FFFDF8" opacity=".85" />
    <circle cx="42" cy="13" r="2" fill="#FFFDF8" opacity=".7" />
    <circle cx="56" cy="20" r="1.8" fill="#FFFDF8" opacity=".6" />
  </svg>
);

/** Ribeirinho remando sua canoa de madeira com chapéu de palha e cesto na proa. */
export function Canoe() {
  return (
    <div className="canoe">
      <svg viewBox="0 0 132 68" aria-hidden>
        <path d="M30 42H44L42 52H32Z" fill="#D8A653" /><path d="M29 42H45" stroke="#B27A2B" strokeWidth="2" strokeLinecap="round" />
        <circle cx="34" cy="40" r="2.3" fill="#5B285C" /><circle cx="38" cy="39.5" r="2.5" fill="#461D47" /><circle cx="41.5" cy="40.5" r="2.1" fill="#6F3370" />
        <path d="M16 47v-5h3v5" fill="#7A4F25" /><rect x="15.5" y="40" width="4" height="4" rx="1" fill="#FFF1CF" opacity=".7" />
        <path d="M76 52C76 37 82 32 88 32C94 32 97 38 96 52Z" fill="#F4EBDC" /><path d="M88 32C94 32 97 38 96 52H88Z" fill="#DFD1BA" opacity=".55" />
        <circle cx="84" cy="24" r="6" fill="#A86C44" />
        <path d="M75 20Q84 9 93 20Z" fill="#D9AF52" /><path d="M75 19Q84 21 93 19" stroke="#B8331B" strokeWidth="2" fill="none" />
        <path d="M68 22Q84 17 100 22Q84 25 68 22Z" fill="#E6C068" />
        <path d="M6 48Q22 66 64 66Q106 66 124 49Q104 54 64 54Q26 54 6 48Z" fill="#5E3219" />
        <path d="M12 49Q34 55 64 55Q96 55 120 50Q96 52 64 52Q34 52 12 49Z" fill="#8E542B" />
        <path d="M14 53Q64 60 116 54" stroke="#E9AA28" strokeWidth="2.2" fill="none" />
        <g transform="translate(82 36)">
          <g className="paddle-arm">
            <path d="M0 0L-6 5" stroke="#F4EBDC" strokeWidth="5" strokeLinecap="round" />
            <path d="M-4 3L-12 9M2 2L-4 14" stroke="#A86C44" strokeWidth="3.3" strokeLinecap="round" />
            <path d="M-16 4L3 24" stroke="#7A4522" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M1 21Q9 23 11 31Q5 33 1 27Z" fill="#4D2611" />
          </g>
        </g>
        <g transform="translate(82 58)">
          <g className="paddle-splash">
            <path d="M-10 2q8-4 16 0" stroke="#FFF2D6" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <circle cx="6" cy="-2" r="1.7" fill="#FFF2D6" /><circle cx="11" cy="0" r="1.3" fill="#FFF2D6" />
          </g>
        </g>
      </svg>
      <svg className="lights" viewBox="0 0 132 68" aria-hidden>
        <circle cx="17.5" cy="42" r="9" fill="#FFD86B" opacity=".28" /><circle cx="17.5" cy="42" r="3" fill="#FFE9A8" />
      </svg>
    </div>
  );
}

/** Peixe saltando de vez em quando na água escura do Rio Negro. */
export const Jumper = () => (
  <div className="jumper" aria-hidden>
    <svg viewBox="0 0 60 36">
      <path d="M8 18Q22 7 40 14L52 8L48 18L52 28L40 22Q22 29 8 18Z" fill="#D4E2DC" />
      <path d="M10 17Q23 9 39 14Q24 14 10 17Z" fill="#3B6E60" />
      <path d="M39 15L52 8L48 18L52 28L39 21Z" fill="#E3893E" />
      <circle cx="16" cy="16" r="1.8" fill="#1E1915" />
    </svg>
    <i /><i />
  </div>
);

/** Aguapés (matupás) descendo a correnteza do Solimões. */
export const Matupa = () => (
  <svg className="matupa" viewBox="0 0 64 26" aria-hidden>
    <path d="M4 22Q14 12 24 18Q32 10 42 17Q52 13 60 22Z" fill="#266842" />
    <ellipse cx="18" cy="19" rx="7" ry="4" fill="#3D8A58" /><ellipse cx="33" cy="18" rx="8" ry="4.5" fill="#4D9E66" /><ellipse cx="48" cy="20" rx="6.5" ry="3.8" fill="#3D8A58" />
    <path d="M26 16v-7M39 16v-6" stroke="#2D7549" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="26" cy="8" r="2.2" fill="#C4A2E3" /><circle cx="25" cy="10.5" r="1.7" fill="#B18AD4" /><circle cx="39" cy="9.5" r="2" fill="#C4A2E3" />
  </svg>
);

/** Brilho da lua e das luzes da casa na água. A parte fora de cada rio é cortada por ele. */
export const Glitter = ({ houseGlow }: { houseGlow?: boolean }) => (
  <>
    <svg className="glitter" viewBox="0 0 80 90" preserveAspectRatio="none" aria-hidden><path d="M22 6h36M12 18h30M50 18h16M26 30h40M18 42h26M52 42h10M30 54h26M24 66h14M44 66h12M34 78h14" stroke="#FBF1D2" strokeWidth="3.500" strokeLinecap="round" /></svg>
    {houseGlow && <svg className="glow" viewBox="0 0 60 60" preserveAspectRatio="none" aria-hidden><path d="M14 5h9M38 5h9M16 16h6M40 16h7M13 27h8M39 27h5M17 38h4M41 38h4" stroke="#FFD86B" strokeWidth="3" strokeLinecap="round" /></svg>}
  </>
);

/** Reflexo noturno na água sob cada embarcação que atravessa os dois rios. */
export const CraftGlow = ({ kind }: { kind: "big" | "small" | "canoe" }) => (
  <svg className={`craft-glow craft-glow-${kind}`} viewBox="0 0 60 44" preserveAspectRatio="none" aria-hidden>
    {kind === "canoe" ? (
      <path d="M18 6h12M20 16h8M22 26h5" stroke="#FFD86B" strokeWidth="3.2" strokeLinecap="round" />
    ) : (
      <path d="M10 6h12M36 6h12M14 16h8M38 16h9M11 26h9M37 26h7M16 36h6M40 36h5" stroke="#FFD86B" strokeWidth="3" strokeLinecap="round" />
    )}
  </svg>
);

/** Nuvens da previsão para esta hora. */
const PUFF = "M22 74a22 22 0 0 1 4-44 34 34 0 0 1 62-10 28 28 0 0 1 46 12 21 21 0 0 1 4 42Z";
export const Clouds = () => (
  <div className="clouds" aria-hidden>
    {[0, 1, 2, 3, 4].map((i) => <svg key={i} viewBox="0 0 162 80"><path d={PUFF} fill="currentColor" /></svg>)}
  </div>
);

/** Chuva em duas camadas, a da frente mais rápida. Cada uma anda uma altura do padrão e recomeça sem emenda. */
export const Rain = () => (
  <div className="rain" aria-hidden>
    {[["rn-a", 120, 160, "M20 10l-7 34M74 60l-7 34M104 118l-6 30M44 104l-6 30"], ["rn-b", 170, 240, "M30 20l-11 52M112 96l-11 52M150 8l-9 44M66 168l-11 52"]].map(([id, w, h, d]) => (
      <svg key={id} className={id as string}><defs><pattern id={id as string} width={w} height={h} patternUnits="userSpaceOnUse"><path d={d as string} stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></pattern></defs><rect width="100%" height="100%" fill={`url(#${id})`} /></svg>
    ))}
  </div>
);
/** Pingos na água. */
export const Drops = ({ id }: { id: string }) => (
  <>{["M30 20a13 4 0 1 0 .1 0M142 66a16 5 0 1 0 .1 0M84 118a12 4 0 1 0 .1 0", "M96 30a14 4.500 0 1 0 .1 0M26 86a15 5 0 1 0 .1 0M160 132a12 4 0 1 0 .1 0"].map((d, i) => (
    <svg key={i} className={`drops drops-${i}`} aria-hidden><defs><pattern id={`${id}${i}`} width="190" height="150" patternUnits="userSpaceOnUse"><path d={d} fill="none" stroke="#FFF1DC" strokeWidth="1.8" /></pattern></defs><rect width="100%" height="100%" fill={`url(#${id}${i})`} /></svg>
  ))}</>
);

/** Espuma que o barco deixa ao chegar. */
export const Wake = () => (
  <svg className="wake" viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden>
    <path d="M300 40V14Q288 6 276 18T248 20T218 25T186 27T150 31T110 33T60 36L0 40Z" fill="#fff" opacity=".85" />
  </svg>
);

/** Casa flutuante sobre toras, com um ribeirinho pescando na beira da varanda. */
export function House() {
  return (
    <div className="house">
      <svg viewBox="-84 0 254 108" aria-hidden>
        <path d="M22 40 48 12h76l26 28Z" fill="#B7BDB4" /><path d="M22 40 48 12h8L34 40ZM62 12h8l-6 28h-9ZM88 12h8l5 28h-9ZM112 12h8l18 28h-9Z" fill="#97A097" />
        <path d="M32 40H140V86H32Z" fill="#2F8C8C" /><path d="M32 48H140M32 56H140M32 64H140M32 72H140M32 80H140" stroke="#26787A" strokeWidth="1.5" />
        <path d="M44 52h18v18H44Z" fill="#F9FCF9" /><path className="lamp" d="M47 55h12v12H47Z" fill="#163F34" /><path d="M76 50h19v36H76Z" fill="#F5B82E" /><path d="M108 52h20v18h-20Z" fill="#F9FCF9" /><path className="lamp" d="M111 55h14v12h-14Z" fill="#163F34" />
        <path d="M10 86H160v6H10Z" fill="#8A5A2B" /><path d="M25 70v16M158 70v16M25 72h7M140 72h18" stroke="#8A5A2B" strokeWidth="3" />
        {/* Garça branca pousada no corrimão direito observando a água */}
        <g className="heron">
          <path d="M149 65v7M152 65v7" stroke="#5A4630" strokeWidth="1.2" strokeLinecap="round" />
          <ellipse cx="151" cy="61.5" rx="5.5" ry="3.8" fill="#FCF9F3" />
          <path d="M155 60l4 2.5-5 1.5Z" fill="#E3E6DF" />
          <g transform="translate(147 59)">
            <g className="heron-head">
              <path d="M0 0C-2 -4 0 -8 -2 -10" stroke="#FCF9F3" strokeWidth="2.4" fill="none" strokeLinecap="round" />
              <circle cx="-2.2" cy="-10.5" r="2.1" fill="#FCF9F3" />
              <path d="M-4 -10.5L-9 -9.4L-4 -9.2Z" fill="#E9AA28" />
              <circle cx="-2.7" cy="-10.8" r=".6" fill="#1E1915" />
            </g>
          </g>
        </g>
        <path d="M4 98a7 7 0 0 1 7-7h148a7 7 0 0 1 0 14H11a7 7 0 0 1-7-7Z" fill="#5A3518" />
        {/* Cesto de peixes e pescador na ponta da varanda */}
        <path d="M20 77H31L29.5 86H21.5Z" fill="#D8A653" /><path d="M19.5 77H31.5" stroke="#A67128" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M8 86L3 95M12 86L8 96" stroke="#2B4D6F" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M8 86C8 74 11 68 16 68C21 68 22 75 20 86Z" fill="#D9683F" />
        <circle cx="13" cy="61" r="4.8" fill="#A86C44" />
        <path d="M7 58Q13 50 19 58Z" fill="#D9AF52" /><path d="M7 57Q13 59 19 57" stroke="#1B513E" strokeWidth="1.8" fill="none" />
        <path d="M2 59Q13 55 24 59Q13 61 2 59Z" fill="#E6C068" />
        <path d="M13 73L4 74" stroke="#A86C44" strokeWidth="3" strokeLinecap="round" />
        {/* Vara de bambu, linha, boia e o peixe fisgado */}
        <g transform="translate(4 74)">
          <g className="rod">
            <path d="M0 0Q-26 -24 -56 -32" stroke="#D9AF5A" strokeWidth="2.1" fill="none" strokeLinecap="round" />
          </g>
        </g>
        <g className="line-wait">
          <path d="M-52 42Q-53 70 -52 97" stroke="#F8F1E3" strokeWidth="1.15" fill="none" opacity=".82" />
          <g className="bobber">
            <g transform="translate(-52 99)"><ellipse className="bobber-ring" cx="0" cy="0" rx="10" ry="3" fill="none" stroke="#FFF2D6" strokeWidth="1.4" /></g>
            <circle cx="-52" cy="97" r="3" fill="#FFFDF8" /><path d="M-55 97a3 3 0 0 1 6 0Z" fill="#D8371F" />
          </g>
        </g>
        <g transform="translate(-36 23)"><path className="line-pull" d="M0 0L0 72" stroke="#F8F1E3" strokeWidth="1.15" fill="none" /></g>
        <g transform="translate(-52 96)">
          <g className="fish-splash">
            <path d="M-12 2q12-7 24 0" stroke="#FFF2D6" strokeWidth="2" fill="none" strokeLinecap="round" />
            <circle cx="-6" cy="-7" r="2" fill="#FFF2D6" /><circle cx="6" cy="-9" r="1.7" fill="#FFF2D6" /><circle cx="0" cy="-13" r="1.5" fill="#FFF2D6" />
          </g>
        </g>
        <g transform="translate(-52 97)">
          <g className="fish-catch">
            <g className="fish-wiggle">
              <path d="M-11 0Q-2 -7.5 8 -2.2L14 -6L11.5 0L14 6L8 2.2Q-2 7.5 -11 0Z" fill="#C9DBD2" />
              <path d="M-10 -1Q-1 -6.5 7.5 -2Q0 -2 -10 -1Z" fill="#2D6E5D" />
              <path d="M7.5 -1.5L14 -6L11.5 0L14 6L7.5 1.5Z" fill="#E67E35" />
              <circle cx="-6.5" cy="-1.2" r="1.2" fill="#1E1915" />
            </g>
          </g>
        </g>
      </svg>
      <svg className="lights" viewBox="-84 0 254 108" aria-hidden>
        <path d="M47 55h12v12H47ZM111 55h14v12h-14Z" fill="#FFD86B" /><path d="M76 50h19v36H76Z" fill="#F0A63A" />
        <circle cx="25" cy="48" r="10" fill="#FFD86B" opacity=".25" /><circle cx="25" cy="48" r="2.8" fill="#FFE9A8" />
      </svg>
    </div>
  );
}

/** As duas águas correndo lado a lado sem se misturar. */
export function Meeting() {
  return (
    <svg className="meeting" viewBox="0 0 160 300" preserveAspectRatio="none" aria-hidden>
      <path d="M40 0H122V300H40Z" fill="var(--negro)" />
      <path d="M80 0C58 18 60 34 84 44S112 70 84 84C52 98 30 92 34 112C38 130 78 118 92 136C106 156 72 168 62 182C48 202 88 204 100 220C112 238 82 250 76 264C70 280 78 290 80 300H160V0Z" fill="var(--solimoes)" />
      <path className="eddy" d="M118 92c-18-4-26 8-14 14 14 6 28-4 14-14ZM128 170c-12-2-20 6-10 11s22-6 10-11ZM116 262c-10-2-16 5-8 9s18-5 8-9Z" fill="var(--negro)" opacity=".75" />
      <path className="eddy eddy-b" d="M40 40c-14-2-20 8-10 12s24-8 10-12ZM34 158c-12-3-20 6-11 11s24-6 11-11ZM46 238c-10-2-16 5-8 9s18-5 8-9Z" fill="var(--solimoes)" opacity=".8" />
      <path className="eddy" d="M96 60q14 10 6 24M70 150q-22 8-22 24M106 232q14 10 4 26" stroke="#F3DDB4" strokeWidth="2" fill="none" opacity=".6" />
    </svg>
  );
}
