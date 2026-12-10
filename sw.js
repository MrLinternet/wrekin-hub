// Wrekin College E-Learning Hub — Service Worker
//
// How it behaves:
//  - The page (index.html) is NETWORK-FIRST: online users always get your latest
//    edit; if there is no connection they get the last copy they saw.
//  - Images, icons and other local files are served from cache instantly and
//    refreshed in the background (stale-while-revalidate).
//  - Links to Google, iSAMS etc. are never touched.
//
// All paths are relative to wherever this file lives, so it works at
// mrlinternet.github.io/wrekin-hub/ and would also work on a custom domain.
//
// To force every device to throw away its old cache after a big change,
// just bump the number in CACHE_NAME (v4 -> v5).

const CACHE_NAME = 'wrekin-hub-v5';
const SCOPE = self.registration.scope;               // e.g. https://mrlinternet.github.io/wrekin-hub/
const INDEX_URL = new URL('index.html', SCOPE).href;

const PRECACHE = [
  './',
  'index.html',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
  'media/logo.png',
  'media/Computing.jpg',
  'media/EAL.jpg',
  'media/epq.jpg',
  'media/geography.png',
  'media/Library.jpg',
  'media/Mathematics.jpg',
  'media/Music.jpg',
  'media/science.jpg'
].map(p => new URL(p, SCOPE).href);

// Install: pre-cache everything we can. One missing file must NOT break the install,
// so each file is fetched separately and failures are ignored.
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.allSettled(
        PRECACHE.map(url =>
          fetch(url, { cache: 'reload' }).then(res => {
            if (res.ok) return cache.put(url, res);
          })
        )
      )
    )
  );
  self.skipWaiting();
});

// Activate: remove caches from older versions only.
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // leave external sites alone

  // 1) Page loads: network first, fall back to the cached page.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(INDEX_URL, copy));
            return res;
          }
          // e.g. a 404 when an installed app opens an odd path: show the hub instead
          return caches.match(INDEX_URL).then(cached => cached || res);
        })
        .catch(() => caches.match(INDEX_URL).then(cached => cached || Response.error()))
    );
    return;
  }

  // 2) Local files: serve from cache, refresh in the background.
  event.respondWith(
    caches.match(req).then(cached => {
      const refresh = fetch(req)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || refresh;
    })
  );
});
