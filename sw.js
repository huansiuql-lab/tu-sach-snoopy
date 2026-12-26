// Snoopy Shared Bookshelf — Lightweight Offline Service Worker (v19)
const CACHE_NAME = 'tu-sach-snoopy-v19';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css?v=19',
  './js/snoopy-icons.js?v=19',
  './js/config.js?v=19',
  './js/api.js?v=19',
  './js/app.js?v=19',
  './assets/snoopy-smile.jpg',
  './assets/snoopy-heart.jpg',
  './assets/snoopy-flower.jpg',
  './assets/snoopy-ink-read.jpg',
  './assets/snoopy-ink-detective.jpg',
  './assets/snoopy-ink-tea.jpg',
  './assets/snoopy-ink-moon.jpg'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never intercept Google Apps Script or external API calls
  if (url.origin !== self.location.origin) return;

  // Cache-first for local static images
  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      }))
    );
    return;
  }

  // Network-first for HTML/CSS/JS so updates always arrive immediately, fallback to cache offline
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((c) => c || caches.match('./index.html')))
  );
});
