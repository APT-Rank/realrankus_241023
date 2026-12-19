/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-07: add PWA install support, 2-line KO/EN regions, and mobile-optimized comment/DB admin / add purple Admin PWA icon and fix mobile RankusTalk modal z-index stacking
 */
/* RealRankus Admin PWA Service Worker (Network-First, Scope: /admin/) */
const CACHE_NAME = "rr-admin-v7";
const SHELL_ASSETS = [
  "./index.html",
  "./dashboard.html",
  "./growth_admin.html",
  "./member_admin.html",
  "./comment_admin.html",
  "./css/style_comment_admin.css",
  "./js/comment_admin.js",
  "./manifest.json"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Never cache Firebase/Google API calls; network-first for /admin/ shell
  if (url.origin !== self.location.origin || !url.pathname.startsWith("/admin/")) {
    return;
  }
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
