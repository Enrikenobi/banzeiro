// Modo sem internet: a rede vem sempre primeiro para páginas e cotas; o que foi salvo só entra quando ela falha.
const PAGES = "banzeiro-paginas-3", FILES = "banzeiro-arquivos-4", MAX_FILES = 260, MAX_PAGES = 60;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("banzeiro-") && k !== PAGES && k !== FILES) await caches.delete(k);
  await self.clients.claim();
})()));

const isFile = (p) => p.startsWith("/_next/static/") || p.startsWith("/mapa/") || p.startsWith("/icons/") || p === "/amazonia.geojson";

async function keepFile(url, res) {
  const c = await caches.open(FILES);
  await c.put(url, res);
  const keys = await c.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_FILES))) await c.delete(k);
}
async function file(req) {
  const hit = await caches.match(req, { cacheName: FILES });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.status === 200) keepFile(req.url, res.clone()).catch(() => {});
  return res;
}
async function keepPage(url, res) {
  const c = await caches.open(PAGES);
  await c.put(url, res);
  const lang = new URL(url).pathname.match(/^\/([a-z]{2})(\/|$)/);
  if (lang) await c.put("/__idioma", new Response(lang[1]));
  const keys = (await c.keys()).filter((k) => new URL(k.url).pathname !== "/__idioma");
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_PAGES))) await c.delete(k);
}
async function fresh(req) {
  const key = req.url.split("#")[0];
  try {
    const res = await fetch(req);
    if (res.status === 200 && !res.redirected) keepPage(key, res.clone()).catch(() => {});
    return res;
  } catch (err) {
    const c = await caches.open(PAGES);
    const hit = await c.match(key);
    if (hit) return hit;
    if (req.mode !== "navigate") throw err;
    const lang = await c.match("/__idioma").then((r) => r && r.text());
    const home = lang && `/${lang}`;
    if (home && new URL(key).pathname !== home && (await c.match(new URL(home, location.origin).href))) return Response.redirect(home);
    return new Response("<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><title>Banzeiro</title><body style='font:18px system-ui;padding:40px;background:#F6F2EA;color:#1E1915'><h1>Banzeiro</h1><p>Sem internet. Offline. Sin conexión. 当前离线。", { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}
self.addEventListener("fetch", (e) => {
  const { request: r } = e;
  const u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  if (isFile(u.pathname)) e.respondWith(file(r));
  else if (r.mode === "navigate" || u.pathname.startsWith("/api/series/")) e.respondWith(fresh(r));
});
self.addEventListener("message", (e) => {
  const list = e.data && e.data.warm;
  if (!Array.isArray(list)) return;
  e.waitUntil((async () => {
    for (const p of list) {
      try {
        const url = new URL(p, location.origin).href, res = await fetch(url);
        if (res.status !== 200) continue;
        const html = await res.clone().text();
        await keepPage(url, res);
        for (const a of new Set(html.match(/\/_next\/static\/[^"'\\ )]+/g) || [])) if (!(await caches.match(a, { cacheName: FILES }))) await file(new Request(a)).catch(() => {});
      } catch { /* sem rede agora: tenta na próxima visita */ }
    }
    for (const a of ["/amazonia.geojson", "/mapa/previa.webp", "/mapa/geral.webp", "/api/series/manaus"]) await (a.startsWith("/api") ? fresh : file)(new Request(a)).catch(() => {});
  })());
});
self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* aviso sem conteúdo */ }
  e.waitUntil(self.registration.showNotification(m.title || "Banzeiro", { body: m.body || "", tag: m.tag, renotify: Boolean(m.tag), icon: "/icons/192.png", badge: "/icons/badge.png", data: { url: m.url || "/" } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const target = new URL(e.notification.data?.url || "/", location.origin);
  const url = target.origin === location.origin ? target.href : `${location.origin}/`;
  e.waitUntil((async () => {
    for (const w of await self.clients.matchAll({ type: "window" })) {
      try { await w.focus(); await w.navigate(url); return; } catch { /* tenta a próxima janela */ }
    }
    await self.clients.openWindow(url);
  })());
});
