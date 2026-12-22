// LIFE OS · Service Worker (network-first for app files, cache fallback for offline use)
const CACHE = 'life-os-v1.0.0';
const CORE = [
  './', './index.html', './styles.css', './manifest.json',
  './icons/icon-192.png', './icons/icon-512.png', './supabase/schema.sql',
  './js/main.js', './js/util.js', './js/store.js', './js/idb.js', './js/charts.js', './js/expr.js', './js/metrics.js', './js/search.js', './js/focus-timer.js', './js/ai.js', './js/ai-chat.js',
  './js/modules/dashboard.js', './js/modules/calendar.js', './js/modules/tasks.js', './js/modules/projects.js', './js/modules/goals.js',
  './js/modules/habits.js', './js/modules/routine.js', './js/modules/focus.js', './js/modules/time.js', './js/modules/notes.js',
  './js/modules/library.js', './js/modules/journal.js', './js/modules/canvas.js', './js/modules/finance.js', './js/modules/people.js',
  './js/modules/places.js', './js/modules/reminders.js', './js/modules/analytics.js', './js/modules/ai.js', './js/modules/search.js',
  './js/modules/calculator.js', './js/modules/settings.js'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.allSettled(CORE.map(url => cache.add(new Request(url, { cache: 'reload' })).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => { if (event.data === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Wikipedia / external APIs are never intercepted
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok) { cache.put(req, fresh.clone()).catch(() => {}); }
      return fresh;
    } catch (err) {
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      if (req.mode === 'navigate') {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
      }
      return new Response('오프라인 상태예요. LIFE OS 앱 파일은 캐시되어 있지만 이 요청은 네트워크가 필요해요.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
