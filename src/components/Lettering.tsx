import { LETTERS, WIDTH } from "./letters";

const H = 256;

/**
 * "Banzeiro" no estilo dos abridores de letras da Amazônia: contornos deformados por uma onda, lateral azul em
 * perspectiva, filete claro e um rio amarelo e vermelho correndo dentro das letras. `mini` é a versão do topo.
 */
export function Lettering({ id, mini }: { id: string; mini?: boolean }) {
  const all = `${id}-w`;
  const depth = Array.from({ length: mini ? 6 : 11 }, (_, i) => i + 1).reverse();
  const each = (props: React.SVGProps<SVGPathElement>) => LETTERS.map((d, i) => <path key={i} d={d} {...props} />);
  return (
    <svg className={`lettering ${mini ? "lettering-mini" : ""}`} viewBox={`0 ${mini ? 0 : -6} ${WIDTH + 14} ${mini ? 232 : H}`} aria-hidden focusable="false">
      <defs>
        <g id={all}>{each({})}</g>
        <clipPath id={`${id}-c`}>{each({})}</clipPath>
        <linearGradient id={`${id}-t`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#FFE07A" /><stop offset="1" stopColor="#F2A81D" /></linearGradient>
        <linearGradient id={`${id}-b`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#E8452A" /><stop offset="1" stopColor="#A81E10" /></linearGradient>
        {!mini && <mask id={`${id}-m`}><use href={`#${all}`} fill="#fff" /><use href={`#${all}`} fill="#000" transform="translate(2.6 3.2)" /></mask>}
      </defs>
      <g className="lt-depth">
        {depth.map((k) => <use key={k} href={`#${all}`} transform={`translate(${k * (mini ? 1.9 : 1.15)} ${k * (mini ? 1.9 : 1.25)})`} fill={k > (mini ? 4 : 8) ? "#0C2B52" : "#1B5294"} stroke={k > (mini ? 4 : 8) ? "#0C2B52" : "#1B5294"} strokeWidth="13" strokeLinejoin="round" />)}
        <use href={`#${all}`} fill="#FFFBEF" stroke="#FFFBEF" strokeWidth={mini ? 9 : 12} strokeLinejoin="round" />
        {!mini && <use href={`#${all}`} fill="none" stroke="#7E130A" strokeWidth="4.5" strokeLinejoin="round" />}
      </g>
      <g clipPath={`url(#${id}-c)`}>
        <rect width={WIDTH} height={H} fill={`url(#${id}-t)`} />
        <path className="lt-river lt-back" d={river(126, 9)} fill="#FFF3C9" />
        <path className="lt-river" d={river(133, 9)} fill={`url(#${id}-b)`} />
        {!mini && <path className="lt-river lt-slow" d={river(172, 6)} fill="#7E130A" opacity=".45" />}
      </g>
      {!mini && <rect width={WIDTH} height={H} fill="#fff" opacity=".75" mask={`url(#${id}-m)`} />}
      {!mini && (
        <g className="lt-swash" transform={`translate(${WIDTH / 2} 236)`}>
          {[1, -1].map((k) => (
            <g key={k} transform={`scale(${k} 1)`}>
              <path d="M34 0C80 -20 120 14 170 2S250 -16 300 -2C262 -2 220 14 172 13S84 -4 34 0Z" fill="#1B5294" />
              <path d="M52 -1C90 -11 122 12 170 5S240 -9 270 -5" fill="none" stroke="#F5B82E" strokeWidth="3" strokeLinecap="round" />
              <circle cx="312" cy="-3" r="5" fill="#D8371F" />
            </g>
          ))}
          <path d="M0 -13L20 0L0 13L-20 0Z" fill="#D8371F" stroke="#FFFBEF" strokeWidth="4" /><path d="M0 -5L8 0L0 5L-8 0Z" fill="#F5B82E" />
        </g>
      )}
    </svg>
  );
}

/** Superfície ondulada que se repete a cada 160 px, para correr sem emenda. */
function river(y: number, a: number) {
  let d = `M-160 ${y}`;
  for (let x = -160; x < WIDTH + 160; x += 80) d += `q40 ${(x / 80) % 2 === 0 ? -a * 2 : a * 2} 80 0`;
  return `${d}V${H}H-160Z`;
}
