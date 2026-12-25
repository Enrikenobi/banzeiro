import { NextResponse, type NextRequest } from "next/server";

const LANGS = ["pt", "en", "es", "zh"];

/** Endereço sem idioma: usa a escolha guardada, depois o idioma do navegador, depois português. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (LANGS.includes(pathname.split("/")[1])) return NextResponse.next();
  const saved = req.cookies.get("lang")?.value;
  const wanted = (req.headers.get("accept-language") ?? "").split(",").map((x) => x.trim().slice(0, 2).toLowerCase());
  const lang = saved && LANGS.includes(saved) ? saved : (wanted.find((x) => LANGS.includes(x)) ?? "pt");
  const url = req.nextUrl.clone();
  url.pathname = `/${lang}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}
export const config = { matcher: ["/((?!api|_next|.*\\..*).*)"] };
