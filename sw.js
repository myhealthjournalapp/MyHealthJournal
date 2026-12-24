/* New release: change the version here, in index.html (all ?v= and data-version), privacy.html, terms.html, runtime-config.js, account.js and manifest.json. node worker/test-version.mjs checks this. */
const VERSION = '3.0.0';
const CACHE_NAME = 'my-health-journal-v' + VERSION;
const LIBS = 'mhj-libs-v1';
const ASSETS = ['./', './index.html', `./styles.css?v=${VERSION}`, `./health-ranges.js?v=${VERSION}`, `./email-templates.js?v=${VERSION}`, `./runtime-config.js?v=${VERSION}`, `./account.js?v=${VERSION}`, `./google-api.js?v=${VERSION}`, `./app.js?v=${VERSION}`, `./push.js?v=${VERSION}`, `./report.js?v=${VERSION}`,
  './about.html', './privacy.html', './terms.html', ...Array.from({ length: 12 }, (_, i) => `./avatars/av${i + 1}.webp`), './manifest.json', './logo-mark.png', './logo-full.png', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './report-header.png', './report-watermark.png'];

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
  // Always ask the server for the page itself, so an old page never meets new files.
  const page = request.mode === 'navigate';
  e.respondWith((page ? fetch(request.url, { cache: 'no-cache', redirect: 'manual' }) : fetch(request)).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE_NAME).then(c => c.put(page ? url.pathname : request.url, copy))); }
    return res;
  }).catch(async () => {
    const c = await caches.open(CACHE_NAME);
    return (await c.match(page ? url.pathname : request.url)) || new Response('Offline', { status: 503 });
  }));
});
