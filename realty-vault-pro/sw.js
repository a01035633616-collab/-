/* REALTY VAULT 오프라인 지원 — 인터넷이 되면 항상 최신 파일을 받고(네트워크 우선), 끊기면 저장해 둔 파일로 실행 */
const CACHE = 'rvp-v2';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'logo.svg',  "css/app.css",  "icons/apple-touch-icon.png",  "icons/icon-192.png",  "icons/icon-512.png",  "icons/maskable-512.png",  "js/app-core.js",  "js/app-shell.js",  "js/charts.js",  "js/engine.js",  "js/pwa.js",  "js/reports.js",  "js/samples.js",  "js/views-analysis.js",  "js/views-easy.js",  "js/views-home.js",  "js/views-main.js",  "js/views-money.js",  "js/views-find.js",  "js/views-ops.js",  "js/views-tools.js",  "js/xlsx.js"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // 네트워크 우선 → 실패하면 캐시 (화면 이동은 index.html로)
    e.respondWith(fetch(req).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); } return res; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
  } else if (/pretendard/.test(url.href)) {
    // 글꼴: 한 번 받으면 저장해서 재사용
    e.respondWith(caches.match(req).then((r) => r || fetch(req).then((res) => { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); return res; }).catch(() => Response.error())));
  }
});
