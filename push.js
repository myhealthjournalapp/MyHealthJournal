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

function mhjInitPush() {
  mhjRenderBell();
  document.getElementById('notifBellBtn')?.addEventListener('click', async () => {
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
      firebase.messaging().onMessage(payload => showToast(payload.notification?.title || 'New notification'));
    } catch (e) { console.warn('Push listener:', e); }
  }
}
