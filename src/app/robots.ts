import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  // /api/series fica liberada: os gráficos das páginas dependem dela.
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/refresh", "/api/alerts", "/api/status"] }, sitemap: `${SITE}/sitemap.xml` };
}
