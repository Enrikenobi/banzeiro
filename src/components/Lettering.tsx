/** "Banzeiro" no estilo dos abridores de letras: corpo em duas cores, contorno branco e sombra projetada. */
export function Lettering({ id, className }: { id: string; className?: string }) {
  const text = { x: 14, y: 118, textLength: 672, lengthAdjust: "spacingAndGlyphs" as const };
  const shade = Array.from({ length: 9 }, (_, i) => i + 1);
  return (
    <svg className={`lettering ${className ?? ""}`} viewBox="0 0 716 146" aria-hidden focusable="false">
      <defs>
        <linearGradient id={id} x1="0" y1="22" x2="0" y2="122" gradientUnits="userSpaceOnUse">
          <stop offset=".5" stopColor="#F5B82E" /><stop offset=".5" stopColor="#D8371F" />
        </linearGradient>
      </defs>
      <g className="letters">
        {shade.map((k) => <text key={k} {...text} transform={`translate(${k} ${k})`} fill="#174A86" stroke="#174A86" strokeWidth="11" strokeLinejoin="round">Banzeiro</text>)}
        <text {...text} fill="#fff" stroke="#fff" strokeWidth="10" strokeLinejoin="round">Banzeiro</text>
        <text {...text} fill={`url(#${id})`}>Banzeiro</text>
      </g>
    </svg>
  );
}
