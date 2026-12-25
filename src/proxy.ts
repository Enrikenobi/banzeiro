import { NextResponse, type NextRequest } from "next/server";

const LANGS = ["pt", "en", "es", "zh"];

// Endereço aposentado em 25/12/2026. O cron da Vercel pode chegar por ele, por isso /api/refresh fica de fora.
const RETIRED = "banzeiro-ten.vercel.app";

/** Endereço sem idioma: usa a escolha guardada, depois o idioma do navegador, depois português. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (req.headers.get("host") === RETIRED) return new NextResponse("Endereço desativado.\n", { status: 410, headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" } });
  if (LANGS.includes(pathname.split("/")[1])) return NextResponse.next();
  const saved = req.cookies.get("lang")?.value;
  const wanted = (req.headers.get("accept-language") ?? "").split(",").map((x) => x.trim().slice(0, 2).toLowerCase());
  const lang = saved && LANGS.includes(saved) ? saved : (wanted.find((x) => LANGS.includes(x)) ?? "pt");
  const url = req.nextUrl.clone();
  url.pathname = `/${lang}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}
export const config = { matcher: [
  "/((?!api|_next|.*\\..*).*)",
  { source: "/((?!api/refresh).*)", has: [{ type: "host", value: "banzeiro-ten.vercel.app" }] },
] };
