
const CACHE_NAME = 'prophoto-ai-v2';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  'https://img.icons8.com/fluency/512/camera.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
    })
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});
