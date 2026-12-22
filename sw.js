/* Version: change CACHE_NAME with every release, together with APP_VERSION in account.js and manifest.json. */
const CACHE_NAME = 'my-health-journal-v2.0.0';
const LIBS = 'mhj-libs-v1';
const ASSETS = ['./', './index.html', './styles.css', './health-ranges.js', './email-templates.js', './runtime-config.js', './account.js', './google-api.js', './app.js', './push.js', './report.js',
  './privacy.html', './terms.html', './manifest.json', './logo-mark.png', './logo-full.png', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './report-header.png', './report-watermark.png'];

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

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())));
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
  e.respondWith(fetch(request).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE_NAME).then(c => c.put(url.pathname, copy))); }
    return res;
  }).catch(async () => (await caches.match(url.pathname, { ignoreSearch: true })) || new Response('Offline', { status: 503 })));
});
