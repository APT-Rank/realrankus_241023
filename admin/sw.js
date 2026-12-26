/*
 * [RealRankus 업데이트 이력 (2026-12-15 ~ 2026-12-26)]
 * - 2026-12-15: PWA 아이콘 R 로고 축소·ADMIN 확대 및 플랫 고반사 글래스 커버 효과 적용
 * - 2026-12-20: remove legacy DB upload menu and admin_db_up.html / rebuild comment_admin as modern moderation center
 * - 2026-12-26: add live auto-refill ticket calculation, unlock distribution, and share vs talk reward separation / Admin PWA 서비스워커 캐시 버전 갱신(rr-admin-v9)
 */
/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-07: add PWA install support, 2-line KO/EN regions, and mobile-optimized comment/DB admin / add purple Admin PWA icon and fix mobile RankusTalk modal z-index stacking
 */
/* RealRankus Admin PWA Service Worker (Network-First, Scope: /admin/) */
const CACHE_NAME = "rr-admin-v9";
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
