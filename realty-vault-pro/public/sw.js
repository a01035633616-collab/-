/* 오프라인에서도 학습·계산 화면을 쓸 수 있도록 화면과 정적 파일을 저장합니다. API 응답은 저장하지 않습니다. */
const VERSION = "v1";
const PAGES = `pages-${VERSION}`;
const ASSETS = `assets-${VERSION}`;
const ROUTES = ["/", "/learn", "/learn/terms", "/learn/lesson", "/exam", "/review", "/calc", "/invest", "/develop", "/land", "/assistant", "/monitor", "/portfolio", "/portfolio/edit", "/settings"];

async function cachePage(route) {
  const res = await fetch(route, { cache: "no-store" });
  if (!res.ok) return;
  const html = await res.clone().text();
  await (await caches.open(PAGES)).put(route, res);
  const urls = [...new Set(html.match(/\/_next\/static\/[^"'\\\s)]+/g) || [])];
  const assets = await caches.open(ASSETS);
  await Promise.all(urls.map(async (u) => { if (!(await assets.match(u))) await assets.add(u).catch(() => {}); }));
}
self.addEventListener("install", (e) => {
  e.waitUntil(Promise.allSettled(ROUTES.map(cachePage)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== PAGES && k !== ASSETS).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(PAGES).then((c) => c.put(url.pathname, copy))); }
      return res;
    }).catch(async () => (await caches.match(url.pathname)) || (await caches.match("/")) || Response.error()));
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || /\.(png|ttf|woff2|svg)$/.test(url.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(ASSETS).then((c) => c.put(e.request, copy))); }
      return res;
    })));
  }
});
