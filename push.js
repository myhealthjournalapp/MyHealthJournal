/* Push notifications: opt-in per device, using Firebase Cloud Messaging.

   Setup (one time): Firebase console > Project settings > Cloud Messaging >
   Web Push certificates > copy the "Key pair" and paste it into MHJ_VAPID_KEY.
   Until that is done, the bell explains that notifications are not set up yet. */
const MHJ_VAPID_KEY = 'BPyO9hSiSGAHeGzrnGB3PWPbFIy37Mo2CcbpnZKwrZEBPpXiSz8UUP0QlqWvU5VSN6f08SzRJAo7GVE_Nf2B6uM';

function mhjPushAvailable() {
  return !!MHJ_VAPID_KEY
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window
    && typeof firebase !== 'undefined'
    && typeof firebase.messaging === 'function';
}

function mhjPushEnabledHere() {
  return !!localStorage.getItem('mhj:pushToken');
}

function mhjRenderBell() {
  const btn = document.getElementById('notifBellBtn');
  if (!btn) return;
  const on = mhjPushEnabledHere();
  btn.classList.toggle('is-on', on);
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.title = on ? 'Notifications are on. Tap to turn off.' : 'Turn on notifications';
}

async function mhjEnablePush() {
  if (!MHJ_VAPID_KEY) throw Error('Notifications are not set up yet.');
  if (!mhjPushAvailable()) throw Error('This browser cannot show notifications.');
  const uid = firebase.auth().currentUser?.uid;
  if (!uid) throw Error('Sign in first.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw Error('Notifications are blocked. Allow them in your browser settings.');
  const registration = await navigator.serviceWorker.ready;
  const token = await firebase.messaging().getToken({ vapidKey: MHJ_VAPID_KEY, serviceWorkerRegistration: registration });
  if (!token) throw Error('Could not turn on notifications. Please try again.');
  await firebase.firestore().collection('users').doc(uid).collection('fcmTokens').doc(token)
    .set({ createdAt: new Date().toISOString(), userAgent: navigator.userAgent.slice(0, 120) });
  localStorage.setItem('mhj:pushToken', token);
  mhjRenderBell();
  return token;
}

async function mhjDisablePush() {
  const token = localStorage.getItem('mhj:pushToken');
  const uid = firebase.auth().currentUser?.uid;
  if (token && uid) {
    await firebase.firestore().collection('users').doc(uid).collection('fcmTokens').doc(token).delete().catch(() => {});
  }
  if (token && mhjPushAvailable()) {
    try { await firebase.messaging().deleteToken(token); } catch (e) { console.warn('Delete push token:', e); }
  }
  localStorage.removeItem('mhj:pushToken');
  mhjRenderBell();
}

/* Unread notification count. Stored in the browser cache so the service worker
   (background pushes) and the page (open app) share one number. */
const MHJ_NOTIFY_CACHE = 'mhj-notify';
const MHJ_NOTIFY_KEY = '/unread-count';

async function mhjGetUnread() {
  try {
    if (!('caches' in window)) return 0;
    const cache = await caches.open(MHJ_NOTIFY_CACHE);
    const res = await cache.match(MHJ_NOTIFY_KEY);
    return res ? (parseInt(await res.text(), 10) || 0) : 0;
  } catch (e) { return 0; }
}

async function mhjSetUnread(n) {
  try {
    if (!('caches' in window)) return;
    const cache = await caches.open(MHJ_NOTIFY_CACHE);
    await cache.put(MHJ_NOTIFY_KEY, new Response(String(n)));
  } catch (e) { console.warn('Unread count:', e); }
  mhjRenderBadge(n);
}

function mhjRenderBadge(n) {
  const badge = document.getElementById('bellBadge');
  if (!badge) return;
  badge.hidden = !n;
  badge.textContent = n > 9 ? '10+' : String(n || '');
  const bell = document.getElementById('notifBellBtn');
  if (bell) bell.setAttribute('aria-label', n ? `Notifications, ${n} unread` : 'Notifications');
}

async function mhjBumpUnread() {
  mhjSetUnread((await mhjGetUnread()) + 1);
}

function mhjInitPush() {
  mhjRenderBell();
  mhjGetUnread().then(mhjRenderBadge);
  document.getElementById('notifBellBtn')?.addEventListener('click', async () => {
    // Opening the bell marks the notifications as seen.
    mhjSetUnread(0);
    try {
      if (mhjPushEnabledHere()) {
        await mhjDisablePush();
        showToast('Notifications turned off on this device.');
      } else {
        await mhjEnablePush();
        showToast('Notifications turned on for this device.');
      }
    } catch (e) {
      console.error('Notifications:', e);
      showToast(e.message);
    }
  });
  if (mhjPushAvailable()) {
    try {
      // Messages that arrive while the app is open show as an in-app toast.
      firebase.messaging().onMessage(payload => {
        showToast(payload.notification?.title || 'New notification');
        mhjBumpUnread();
      });
    } catch (e) { console.warn('Push listener:', e); }
  }
}
