/* New release: change the version here, in index.html (all ?v= and data-version), privacy.html, terms.html, runtime-config.js, account.js and manifest.json. node worker/test-version.mjs checks this. */
const VERSION = '3.1.3';
const CACHE_NAME = 'my-health-journal-v' + VERSION;
const LIBS = 'mhj-libs-v1';
const ASSETS = ['./', './index.html', `./styles.css?v=${VERSION}`, `./health-ranges.js?v=${VERSION}`, `./email-templates.js?v=${VERSION}`, `./runtime-config.js?v=${VERSION}`, `./account.js?v=${VERSION}`, `./google-api.js?v=${VERSION}`, `./keyboard.js?v=${VERSION}`, `./journal.js?v=${VERSION}`, `./app.js?v=${VERSION}`, `./push.js?v=${VERSION}`, `./urdu.js?v=${VERSION}`, `./report.js?v=${VERSION}`,
  './about.html', './privacy.html', './terms.html', ...Array.from({ length: 12 }, (_, i) => `./avatars/av${i + 1}.webp`), './manifest.json', './logo-mark.webp', './logo-full.webp', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './report-header.png', './report-watermark.png'];

// Notifications while the app is closed (Firebase Cloud Messaging shows them by itself).
importScripts('https://www.gstatic.com/firebasejs/12.18.0/firebase-app-compat.js', 'https://www.gstatic.com/firebasejs/12.18.0/firebase-messaging-compat.js');
firebase.initializeApp({
  apiKey: 'AIzaSyAUO4TJ8IlY46omW8eoQNyuClZHPUormdw',
  authDomain: 'my-health-journal-application.firebaseapp.com',
  projectId: 'my-health-journal-application',
  messagingSenderId: '626039155068',
  appId: '1:626039155068:web:85b7c7df69cb109d3b5cf9'
});
firebase.messaging();

async function saveAll() {
  const cache = await caches.open(CACHE_NAME);
  await Promise.all(ASSETS.map(async a => {
    const res = await fetch(a, { cache: 'reload' });
    if (!res.ok) throw Error(a + ' ' + res.status);
    // A fresh Response, because browsers refuse to open a saved page that came through a redirect.
    await cache.put(a, new Response(await res.blob(), { headers: { 'Content-Type': res.headers.get('Content-Type') || '' } }));
  }));
}

self.addEventListener('install', e => e.waitUntil(saveAll().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => (k.startsWith('my-health-journal-') && k !== CACHE_NAME) || k === 'mhj-notify').map(k => caches.delete(k))))
  .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET') return;
  // Libraries and fonts have fixed versions: keep them, so the app also opens without internet.
  if (/^https:\/\/(www\.gstatic\.com\/firebasejs|fonts\.gstatic\.com|fonts\.googleapis\.com|cdn\.jsdelivr\.net)\//.test(request.url)) {
    e.respondWith(caches.open(LIBS).then(async c => {
      const hit = await c.match(request);
      if (hit) return hit;
      const res = await fetch(request);
      if (res.ok || res.type === 'opaque') c.put(request, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== self.location.origin || !ASSETS.some(a => new URL(a, self.location.href).pathname === url.pathname)) return;
  const save = (key, res) => { if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE_NAME).then(c => c.put(key, copy))); } return res; };
  if (request.mode !== 'navigate') {
    // Files of this version never change, so the saved copy is used at once. That makes the app open fast.
    e.respondWith(caches.open(CACHE_NAME).then(async c => (await c.match(request.url)) || save(request.url, await fetch(request))).catch(() => new Response('Offline', { status: 503 })));
    return;
  }
  // The page itself is asked from the server, so new versions arrive. On slow internet the saved page opens after 1.2 seconds.
  const online = fetch(request.url, { cache: 'no-cache', redirect: 'manual' }).then(res => save(url.pathname, res));
  e.waitUntil(online.catch(() => {}));
  const saved = async () => (await caches.open(CACHE_NAME)).match(url.pathname);
  e.respondWith(Promise.race([online.catch(() => null), new Promise(r => setTimeout(r, 1200))])
    .then(async first => first || (await saved()) || online).catch(() => new Response('Offline', { status: 503 })));
});
