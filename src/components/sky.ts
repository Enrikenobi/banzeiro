/**
 * Hora de Manaus (UTC−4, sem horário de verão): define o período do dia e o lugar do sol ou da lua.
 * De manhã eles ficam à esquerda do letreiro e, depois do meio do caminho, à direita. No celular, passam por cima dele.
 * Roda também no <head>, antes da pintura, por isso não usa nada de fora.
 */
export function placeSky() {
  const d = document.documentElement, h = ((Date.now() / 3_600_000 + 20) % 24 + 24) % 24;
  const night = h < 5 || h >= 19;
  d.dataset.sky = night ? "night" : h < 7 ? "dawn" : h < 17 ? "day" : "dusk";
  const t = Math.min(1, Math.max(0, night ? ((h + 5) % 24) / 10 : (h - 5) / 14)), low = Math.abs(2 * t - 1);
  const set = (k: string, v: string) => d.style.setProperty(k, v);
  set("--sx", `${(t < 0.5 ? 6 + t * 36 : 72 + (t - 0.5) * 34).toFixed(1)}%`);
  set("--sy", `${(5 + low ** 2 * 12).toFixed(1)}%`);
  set("--mx", `${(t < 0.85 ? 3 + t * 66 : 59 + (t - 0.85) * 165).toFixed(1)}%`);
  set("--my", `${Math.round(5 + low ** 5 * 128)}px`);
}
export const SKY_JS = `(${placeSky.toString()})()`;

/** Modo claro ou escuro: a escolha guardada ou a do aparelho. Também roda antes da pintura. */
export const THEME_JS = `(function(d){var x;try{x=localStorage.getItem("theme")}catch(e){}if(x!=="light"&&x!=="dark")x=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";d.dataset.theme=x})(document.documentElement)`;
