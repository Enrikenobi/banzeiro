import { NextResponse, type NextRequest } from "next/server";
import { OLD_HOST, SITE } from "./lib/site";

const LANGS = ["pt", "en", "es", "zh"];

/** Escolhe o idioma: primeiro o cookie salvo, depois Accept-Language (respeitando pesos q=), por fim português. */
export function pickLang(saved: string | undefined, acceptLanguage: string | null): string {
  if (saved && LANGS.includes(saved)) return saved;
  const wanted = (acceptLanguage ?? "")
    .split(",")
    .map((part, idx) => {
      const [tag, ...params] = part.trim().split(";");
      const qParam = params.find((p) => p.trim().startsWith("q="));
      const q = qParam ? Number(qParam.split("=")[1]) : 1;
      return { lang: tag.trim().slice(0, 2).toLowerCase(), q: Number.isFinite(q) ? q : 0, idx };
    })
    .filter((x) => x.q > 0 && LANGS.includes(x.lang))
    .sort((a, b) => b.q - a.q || a.idx - b.idx);
  return wanted[0]?.lang ?? "pt";
}

/**
 * Endereço antigo: leva à mesma página no oficial. O "matcher" deixa de fora a API e os arquivos, então a coleta,
 * as notificações já ligadas e a verificação do Google continuam valendo no endereço antigo.
 * Endereço sem idioma: usa a escolha guardada, depois o idioma do navegador, depois português.
 */
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (req.headers.get("host") === OLD_HOST) return NextResponse.redirect(`${SITE}${pathname}${search}`, 308);
  if (LANGS.includes(pathname.split("/")[1])) return NextResponse.next();
  const lang = pickLang(req.cookies.get("lang")?.value, req.headers.get("accept-language"));
  const url = req.nextUrl.clone();
  url.pathname = `/${lang}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}
export const config = { matcher: ["/((?!api|_next|.*\\..*).*)"] };
