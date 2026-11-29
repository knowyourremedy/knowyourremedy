const CACHE = 'kyr-search-index-v1';
const INDEX_PATH = '/search-index.json';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.add(INDEX_PATH)).then(() => self.skipWaiting()).catch(() => undefined),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname !== INDEX_PATH) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(INDEX_PATH);
    const refresh = fetch(event.request).then((response) => {
      if (response.ok) cache.put(INDEX_PATH, response.clone());
      return response;
    }).catch(() => cached);
    return cached || refresh;
  })());
});
