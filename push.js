/* My Health Journal: the bell and phone notifications.
   The server writes one entry to users/{uid}/notifications for every email it sends.
   The app only reads that list, 10 at a time. Entries older than 7 days are deleted. */
'use strict';

const MHJ_VAPID_KEY = 'BPyO9hSiSGAHeGzrnGB3PWPbFIy37Mo2CcbpnZKwrZEBPpXiSz8UUP0QlqWvU5VSN6f08SzRJAo7GVE_Nf2B6uM';
const FEED_PAGE = 10, FEED_DAYS = 7;
let feedCursor = null, stopUnread = null, unreadUid = null;

const notifRef = () => userDoc(firebase.auth().currentUser.uid).collection('notifications');
const feedStart = () => new Date(Date.now() - FEED_DAYS * 86400000).toISOString();
const seenKey = () => 'mhj:bellSeen:' + unreadUid;

/* ---------- Unread number, live ---------- */
function mhjWatchBell() {
  const uid = APP.isLoggedIn ? APP.user.uid : null;
  if (uid === unreadUid) return;
  stopUnread?.(); stopUnread = null; unreadUid = uid;
  renderUnread(0);
  if (!uid) return;
  if (!localStorage.getItem(seenKey())) localStorage.setItem(seenKey(), new Date(Date.now() - 86400000).toISOString());
  watchSince();
  if (localStorage.getItem('mhj:pushWanted') === '1' && 'Notification' in window && Notification.permission === 'granted') enablePush().catch(e => console.warn('Push:', e.message));
}
function watchSince() {
  stopUnread?.();
  stopUnread = notifRef().where('createdAt', '>', localStorage.getItem(seenKey())).limit(10)
    .onSnapshot(s => renderUnread(s.size), e => console.warn('Bell:', e.message));
}
function renderUnread(n) {
  const badge = $id('bellBadge'), bell = $id('bellBtn');
  if (!badge) return;
  if (n && badge.hidden) { bell.classList.remove('swing'); void bell.offsetWidth; bell.classList.add('swing'); }
  badge.hidden = !n;
  badge.textContent = n > 9 ? '9+' : String(n || '');
  bell.setAttribute('aria-label', n ? `Notifications, ${n > 9 ? 'more than 9' : n} new` : 'Notifications');
}

/* Only used when the server could not be reached, so it could not write the entry itself. */
window.mhjAddNotification = async (title, body, template) => {
  if (!firebase.auth().currentUser || !APP.isLoggedIn) return;
  try { await notifRef().add({ title: String(title).slice(0, 160), body: String(body).slice(0, 400), template: template || '', createdAt: new Date().toISOString() }); }
  catch (e) { console.warn('Bell entry:', e.message); }
};

/* ---------- The list ---------- */
const NOTIF_ICONS = [[/PASSWORD|PSWD|PIN|LOGIN|LOGOUT|DEVICE|SECURITY|SUSPICIOUS|FINGERPRINT|BACKUP_CODE|RECOVERED|OTP|TWO_FA/, 'shield'], [/READING_REMINDER/, 'clock'], [/^PULSE_/, 'beat'], [/^GLUCOSE_/, 'drop'], [/^BP_/, 'cuff'], [/READING|SYNC|JOURNAL/, 'list'], [/SUMMARY/, 'trends'], [/MEDICAL|EXPORT|LOGS|IMPORTED|_READY/, 'file'], [/BACKUP|DRIVE/, 'cloud'], [/EMAIL/, 'mail'], [/PHONE/, 'phone'], [/PHOTO/, 'camera'], [/ADDRESS/, 'pin'], [/EMERGENCY/, 'heart'], [/BLOOD/, 'drop'], [/NOTES/, 'note'], [/PROFILE|NAME|BIRTH|GENDER|WELCOME|ACCOUNT|LOCAL_DATA/, 'profile']];
const notifIcon = t => NOTIF_ICONS.find(([re]) => re.test(t || ''))?.[1] || 'bell';

function ago(iso) {
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  if (!Number.isFinite(min)) return '';
  if (min < 1) return 'Now';
  if (min < 60) return `${min} min ago`;
  if (min < 1440) return `${Math.round(min / 60)} h ago`;
  return new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
}

async function loadFeed(reset) {
  const list = $id('notifList'), more = $id('notifMore');
  if (reset) { feedCursor = null; list.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>'; }
  const seen = list.dataset.seen || '';
  let query = notifRef().where('createdAt', '>=', feedStart()).orderBy('createdAt', 'desc').limit(FEED_PAGE);
  if (feedCursor) query = query.startAfter(feedCursor);
  const snap = await query.get();
  if (reset) list.innerHTML = '';
  if (reset && snap.empty) { list.innerHTML = emptyState('bell', 'No Notifications Yet', 'Every email from the app also appears here for 7 days.'); }
  list.insertAdjacentHTML('beforeend', snap.docs.map((d, i) => {
    const n = d.data();
    return `<article class="notif${n.createdAt > seen ? ' is-new' : ''}" style="--i:${Math.min(i, 7)}"><span class="row-icon">${icon(notifIcon(n.template))}</span><div><h3>${esc(n.title)}</h3><p>${esc(n.body)}</p><time datetime="${esc(n.createdAt)}">${esc(ago(n.createdAt))}</time></div></article>`;
  }).join(''));
  feedCursor = snap.docs.at(-1) || feedCursor;
  more.hidden = snap.size < FEED_PAGE;
}

async function pruneFeed() {
  const snap = await notifRef().where('createdAt', '<', feedStart()).limit(200).get();
  if (snap.empty) return;
  const batch = db().batch();
  snap.docs.forEach(d => batch.delete(d.ref));
  await batch.commit();
}

async function mhjOpenFeed() {
  const list = $id('notifList');
  list.dataset.seen = localStorage.getItem(seenKey()) || '';
  renderPushSwitch();
  try {
    await loadFeed(true);
    localStorage.setItem(seenKey(), new Date().toISOString());
    renderUnread(0);
    watchSince();
    pruneFeed().catch(() => {});
  } catch (e) {
    console.error('Bell list:', e);
    list.innerHTML = emptyState('bell', 'We could not load this list', 'Check your internet and open it again.');
  }
}

/* ---------- Notifications on this phone ---------- */
const pushAvailable = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && typeof firebase.messaging === 'function';
const pushOn = () => !!localStorage.getItem('mhj:pushToken');

function renderPushSwitch() {
  const el = $id('pushSwitch');
  if (!el) return;
  el.setAttribute('aria-checked', String(pushOn()));
  $id('pushHelp').textContent = !pushAvailable() ? 'This browser cannot show notifications. On iPhone, add the app to your Home Screen first.'
    : Notification.permission === 'denied' ? 'Blocked in your browser. Allow notifications for this site in the browser settings.'
    : pushOn() ? 'On for this phone.' : 'Get the same messages on this phone, also when the app is closed.';
}

async function enablePush() {
  if (!pushAvailable()) throw Error('This browser cannot show notifications.');
  if (await Notification.requestPermission() !== 'granted') throw Error('Notifications are blocked. Allow them in your browser settings.');
  const token = await firebase.messaging().getToken({ vapidKey: MHJ_VAPID_KEY, serviceWorkerRegistration: await navigator.serviceWorker.ready });
  if (!token) throw Error('Notifications could not be turned on. Please try again.');
  await userDoc(firebase.auth().currentUser.uid).collection('fcmTokens').doc(token).set({ createdAt: new Date().toISOString(), userAgent: navigator.userAgent.slice(0, 120) });
  localStorage.setItem('mhj:pushToken', token);
  localStorage.setItem('mhj:pushWanted', '1');
}

async function disablePush() {
  const token = localStorage.getItem('mhj:pushToken'), uid = firebase.auth().currentUser?.uid;
  localStorage.removeItem('mhj:pushToken');
  if (token && uid) await userDoc(uid).collection('fcmTokens').doc(token).delete().catch(() => {});
  if (token && pushAvailable()) await firebase.messaging().deleteToken().catch(() => {});
}

// Logging out stops messages about this account on this phone. The choice is remembered for the next login.
window.mhjForgetPush = () => { disablePush().catch(() => {}); };

function mhjInitPush() {
  $id('notifMore').addEventListener('click', e => busy(e.currentTarget, () => loadFeed(false)));
  $id('pushSwitch').addEventListener('click', e => busy(e.currentTarget, async () => {
    try {
      if (pushOn()) { await disablePush(); localStorage.removeItem('mhj:pushWanted'); } else await enablePush();
    } finally { renderPushSwitch(); }
  }));
  if (pushAvailable()) {
    try { firebase.messaging().onMessage(p => { if (!APP.locked) showToast(p.notification?.title || 'New notification', 'info'); }); }
    catch (e) { console.warn('Push:', e.message); }
  }
}
