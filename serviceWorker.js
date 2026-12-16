const offlineCacheName = "realrankus-offline-v3";
const offlineFallbackPage = new URL("offline.html", self.registration.scope).toString();
const navigationTimeoutMs = 15000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(offlineCacheName)
      .then((cache) => cache.add(offlineFallbackPage))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names
          .filter((name) => name.startsWith("realrankus-offline-") && name !== offlineCacheName)
          .map((name) => caches.delete(name))
      ))
      .then(() => self.clients.claim())
  );
});

// offline.html이 원인(network | timeout | server)을 알 수 있도록 meta 태그로 주입한다.
async function offlineResponse(reason) {
  const cache = await caches.open(offlineCacheName);
  const cachedPage = await cache.match(offlineFallbackPage, { ignoreSearch: true });
  if (!cachedPage) return new Response("Offline", { status: 503, statusText: "Service Unavailable" });

  const html = await cachedPage.text();
  return new Response(html.replace("</head>", `<meta name="offline-reason" content="${reason}"></head>`), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }
  });
}

function fetchWithTimeout(request) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), navigationTimeoutMs);
  });
  return Promise.race([fetch(request), timeout]).finally(() => clearTimeout(timer));
}

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;

  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;

  event.respondWith(
    fetchWithTimeout(event.request).then(
      (response) => (response.status >= 500 ? offlineResponse("server") : response),
      (error) => offlineResponse(error && error.message === "timeout" ? "timeout" : "network")
    )
  );
});
