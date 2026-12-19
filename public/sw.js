const CACHE_VERSION = "v1";
const STATIC_CACHE = `sanpark-static-${CACHE_VERSION}`;
const PAGES_CACHE = `sanpark-pages-${CACHE_VERSION}`;
const OFFLINE_URL = "/offline";

const PRECACHE_ASSETS = [
  OFFLINE_URL,
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/icons/icon-maskable-512x512.png",
  "/icons/apple-touch-icon.png",
  "/images/topdown-car.svg",
  "/images/topdown-motorcycle.svg",
];

function isCacheableDriverPage(pathname) {
  return (
    pathname === "/" ||
    pathname === "/offline" ||
    pathname === "/explore" ||
    pathname === "/bookings" ||
    pathname.startsWith("/bookings/") ||
    pathname.startsWith("/parking/")
  );
}

function isStaticPublicAsset(pathname) {
  return (
    pathname.startsWith("/icons/") ||
    pathname.startsWith("/images/") ||
    pathname.startsWith("/lots/") ||
    pathname === "/favicon.ico"
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      await Promise.allSettled(
        PRECACHE_ASSETS.map((asset) =>
          cache.add(new Request(asset, { cache: "reload" })),
        ),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE && key !== PAGES_CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "CLEAR_USER_CACHE") {
    event.waitUntil(caches.delete(PAGES_CACHE));
    return;
  }

  if (data.type === "WARM_PASS_ROUTES" && Array.isArray(data.urls)) {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(PAGES_CACHE);
        const safeUrls = data.urls
          .filter(
            (u) =>
              typeof u === "string" &&
              (u === "/bookings" || u.startsWith("/bookings/")),
          )
          .slice(0, 8);

        await Promise.allSettled(
          safeUrls.map(async (targetUrl) => {
            const response = await fetch(targetUrl, {
              credentials: "same-origin",
            });
            if (response.ok && !response.redirected) {
              await cache.put(targetUrl, response.clone());
            }
          }),
        );
      })(),
    );
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (!request.url.startsWith("http")) return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Purge cached private pages when the user signs out
  if (request.method === "POST" && url.pathname === "/api/auth/logout") {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } finally {
          await caches.delete(PAGES_CACHE);
        }
      })(),
    );
    return;
  }

  if (request.method !== "GET") return;

  // Never intercept API routes or Next.js dev HMR / streaming endpoints
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/_next/webpack-hmr") ||
    url.pathname.startsWith("/_next/turbopack") ||
    request.headers.get("accept")?.includes("text/event-stream")
  ) {
    return;
  }

  // Immutable Next.js static chunks: Cache-First
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) {
          cache.put(request, response.clone());
        }
        return response;
      })(),
    );
    return;
  }

  // Public icons, lot photos, and SVG illustrations: Stale-While-Revalidate
  if (isStaticPublicAsset(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response.ok) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => null);

        if (cached) return cached;
        const fresh = await networkPromise;
        return fresh || Response.error();
      })(),
    );
    return;
  }

  // Full HTML document navigations: Network-First -> Cached Page -> /offline
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const canCache = isCacheableDriverPage(url.pathname);
        try {
          const response = await fetch(request);
          if (canCache && response.ok && !response.redirected) {
            const cache = await caches.open(PAGES_CACHE);
            cache.put(url.pathname + url.search, response.clone());
          }
          return response;
        } catch {
          const pagesCache = await caches.open(PAGES_CACHE);
          const exactMatch =
            (await pagesCache.match(url.pathname + url.search)) ||
            (await pagesCache.match(url.pathname));
          if (exactMatch) return exactMatch;

          const staticCache = await caches.open(STATIC_CACHE);
          const offlineFallback =
            (await staticCache.match(OFFLINE_URL)) ||
            (await pagesCache.match(OFFLINE_URL));
          if (offlineFallback) return offlineFallback;

          return new Response(
            "<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>SanPark Offline</title></head><body style='font-family:system-ui,sans-serif;background:#0B0B0D;color:#fff;padding:2rem;text-align:center'><h1>You are offline</h1><p>Reconnect to load SanPark.</p></body></html>",
            {
              status: 503,
              headers: { "Content-Type": "text/html; charset=utf-8" },
            },
          );
        }
      })(),
    );
    return;
  }

  // App Router RSC transitions for /bookings and /offline: Network-First with Cache Fallback
  const isRscRequest =
    request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  if (
    isRscRequest &&
    (url.pathname === "/bookings" ||
      url.pathname.startsWith("/bookings/") ||
      url.pathname === "/offline")
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(PAGES_CACHE);
        try {
          const response = await fetch(request);
          if (response.ok && !response.redirected) {
            cache.put(request, response.clone());
          }
          return response;
        } catch {
          const cached = await cache.match(request);
          if (cached) return cached;
          throw new Error("Offline RSC miss");
        }
      })(),
    );
  }
});
