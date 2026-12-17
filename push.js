/* Push notifications and the notification list.

   Setup (one time): Firebase console > Project settings > Cloud Messaging >
   Web Push certificates > copy the "Key pair" and paste it into MHJ_VAPID_KEY.
   Until that is done, the switch inside the list explains that notifications are not set up yet.

   The bell opens a list of notifications. Every email the app sends is added to the list,
   and so is every push message. The list shows 10 at a time (Load more for older ones),
   and anything older than 7 days is deleted automatically. */
const MHJ_VAPID_KEY = 'BPyO9hSiSGAHeGzrnGB3PWPbFIy37Mo2CcbpnZKwrZEBPpXiSz8UUP0QlqWvU5VSN6f08SzRJAo7GVE_Nf2B6uM';
const MHJ_FEED_PAGE = 10;
const MHJ_FEED_DAYS = 7;
let mhjFeedCursor = null;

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
  btn.title = on ? 'Notifications: on for this device' : 'Notifications';
  mhjRenderNotifToggle();
}

function mhjRenderNotifToggle() {
  const btn = document.getElementById('notifToggleBtn');
  const status = document.getElementById('notifToggleStatus');
  if (!btn) return;
  const on = mhjPushEnabledHere();
  btn.textContent = on ? 'Turn off on this device' : 'Turn on on this device';
  if (status) status.textContent = on
    ? 'Push alerts are on for this device.'
    : 'Push alerts are off for this device. The list below still records your emails.';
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
const MHJ_PENDING_KEY = '/pending';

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

/* ---------- Notification list (stored per account in Firestore) ---------- */

function mhjUid() {
  return firebase.auth().currentUser?.uid || null;
}

function mhjNotifRef() {
  return firebase.firestore().collection('users').doc(mhjUid()).collection('notifications');
}

function mhjCutoffIso() {
  return new Date(Date.now() - MHJ_FEED_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

// Records one notification in the list and adds it to the unread count.
async function mhjAddNotification(title, body = '') {
  if (!mhjUid()) return;
  try {
    await mhjNotifRef().add({
      title: String(title || 'Notification').slice(0, 160),
      body: String(body || '').slice(0, 400),
      createdAt: new Date().toISOString()
    });
    mhjBumpUnread();
  } catch (e) { console.warn('Save notification:', e); }
}

// Moves notifications that the service worker stored while the app was closed into the list.
async function mhjFlushPending() {
  if (!mhjUid() || !('caches' in window)) return;
  try {
    const cache = await caches.open(MHJ_NOTIFY_CACHE);
    const res = await cache.match(MHJ_PENDING_KEY);
    if (!res) return;
    const items = await res.json();
    await cache.delete(MHJ_PENDING_KEY);
    for (const item of items) {
      await mhjNotifRef().add({
        title: String(item.title || 'Notification').slice(0, 160),
        body: String(item.body || '').slice(0, 400),
        createdAt: item.createdAt || new Date().toISOString()
      });
    }
  } catch (e) { console.warn('Pending notifications:', e); }
}

// Deletes notifications older than 7 days.
async function mhjPruneOld() {
  if (!mhjUid()) return;
  const snap = await mhjNotifRef().where('createdAt', '<', mhjCutoffIso()).limit(200).get();
  if (snap.empty) return;
  const batch = firebase.firestore().batch();
  snap.docs.forEach(d => batch.delete(d.ref));
  await batch.commit();
}

function mhjNotifRow(data) {
  const row = document.createElement('div');
  row.className = 'notif-item';
  const title = document.createElement('strong');
  title.textContent = data.title || 'Notification';
  row.appendChild(title);
  if (data.body) {
    const body = document.createElement('span');
    body.textContent = data.body;
    row.appendChild(body);
  }
  const time = document.createElement('time');
  const when = new Date(data.createdAt);
  time.textContent = isNaN(when) ? '' : when.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
  row.appendChild(time);
  return row;
}

// Loads one page (10) of notifications. Pass reset=true to start again from the newest.
async function mhjLoadFeed(reset) {
  const list = document.getElementById('notifList');
  const more = document.getElementById('notifMoreBtn');
  if (!list || !mhjUid()) return;
  if (reset) {
    mhjFeedCursor = null;
    list.innerHTML = '<p class="notif-empty">Loading…</p>';
  }
  let query = mhjNotifRef()
    .where('createdAt', '>=', mhjCutoffIso())
    .orderBy('createdAt', 'desc')
    .limit(MHJ_FEED_PAGE);
  if (mhjFeedCursor) query = query.startAfter(mhjFeedCursor);
  const snap = await query.get();
  if (reset) list.innerHTML = '';
  if (reset && snap.empty) {
    list.innerHTML = '<p class="notif-empty">No notifications in the last 7 days.</p>';
  }
  snap.docs.forEach(d => list.appendChild(mhjNotifRow(d.data())));
  if (!snap.empty) mhjFeedCursor = snap.docs[snap.docs.length - 1];
  if (more) more.hidden = snap.size < MHJ_FEED_PAGE;
}

function mhjCloseNotifications() {
  document.getElementById('notifModal')?.classList.remove('open');
}

// Opening the bell marks everything as seen, then shows the newest notifications.
async function mhjOpenNotifications() {
  document.getElementById('notifModal')?.classList.add('open');
  mhjSetUnread(0);
  mhjRenderNotifToggle();
  try {
    await mhjFlushPending();
    await mhjPruneOld();
    await mhjLoadFeed(true);
  } catch (e) {
    console.error('Notifications list:', e);
    const list = document.getElementById('notifList');
    if (list) list.innerHTML = '<p class="notif-empty">Could not load notifications. Check your connection and try again.</p>';
  }
}

function mhjInitPush() {
  mhjRenderBell();
  mhjGetUnread().then(mhjRenderBadge);

  document.getElementById('notifBellBtn')?.addEventListener('click', mhjOpenNotifications);
  document.getElementById('closeNotifModal')?.addEventListener('click', mhjCloseNotifications);
  document.getElementById('notifMoreBtn')?.addEventListener('click', () => {
    mhjLoadFeed(false).catch(e => showToast(e.message));
  });
  document.getElementById('notifToggleBtn')?.addEventListener('click', async () => {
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
    mhjRenderNotifToggle();
  });

  if (mhjPushAvailable()) {
    try {
      // Messages that arrive while the app is open are shown as a toast and added to the list.
      firebase.messaging().onMessage(async payload => {
        const title = payload.notification?.title || 'New notification';
        const body = payload.notification?.body || '';
        showToast(title);
        mhjAddNotification(title, body);
        // Browsers hide the system notification while the app is open, so show it here too.
        try {
          if (Notification.permission === 'granted' && navigator.serviceWorker) {
            const reg = await navigator.serviceWorker.ready;
            await reg.showNotification(title, { body, icon: 'app-logo.png', badge: 'app-logo.png', tag: 'mhj-' + Date.now() });
          }
        } catch (e) { console.warn('Show notification:', e); }
      });
    } catch (e) { console.warn('Push listener:', e); }
  }
}
