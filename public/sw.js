const CACHE_VERSION = "v3";
const STATIC_CACHE = `sanpark-static-${CACHE_VERSION}`;
const PAGES_CACHE = `sanpark-pages-${CACHE_VERSION}`;
const OFFLINE_URL = "/offline";
const NAVIGATE_TIMEOUT_MS = 3500;

const PRECACHE_ASSETS = [
  OFFLINE_URL,
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/icons/icon-maskable-512x512.png",
  "/icons/apple-touch-icon.png",
  "/images/sanpark-logo.png",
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

function buildOfflineHtmlResponse() {
  return new Response(
    "<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>SanPark Offline</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#0B0B0D;color:#fff;margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:1.5rem;text-align:center}.card{max-width:420px;background:#16161A;border:1px solid rgba(255,255,255,.12);border-radius:24px;padding:2rem}h1{margin:0 0 .5rem;font-size:1.5rem}p{color:#a1a1aa;margin:0 0 1.5rem;font-size:.95rem;line-height:1.5}a,button{display:inline-flex;align-items:center;justify-content:center;border-radius:9999px;padding:.75rem 1.25rem;font-weight:700;font-size:.9rem;text-decoration:none;border:0;cursor:pointer;margin:.25rem}.primary{background:#FE181A;color:#fff}.secondary{background:rgba(255,255,255,.12);color:#fff}</style></head><body><div class='card'><h1>You're offline</h1><p>No internet connection detected. Reconnect to load live parking data or open your cached passes.</p><a class='primary' href='/offline'>Open Offline Passes</a><button class='secondary' onclick='location.reload()'>Retry</button></div></body></html>",
    {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    },
  );
}

async function putInCache(cacheName, key, response) {
  try {
    const cache = await caches.open(cacheName);
    await cache.put(key, response);
  } catch {
    // Ignore quota or storage write errors
  }
}

async function fetchWithTimeout(request, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(request, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function serveOfflineNavigationFallback(url) {
  const pagesCache = await caches.open(PAGES_CACHE);
  const exactMatch =
    (await pagesCache.match(url.pathname + url.search, {
      ignoreVary: true,
    })) || (await pagesCache.match(url.pathname, { ignoreVary: true }));
  if (exactMatch) return exactMatch;

  const staticCache = await caches.open(STATIC_CACHE);
  const offlineFallback =
    (await staticCache.match(OFFLINE_URL, { ignoreVary: true })) ||
    (await pagesCache.match(OFFLINE_URL, { ignoreVary: true }));
  if (offlineFallback) return offlineFallback;

  // Return 200 so Android WebView/Chrome renders our fallback instead of a native error page
  return buildOfflineHtmlResponse();
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const staticCache = await caches.open(STATIC_CACHE);
      await Promise.allSettled(
        PRECACHE_ASSETS.map(async (asset) => {
          const response = await fetch(
            new Request(asset, { cache: "reload", redirect: "follow" }),
          );
          if (response.ok) {
            await staticCache.put(asset, response);
          }
        }),
      );

      // Warm-cache the root shell so cold-starting the PWA offline has an HTML entry
      try {
        const homeRes = await fetch(
          new Request("/", { cache: "reload", credentials: "same-origin" }),
        );
        if (homeRes.ok && !homeRes.redirected) {
          const pagesCache = await caches.open(PAGES_CACHE);
          await pagesCache.put("/", homeRes);
        }
      } catch {
        // Ignore if unavailable during install
      }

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
    url.pathname.startsWith("/_next/hmr") ||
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
        const cached = await cache.match(request, { ignoreVary: true });
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok) {
            event.waitUntil(putInCache(STATIC_CACHE, request, response.clone()));
          }
          return response;
        } catch {
          return Response.error();
        }
      })(),
    );
    return;
  }

  // Public icons, lot photos, and SVG illustrations: Stale-While-Revalidate
  if (isStaticPublicAsset(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const cached = await cache.match(url.pathname, { ignoreVary: true });
        const networkPromise = fetch(request)
          .then((response) => {
            if (response.ok) {
              event.waitUntil(
                putInCache(STATIC_CACHE, url.pathname, response.clone()),
              );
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

  // Full HTML document navigations: Network-First (with timeout) -> Cached Page -> /offline
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const canCache = isCacheableDriverPage(url.pathname);
        try {
          const response = await fetchWithTimeout(request, NAVIGATE_TIMEOUT_MS);
          if (response.status >= 500) {
            return serveOfflineNavigationFallback(url);
          }
          if (canCache && response.ok && !response.redirected) {
            const cacheKey = url.pathname + url.search;
            event.waitUntil(putInCache(PAGES_CACHE, cacheKey, response.clone()));
          }
          return response;
        } catch {
          return serveOfflineNavigationFallback(url);
        }
      })(),
    );
    return;
  }

  // App Router RSC transitions for driver pages: Network-First with Cache Fallback
  const isRscRequest =
    request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  if (isRscRequest && isCacheableDriverPage(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(PAGES_CACHE);
        try {
          const response = await fetch(request);
          if (response.ok && !response.redirected) {
            event.waitUntil(putInCache(PAGES_CACHE, request, response.clone()));
          }
          return response;
        } catch {
          const cached = await cache.match(request, { ignoreVary: true });
          if (cached) return cached;
          return Response.error();
        }
      })(),
    );
  }
});
