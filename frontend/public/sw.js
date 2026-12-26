/* Coaching Fee Manager — Minimal Safe Service Worker
 * Security rule: NEVER cache /api/*, Supabase Auth/REST/Storage responses,
 * or authenticated student/payment data. Only cache public shell icons and
 * the static offline fallback page.
 */
const CACHE_NAME = 'cfm-static-shell-v1';
const PUBLIC_SHELL_ASSETS = [
  '/offline.html',
  '/manifest.json',
  '/icon-48.png',
  '/icon-192.png',
  '/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PUBLIC_SHELL_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept or cache API calls, auth callbacks, or dynamic data routes
  if (url.pathname.startsWith('/api/')) return;

  // Navigation requests: always network-first, fall back to static offline notice
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/offline.html')),
    );
    return;
  }

  // Only serve cached copies for explicit public shell assets
  if (PUBLIC_SHELL_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request)),
    );
  }
});
