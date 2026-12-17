const CACHE_NAME = 'my-health-journal-v1.0.0';
const ASSETS = ['./','./index.html','./styles.css','./app.js','./enhancements.js','./google-api.js','./email-templates.js','./runtime-config.js','./reliability.js','./push.js','./email-triggers.html','./email_icon.png','./whatsapp_icon.png','./manifest.json','./app-logo.png','./reporting-logo.png'];

// Background push notifications (Firebase Cloud Messaging). Same public config as index.html.
importScripts('https://www.gstatic.com/firebasejs/12.18.0/firebase-app-compat.js','https://www.gstatic.com/firebasejs/12.18.0/firebase-messaging-compat.js');
firebase.initializeApp({
  apiKey: "AIzaSyAUO4TJ8IlY46omW8eoQNyuClZHPUormdw",
  authDomain: "my-health-journal-application.firebaseapp.com",
  projectId: "my-health-journal-application",
  messagingSenderId: "626039155068",
  appId: "1:626039155068:web:85b7c7df69cb109d3b5cf9"
});
const messaging = firebase.messaging();

// Count background notifications so the bell badge can show them when the app opens.
// FCM displays the notification itself; this only updates the unread number.
// The page saves these into the notification list the next time the app opens.
messaging.onBackgroundMessage(async payload => {
  const cache = await caches.open('mhj-notify');
  const prev = await cache.match('/unread-count');
  const n = prev ? (parseInt(await prev.text(), 10) || 0) : 0;
  await cache.put('/unread-count', new Response(String(n + 1)));
  const pendingRes = await cache.match('/pending');
  const pending = pendingRes ? await pendingRes.json() : [];
  pending.push({
    title: payload.notification?.title || 'New notification',
    body: payload.notification?.body || '',
    createdAt: new Date().toISOString()
  });
  await cache.put('/pending', new Response(JSON.stringify(pending.slice(-50)), { headers: { 'Content-Type': 'application/json' } }));
});

self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE_NAME).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('my-health-journal-')&&k!==CACHE_NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET'||url.origin!==self.location.origin||!ASSETS.some(a=>new URL(a,self.location.href).pathname===url.pathname)) return;
  e.respondWith(fetch(e.request).then(res=>{if(res.ok){const copy=res.clone();e.waitUntil(caches.open(CACHE_NAME).then(c=>c.put(e.request,copy)));}return res;}).catch(async()=>await caches.match(e.request)||new Response('Offline',{status:503})));
});
