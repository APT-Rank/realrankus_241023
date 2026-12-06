/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-05: BIZ 지도 인터랙션 및 데이터 로딩 안정화
 */
const offlineCacheName = "realrankus-biz-offline-v1";
const offlineFallbackPage = new URL("../offline.html", self.registration.scope).toString();

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(offlineCacheName)
      .then((cache) => cache.add(offlineFallbackPage))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request).catch(async () => {
      const cachedPage = await caches.match(offlineFallbackPage);
      return cachedPage || new Response("Offline", { status: 503, statusText: "Service Unavailable" });
    })
  );
});
