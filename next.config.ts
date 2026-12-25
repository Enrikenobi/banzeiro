import type { NextConfig } from "next";
const config: NextConfig = {
  reactStrictMode: true,
  headers: async () => [
    { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    { source: "/mapa/:path*.webp", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
  ],
};
export default config;
