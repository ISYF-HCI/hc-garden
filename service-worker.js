const CACHE_PREFIX = `hc-garden:${self.registration.scope}:`;
const CACHE_NAME = `${CACHE_PREFIX}v8`;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(URLS)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const { scope } = self.registration;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    let response;
    try {
      response = await fetch(request, { cache: 'no-cache' });
    } catch {
      return (await cache.match(request)) || Response.error();
    }
    if (response.ok) {
      try {
        await cache.put(request, response.clone());
      } catch (error) {
        console.warn('[HC Garden] Offline cache update failed:', error);
      }
    }
    return response;
  })());
});

const URLS = [
  "./",
  "assets/fonts/Precious.ttf",
  "templates/trails.html",
  "templates/campus.html",
  "assets/maps/map_all.png",
  "assets/fauna.jpg",
  "assets/flora.jpg",
  "assets/hc-garden.png",
  "assets/fonts/google/flUhRq6tzZclQEJ-Vdg-IuiaDsNZ.ttf",
  "assets/fonts/google/lato.css",
  "assets/fonts/google/material-icons.css",
  "assets/fonts/google/S6u_w4BMUTPHjxsI5wqPHA.ttf",
  "assets/fonts/google/S6u_w4BMUTPHjxsI9w2PHA.ttf",
  "assets/fonts/google/S6u8w4BMUTPHjxswWw.ttf",
  "assets/fonts/google/S6u9w4BMUTPHh6UVew8.ttf",
  "assets/fonts/google/S6u9w4BMUTPHh7USew8.ttf",
  "assets/fonts/google/S6uyw4BMUTPHvxk.ttf",
  "vendor/leaflet.css",
  "css/styles.css",
  "data.json",
  "index.html",
  "vendor/alpine.min.js",
  "js/app.js",
  "js/components/trails.js",
  "js/components/clickable-image.js",
  "js/components/ff-entry.js",
  "js/components/ff-list.js",
  "js/components/filter-modal.js",
  "vendor/leaflet.js",
  "js/map.js",
  "vendor/tailwind.js",
  "js/utils.js",
  "manifest.json",
  "templates/catalog.html",
  "templates/info.html",
  "templates/map.html",
  "templates/overview.html",
  "templates/species.html",
  "templates/history.html"
];
