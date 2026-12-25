import katex from "katex";
import "katex/dist/katex.min.css";

/** Fórmula em LaTeX, desenhada no servidor. Leva junto o MathML, que os leitores de tela leem. */
export function Tex({ children, block }: { children: string; block?: boolean }) {
  const html = katex.renderToString(children, { displayMode: block, throwOnError: true, strict: false });
  return block ? <div className="formula" tabIndex={0} dangerouslySetInnerHTML={{ __html: html }} /> : <span dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Número já formatado no idioma, sem o espaço que o LaTeX põe depois da vírgula. */
export const texNum = (s: string) => s.replace(/−/g, "-").replace(/,/g, "{,}").replace(/\s/g, "~");
