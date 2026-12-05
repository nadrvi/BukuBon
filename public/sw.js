const CACHE_NAME = "bukubon-shell-v3";
const APP_SHELL_PATHS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/favicon.png",
  "/brand/bukubon-wordmark.png",
  "/brand/bukubon-logo.png",
  "/brand/bukubon-icon-192.png",
  "/brand/bukubon-icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const indexUrl = new URL("/index.html", self.location.origin);
      const indexResponse = await fetch(indexUrl, { cache: "reload" });

      if (!indexResponse.ok) {
        throw new Error(`Failed to cache app shell: ${indexResponse.status}`);
      }

      const html = await indexResponse.clone().text();
      await cache.put(
        new URL("/", self.location.origin),
        indexResponse.clone(),
      );
      await cache.put(indexUrl, indexResponse);

      const assetPaths = Array.from(
        html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g),
        (match) => match[1],
      );
      const resources = [...APP_SHELL_PATHS.slice(2), ...assetPaths];

      await Promise.all(
        resources.map(async (path) => {
          const url = new URL(path, self.location.origin);
          const response = await fetch(url, { cache: "reload" });
          if (!response.ok) {
            throw new Error(`Failed to cache app resource: ${url.pathname}`);
          }
          await cache.put(url, response);
        }),
      );

      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => name.startsWith("bukubon-") && name !== CACHE_NAME)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const responseToCache = response.clone();
            void caches.open(CACHE_NAME).then((cache) => {
              return cache.put(
                new URL("/", self.location.origin),
                responseToCache,
              );
            });
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const fallback =
            (await cache.match(request)) ||
            (await cache.match(new URL("/", self.location.origin))) ||
            cache.match(new URL("/index.html", self.location.origin));
          if (!fallback) throw new Error("Offline app shell is not cached yet");
          return fallback;
        }),
    );
    return;
  }

  if (
    !url.pathname.includes("/assets/") &&
    !["/manifest.json", "/favicon.png"].includes(url.pathname) &&
    !url.pathname.startsWith("/brand/")
  ) {
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cachedResponse = await cache.match(request);
      if (cachedResponse) return cachedResponse;

      const response = await fetch(request);
      if (response.ok) {
        await cache.put(request, response.clone());
      }
      return response;
    }),
  );
});
