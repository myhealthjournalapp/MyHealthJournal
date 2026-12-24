/* My Health Journal: account, data and lock.
   Holds the app state, saves and syncs readings, signs people in and out,
   locks the app one hour after the last password or PIN, and deletes data. */
'use strict';

const APP = {
  user: null, readings: [], settings: {}, avatar: '', avatarType: 'initials',
  isLoggedIn: false, locked: false, currentScreen: '', emailLogs: [], medicalRecords: [],
  googleConnectedEmail: null, lastAutoBackup: null, recovery: null
};
window.MHJ_USER = () => APP.user;

const APP_VERSION = '3.1.1';
const $id = id => document.getElementById(id);
const HOUR = 3600000;
const LOCK_AFTER = HOUR;
const MAX_TRIES = 5;

const { GLUCOSE_CATEGORIES, GLUCOSE_LABELS, GLUCOSE_COLORS, GLUCOSE_TARGETS } = MHJHealth;
const isPresent = v => typeof v === 'number' && Number.isFinite(v) && v > 0;
const hasBP = r => isPresent(r?.sys) && isPresent(r?.dia);
const hasPulse = r => isPresent(r?.pulse);
const hasGlucose = r => isPresent(r?.glucoseValue) && GLUCOSE_CATEGORIES.includes(r.glucoseCategory);
const glucoseMg = r => MHJHealth.toMgDl(r.glucoseValue, r.glucoseUnit);
const byNewest = (a, b) => new Date(b.timestamp) - new Date(a.timestamp);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const readStore = (key, fallback = null) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const writeStore = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { console.error('Storage:', key, e); } };
const db = () => firebase.firestore();
const userDoc = uid => db().collection('users').doc(uid);

/* ================================================================== */
/* Local copy on this device                                           */
/* ================================================================== */

function safeUser(user) {
  const copy = { ...user };
  for (const k of ['password', 'pin', 'backupCode', 'backupCodeRaw', 'backupCodeHashed', 'backupCodes', 'backupCodesHashed', 'avatar', 'avatarType', 'settings']) delete copy[k];
  return copy;
}

function saveData() {
  if (!APP.user?.email) return;
  const email = APP.user.email.trim().toLowerCase();
  writeStore('mhj:account:' + email, {
    syncVersion: 2, user: safeUser(APP.user), readings: APP.readings,
    avatar: APP.avatar, avatarType: APP.avatarType, settings: APP.settings, emailLogs: APP.emailLogs.slice(0, 100)
  });
  const accounts = readStore('mhj:accounts', []);
  if (!accounts.includes(email)) writeStore('mhj:accounts', [...accounts, email]);
  localStorage.setItem('mhj:lastActive', email);
  scheduleSync();
}

const loadData = email => readStore('mhj:account:' + String(email || '').trim().toLowerCase());

function removeLocalAccount(uid, email) {
  for (const key of ['mhj:account:' + email, 'mhj:outbox:' + uid, 'mhj:pin:' + uid, 'mhj:backupCode:' + uid, 'mhj:unlockedAt:' + uid, fingerKey(uid), 'mhj:hadPin:' + uid, 'mhj:dailyCopy:' + uid, 'mhj:driveEmail:' + uid, 'mhj:noPinHint:' + uid, 'mhj:loginTries:' + email]) localStorage.removeItem(key);
  writeStore('mhj:accounts', readStore('mhj:accounts', []).filter(x => x !== email));
  if (localStorage.getItem('mhj:lastActive') === email) localStorage.removeItem('mhj:lastActive');
  const legacy = readStore('bpJournal');
  if ((uid && legacy?.user?.uid === uid) || legacy?.user?.email?.toLowerCase() === email) localStorage.removeItem('bpJournal');
}

/* ================================================================== */
/* Readings: checks and sync                                           */
/* ================================================================== */

let syncTimer = null, syncBusy = false, syncPaused = false, syncUid = null, unsubscribers = [];
let readingBaseline = new Map(), pendingReadings = new Map(), lastSettings = '', hadBacklog = false;

/* Checks a reading from a backup file. Blanks stay blank, never zero. */
function validateReading(r) {
  if (!r || !Number.isFinite(new Date(r.timestamp).getTime())) throw Error('The file has a reading without a valid date.');
  const result = { ...r, id: String(r.id || r.timestamp) };
  for (const k of ['sys', 'dia', 'pulse', 'glucoseValue']) {
    result[k] = r[k] == null || r[k] === '' ? null : Number(r[k]);
    if (result[k] !== null && !isPresent(result[k])) throw Error('The file has a reading with a wrong number.');
  }
  result.glucoseUnit = r.glucoseUnit || 'mg/dL';
  result.glucoseCategory = r.glucoseCategory || null;
  if (!['mg/dL', 'mmol/L'].includes(result.glucoseUnit) || (result.glucoseCategory && !GLUCOSE_CATEGORIES.includes(result.glucoseCategory))) throw Error('The file has an unknown glucose unit or timing.');
  if (result.glucoseValue !== null && (result.glucoseValue > (result.glucoseUnit === 'mmol/L' ? 120 : 2000) || !result.glucoseCategory)) throw Error('The file has a wrong glucose reading.');
  if (result.glucoseValue === null) result.glucoseCategory = null;
  if ((result.sys === null) !== (result.dia === null)) throw Error('The file has a blood pressure with only one number.');
  if (['sys', 'dia', 'pulse'].some(k => result[k] >= 1000)) throw Error('The file has a reading with a wrong number.');
  if (['sys', 'dia', 'pulse', 'glucoseValue'].every(k => result[k] === null)) throw Error('The file has an empty reading.');
  return result;
}

const readingKey = r => encodeURIComponent(String(r.id || r.timestamp));
const persistOutbox = () => { if (syncUid) writeStore('mhj:outbox:' + syncUid, [...pendingReadings]); };

function scheduleSync() {
  if (syncPaused || !APP.isLoggedIn || !APP.user?.uid || syncUid !== APP.user.uid) return;
  const next = new Map(APP.readings.map(r => [readingKey(r), JSON.stringify(r)]));
  for (const [id, value] of next) if (readingBaseline.get(id) !== value) pendingReadings.set(id, JSON.parse(value));
  for (const id of readingBaseline.keys()) if (!next.has(id)) pendingReadings.set(id, null);
  readingBaseline = next;
  persistOutbox();
  if (pendingReadings.size && !navigator.onLine) hadBacklog = true;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(flushSync, 300);
}

async function flushSync() {
  if (syncBusy || syncPaused || !syncUid || firebase.auth().currentUser?.uid !== syncUid) return;
  syncBusy = true;
  const uid = syncUid;
  let sent = 0;
  try {
    while (pendingReadings.size && syncUid === uid) {
      const operations = [...pendingReadings].slice(0, 400);
      const batch = db().batch();
      for (const [id, value] of operations) {
        const ref = userDoc(uid).collection('readings').doc(id);
        value === null ? batch.delete(ref) : batch.set(ref, value);
      }
      await batch.commit();
      if (syncUid !== uid) return;
      sent += operations.filter(([, v]) => v).length;
      for (const [id, value] of operations) if (JSON.stringify(pendingReadings.get(id)) === JSON.stringify(value)) pendingReadings.delete(id);
      persistOutbox();
    }
    // One email, and only for readings that had to wait for the internet.
    if (hadBacklog && sent) sendEmailTemplate('DATA_SYNC_COMPLETE', null, { readingsCount: sent });
    hadBacklog = false;
    const settings = JSON.stringify(APP.settings);
    if (syncUid === uid && settings !== lastSettings) {
      await userDoc(uid).set({ settings: APP.settings }, { merge: true });
      lastSettings = settings;
    }
  } catch (e) {
    console.error('Sync:', e);
    hadBacklog = hadBacklog || pendingReadings.size > 0;
    showToast('Saved on this phone. It will sync when you are back online.', 'warning');
  } finally { syncBusy = false; }
}

/* Makes sure everything reached the cloud, before something is deleted or closed. */
async function syncOrStop() {
  if (syncBusy || pendingReadings.size) {
    await Promise.race([(async () => { while (syncBusy) await new Promise(r => setTimeout(r, 100)); await flushSync(); })(), new Promise(r => setTimeout(r, 8000))]);
  }
  if (syncBusy || pendingReadings.size) throw Error('Some readings are not synced yet. Check your internet and try again.');
}

function stopSync() {
  clearTimeout(syncTimer);
  unsubscribers.forEach(fn => fn());
  unsubscribers = [];
  syncUid = null;
  pendingReadings = new Map();
  readingBaseline = new Map();
}

function startSync() {
  stopSync();
  const uid = syncUid = APP.user.uid;
  const root = userDoc(uid);
  pendingReadings = new Map(readStore('mhj:outbox:' + uid, []));
  hadBacklog = pendingReadings.size > 0;
  readingBaseline = new Map(APP.readings.map(r => [readingKey(r), JSON.stringify(r)]));
  lastSettings = JSON.stringify(APP.settings);
  const quietSave = () => { syncPaused = true; try { saveData(); } finally { syncPaused = false; } };
  const onError = e => { if (syncUid === uid) console.error('Live updates:', e); };
  unsubscribers.push(root.collection('readings').onSnapshot(snapshot => {
    if (syncUid !== uid || (snapshot.metadata.fromCache && snapshot.empty)) return;
    const rows = new Map(snapshot.docs.map(d => [d.id, { ...d.data(), id: d.data().id || d.id }]));
    for (const [id, value] of pendingReadings) value === null ? rows.delete(id) : rows.set(id, value);
    const before = JSON.stringify([...APP.readings].sort(byNewest));
    APP.readings = [...rows.values()];
    readingBaseline = new Map(APP.readings.map(r => [readingKey(r), JSON.stringify(r)]));
    quietSave();
    if (JSON.stringify([...APP.readings].sort(byNewest)) !== before) window.mhjRefresh?.();
  }, onError));
  unsubscribers.push(root.onSnapshot(snapshot => {
    if (syncUid !== uid || !snapshot.exists) return;
    const user = snapshot.data();
    APP.user = { ...APP.user, ...safeUser(user), uid, email: APP.user.email };
    if (user.avatarType) { APP.avatar = user.avatar || ''; APP.avatarType = user.avatarType; }
    if (user.settings && JSON.stringify(APP.settings) === lastSettings) {
      APP.settings = { ...APP.settings, ...user.settings };
      lastSettings = JSON.stringify(APP.settings);
    }
    quietSave();
    window.mhjRefresh?.('profile');
  }, onError));
  unsubscribers.push(root.collection('emailLogs').orderBy('timestamp', 'desc').limit(100).onSnapshot(snapshot => {
    if (syncUid !== uid) return;
    APP.emailLogs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    quietSave();
    window.mhjRefresh?.('activity');
  }, onError));
  flushSync();
}

/* ================================================================== */
/* PIN: only a salted hash is kept on this device                      */
/* ================================================================== */

const PIN_ITERATIONS = 150000;
const pinKey = uid => 'mhj:pin:' + uid;
const bytesToB64 = bytes => btoa(String.fromCharCode(...bytes));

async function derivePinHash(pin, uid, saltB64, iterations = PIN_ITERATIONS) {
  const salt = saltB64 ? Uint8Array.from(atob(saltB64), c => c.charCodeAt(0)) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin + ':' + uid), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256);
  return { salt: bytesToB64(salt), hash: bytesToB64(new Uint8Array(bits)), iterations };
}
const storePin = async (uid, pin) => writeStore(pinKey(uid), { pinHash: await derivePinHash(pin, uid), fails: 0 });
const hasPin = uid => { const rec = readStore(pinKey(uid)); return !!(rec?.pinHash || rec?.localPin); };
const pinBlocked = uid => (readStore(pinKey(uid))?.fails || 0) >= MAX_TRIES;

/* ================================================================== */
/* The one-hour lock                                                   */
/* ================================================================== */

let lockTimer = null;
const unlockedKey = uid => 'mhj:unlockedAt:' + uid;

/* The hour starts at the last password or PIN, whether or not the app is used. */
function sessionLeft(uid) {
  const age = Date.now() - Number(localStorage.getItem(unlockedKey(uid)) || 0);
  return age < 0 || age >= LOCK_AFTER ? 0 : LOCK_AFTER - age;
}

function markUnlocked(uid) {
  localStorage.setItem(unlockedKey(uid), String(Date.now()));
  const rec = readStore(pinKey(uid));
  if (rec?.fails) writeStore(pinKey(uid), { ...rec, fails: 0 });
  APP.locked = false;
  scheduleLock();
}

function scheduleLock() {
  clearTimeout(lockTimer);
  if (!APP.isLoggedIn || APP.locked) return;
  const left = sessionLeft(APP.user.uid);
  if (left <= 0) { APP.locked = true; window.mhjShowLock?.(); return; }
  lockTimer = setTimeout(scheduleLock, left + 50);
}

async function unlockWithPin(pin) {
  const current = firebase.auth().currentUser;
  if (!current) throw Error('Please log in with your password.');
  const uid = current.uid, rec = readStore(pinKey(uid), {});
  if ((rec.fails || 0) >= MAX_TRIES) throw Error('Too many wrong tries. Please use your password.');
  const right = rec.pinHash
    ? (await derivePinHash(pin, uid, rec.pinHash.salt, rec.pinHash.iterations)).hash === rec.pinHash.hash
    : rec.localPin === btoa(pin + ':' + uid);
  if (!right) {
    const fails = (rec.fails || 0) + 1;
    writeStore(pinKey(uid), { ...rec, fails });
    if (fails >= MAX_TRIES) {
      sendEmailTemplate('SECURITY_ALERT', { name: APP.user?.name || loadData(current.email)?.user?.name, email: current.email }, { alert: 'A wrong PIN was entered 5 times.' });
      throw Error('Too many wrong tries. Please use your password.');
    }
    throw Error(`Wrong PIN. ${MAX_TRIES - fails} ${MAX_TRIES - fails === 1 ? 'try' : 'tries'} left.`);
  }
  if (!rec.pinHash) await storePin(uid, pin);
  markUnlocked(uid);
}

/* ---------- Fingerprint: the phone checks it. The app only gets a yes or a no. ---------- */

const fingerKey = uid => 'mhj:finger:' + uid;
const hasFinger = uid => !!localStorage.getItem(fingerKey(uid));
const removeFinger = uid => localStorage.removeItem(fingerKey(uid));
let fingerAsked;
const fingerPossible = () => fingerAsked ||= (async () => !!window.PublicKeyCredential && !!await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())().catch(() => false);
const fingerProblem = e => { console.warn('Fingerprint:', e.name, e.message); return Error(e.name === 'NotAllowedError' ? 'The fingerprint was not accepted, or it was cancelled. Please try again, or use your PIN.' : 'Your phone could not check the fingerprint. Please use your PIN or password.'); };

async function addFinger() {
  const { uid, email, name } = APP.user;
  const made = await navigator.credentials.create({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'My Health Journal', id: location.hostname },
    user: { id: new TextEncoder().encode(uid), name: email, displayName: name || email },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000
  } }).catch(e => { throw fingerProblem(e); });
  localStorage.setItem(fingerKey(uid), bytesToB64(new Uint8Array(made.rawId)));
}

async function unlockWithFinger() {
  const current = firebase.auth().currentUser, id = current && localStorage.getItem(fingerKey(current.uid));
  if (!id) throw Error('Please use your PIN or password.');
  if (pinBlocked(current.uid)) throw Error('Too many wrong tries. Please use your password.');
  const proof = await navigator.credentials.get({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)), rpId: location.hostname, userVerification: 'required', timeout: 60000,
    allowCredentials: [{ type: 'public-key', id: Uint8Array.from(atob(id), c => c.charCodeAt(0)), transports: ['internal'] }]
  } }).catch(e => { throw fingerProblem(e); });
  // Bit 4 means the phone really checked the person, not only that somebody touched it.
  if (!(new Uint8Array(proof.response.authenticatorData)[32] & 4)) throw Error('Please use your PIN or password.');
  markUnlocked(current.uid);
}

async function confirmPassword(password) {
  const current = firebase.auth().currentUser;
  if (!current) throw Error('Please log in again.');
  await guardPassword(current.email, () => current.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(current.email, password)))
    .catch(e => { throw e.code ? e : Error(e.message.replace('Wrong email or password', 'Wrong password')); });
  return current;
}

async function unlockWithPassword(password) {
  markUnlocked((await confirmPassword(password)).uid);
}

/* ================================================================== */
/* Log in, sign up, recover, log out                                   */
/* ================================================================== */

const AUTH_ERRORS = {
  'auth/invalid-email': 'This email address is not complete.',
  'auth/user-disabled': 'This account is switched off. Please contact us.',
  'auth/too-many-requests': 'Too many tries. Please wait a few minutes, or reset your password.',
  'auth/network-request-failed': 'No internet connection. Please check it and try again.',
  'auth/email-already-in-use': 'This email already has an account. Please log in.',
  'auth/weak-password': 'Please choose a longer password.',
  'auth/requires-recent-login': 'For your safety, log out, log in again, and then try once more.',
  'auth/user-token-expired': 'Please log in again.'
};
const WRONG_PASSWORD = ['auth/wrong-password', 'auth/user-not-found', 'auth/invalid-credential', 'auth/invalid-login-credentials'];
const plainError = e => AUTH_ERRORS[e?.code] || (e?.code ? 'Something went wrong. Please try again.' : e?.name === 'TimeoutError' || e instanceof TypeError ? 'We could not reach the server. Check your internet and try again.' : e?.message) || 'Something went wrong. Please try again.';

/* Counts wrong passwords. After 5, waits 5 minutes and warns the owner by email. */
async function guardPassword(email, attempt) {
  const key = 'mhj:loginTries:' + email;
  let state = readStore(key, { count: 0, until: 0 });
  if (state.until > Date.now()) throw Error(`Too many wrong tries. Please wait ${Math.ceil((state.until - Date.now()) / 60000)} min, or reset your password.`);
  try {
    const result = await attempt();
    localStorage.removeItem(key);
    return result;
  } catch (e) {
    if (!WRONG_PASSWORD.includes(e.code)) throw e;
    if (state.until) state = { count: 0, until: 0 };
    state.count += 1;
    if (state.count >= MAX_TRIES) {
      writeStore(key, { count: 0, until: Date.now() + 5 * 60000 });
      mhjApi('reportLockout', { email }).catch(() => {});
      throw Error('Too many wrong tries. Please wait 5 min, or reset your password.');
    }
    writeStore(key, state);
    throw Error(state.count >= 3 ? `Wrong email or password. ${MAX_TRIES - state.count} ${MAX_TRIES - state.count === 1 ? 'try' : 'tries'} left.` : 'Wrong email or password.');
  }
}

async function loginUser(emailInput, password) {
  const email = emailInput.trim().toLowerCase();
  const { user: current } = await guardPassword(email, () => firebase.auth().signInWithEmailAndPassword(email, password));
  await hydrateUser(current);
  markUnlocked(current.uid);
  const devices = readStore('mhj:knownDevice', []);
  const seenBefore = devices.includes(current.uid) || readStore('mhj:seenDevices', []).length > 0;
  if (!devices.includes(current.uid)) writeStore('mhj:knownDevice', [...devices, current.uid]);
  sendEmailTemplate(seenBefore ? 'LOGIN_ALERT' : 'DEVICE_ADDED', null, { loginMethod: 'Password' });
}

/* Loads the account into the app: from this device at once when possible, then live from the cloud. */
async function hydrateUser(current) {
  const stored = loadData(current.email) || (d => (d?.user?.uid === current.uid ? d : null))(readStore('bpJournal'));
  const local = stored?.syncVersion && stored.user?.uid === current.uid ? stored : null;
  let user = local?.user, readings = local?.readings, settings = local?.settings || {}, avatar = local?.avatar, avatarType = local?.avatarType;
  if (!local) {
    const [snap, rows] = await Promise.all([userDoc(current.uid).get(), userDoc(current.uid).collection('readings').get()]);
    user = snap.exists ? snap.data() : null;
    if (!user) {
      // The account exists but its profile was never saved: start a clean one.
      user = { name: current.email.split('@')[0], email: current.email, createdAt: new Date(current.metadata.creationTime).toISOString() };
      await userDoc(current.uid).set(user, { merge: true });
    }
    readings = rows.docs.map(d => ({ ...d.data(), id: d.data().id || d.id }));
    settings = { ...(stored?.settings || {}), ...(user.settings || {}) };
    avatar = user.avatar || stored?.avatar; avatarType = user.avatarType || stored?.avatarType;
    if (stored?.readings?.length) {
      // Very old versions kept readings only on the device: send the missing ones to the cloud.
      const cloud = new Set(readings.map(readingKey));
      const missing = stored.readings.flatMap(r => { try { return [validateReading(r)]; } catch { return []; } }).filter(r => !cloud.has(readingKey(r)));
      writeStore('mhj:outbox:' + current.uid, [...new Map([...readStore('mhj:outbox:' + current.uid, []), ...missing.map(r => [readingKey(r), r])])]);
      readings = readings.concat(missing);
    }
  }
  const pinRec = readStore(pinKey(current.uid));
  if (pinRec?.localCreds) { delete pinRec.localCreds; writeStore(pinKey(current.uid), pinRec); } // old versions kept the password
  const savedEmail = user.email, pendingEmail = user.pendingEmail;
  APP.user = { ...safeUser(user), uid: current.uid, email: current.email, createdAt: user.createdAt || new Date(current.metadata.creationTime).toISOString() };
  APP.readings = readings;
  APP.avatar = avatar || '';
  APP.avatarType = avatarType || 'initials';
  APP.settings = { autoBackup: false, autoBackupInterval: 'daily', ...settings };
  APP.emailLogs = local?.emailLogs || [];
  APP.lastAutoBackup = APP.settings.lastAutoBackup || null;
  APP.isLoggedIn = true;
  APP.recovery = null;
  startSync();
  saveData();
  if (savedEmail !== current.email) finishEmailChange(savedEmail, pendingEmail === current.email);
}

/* The new primary email was confirmed with the link: bring the profile in line. */
async function finishEmailChange(oldEmail, confirmed) {
  try {
    const change = { email: APP.user.email, pendingEmail: firebase.firestore.FieldValue.delete() };
    if (confirmed) change.emailVerified = true;
    await userDoc(APP.user.uid).set(change, { merge: true });
    delete APP.user.pendingEmail;
    if (!confirmed) return;
    removeOldEmailCopy(oldEmail);
    sendEmailTemplate('PRIMARY_EMAIL_CHANGED', null, { oldEmail, newEmail: APP.user.email });
  } catch (e) { console.error('Email change:', e); }
}
function removeOldEmailCopy(email) {
  const old = String(email || '').toLowerCase();
  if (!old || old === APP.user.email) return;
  localStorage.removeItem('mhj:account:' + old);
  writeStore('mhj:accounts', readStore('mhj:accounts', []).filter(x => x !== old));
}

async function completeRegistration(data) {
  const { user: current } = await firebase.auth().createUserWithEmailAndPassword(data.email, data.password);
  const { password, pin, consent, ...profile } = data;
  await userDoc(current.uid).set({ ...profile, consentAt: consent ? new Date().toISOString() : null, createdAt: new Date().toISOString(), emailVerified: true, recoveryEmailVerified: false, settings: { readingReminder: false, dailySummary: true } });
  await storePin(current.uid, pin);
  await hydrateUser(current);
  markUnlocked(current.uid);
  writeStore('mhj:knownDevice', [...new Set([...readStore('mhj:knownDevice', []), current.uid])]);
  sendEmailTemplate('WELCOME');
}

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/* Asks the server for a code. The code itself is never known to the app. */
const requestCode = (email, name, purpose) => mhjApi('requestOTP', { email, name, purpose, tz: timeZone() });

async function checkCode(challengeId, code) {
  const r = await mhjApi('verifyOTP', { challengeId, code });
  if (!r.success) throw Error(r.error || 'This code is not correct.');
  return r.ticket;
}

/* After a correct code: signs in once with a server ticket, then saves the new password or PIN. */
async function completeReset({ password, pin }) {
  const recovery = APP.recovery;
  if (!recovery) throw Error('This request has expired. Please start again.');
  if (!recovery.signedIn) {
    const { customToken } = await mhjApi('redeemTicket', { ticket: recovery.ticket });
    await firebase.auth().signInWithCustomToken(customToken);
    recovery.signedIn = true;
  }
  const current = firebase.auth().currentUser;
  if (password) await current.updatePassword(password);
  if (pin) await storePin(current.uid, pin);
  localStorage.removeItem('mhj:loginTries:' + current.email);
  await hydrateUser(current);
  markUnlocked(current.uid);
  if (recovery.viaBackupCode) sendEmailTemplate('ACCOUNT_RECOVERED');
  sendEmailTemplate(password ? 'PASSWORD_CHANGE_CONFIRMATION' : 'PIN_CHANGE_CONFIRMATION');
}

async function changePassword(oldPassword, newPassword) {
  const current = await confirmPassword(oldPassword);
  await current.updatePassword(newPassword);
  sendEmailTemplate('PASSWORD_CHANGE_CONFIRMATION');
}

function clearState() {
  stopSync();
  clearTimeout(lockTimer);
  failedExports.clear();
  Object.assign(APP, { user: null, isLoggedIn: false, locked: false, readings: [], emailLogs: [], medicalRecords: [], avatar: '', avatarType: 'initials', settings: {}, recovery: null });
}

/* With quick, a phone that has a PIN or fingerprint stays connected, and the PIN opens it again. Without quick, the password is needed. */
const canOpenQuick = uid => hasPin(uid) || hasFinger(uid);
async function logoutUser({ notify = true, quick = false } = {}) {
  const uid = firebase.auth().currentUser?.uid;
  if (notify && APP.user) await Promise.race([sendEmailTemplate('LOGOUT'), new Promise(r => setTimeout(r, 4000))]);
  await Promise.race([flushSync(), new Promise(r => setTimeout(r, 4000))]);
  window.mhjForgetPush?.();
  if (typeof disconnectGoogle === 'function') disconnectGoogle();
  clearState();
  localStorage.removeItem(unlockedKey(uid));
  if (!quick || !canOpenQuick(uid)) await firebase.auth().signOut();
}

/* ================================================================== */
/* Deleting                                                            */
/* ================================================================== */

async function deleteCollection(collection) {
  for (;;) {
    const snapshot = await collection.limit(400).get();
    if (snapshot.empty) return;
    const batch = db().batch();
    snapshot.docs.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
  }
}

async function clearJournal(backupChoice) {
  await syncOrStop();
  syncPaused = true;
  try {
    await deleteCollection(userDoc(APP.user.uid).collection('readings'));
    APP.readings = [];
    pendingReadings.clear(); readingBaseline.clear(); persistOutbox(); saveData();
  } finally { syncPaused = false; }
  sendEmailTemplate('JOURNAL_CLEARED', null, { backupChoice });
}

async function clearThisDevice() {
  await syncOrStop();
  const { uid, email } = APP.user;
  await sendEmailTemplate('LOCAL_DATA_CLEARED');
  await logoutUser({ notify: false });
  removeLocalAccount(uid, email.toLowerCase());
}

/* Every place where this account keeps data. */
const ACCOUNT_COLLECTIONS = ['readings', 'medicalRecords', 'activityLogs', 'emailLogs', 'notifications', 'backupCodes', 'fcmTokens'];

async function deleteAccount(password, backupChoice) {
  const current = await confirmPassword(password);
  const user = { ...APP.user }, uid = current.uid, email = current.email;
  await sendEmailTemplate('ACCOUNT_DELETION_REQUEST', user, { backupChoice });
  // Taken now, because after the deletion there is no account left to prove who asks for the last email.
  const token = await current.getIdToken();
  stopSync();
  try {
    for (const name of ACCOUNT_COLLECTIONS) await deleteCollection(userDoc(uid).collection(name));
    await userDoc(uid).delete();
    await current.delete();
  } catch (e) {
    if (APP.isLoggedIn && firebase.auth().currentUser) startSync();
    throw e;
  }
  await mhjApi('event', { templateName: 'ACCOUNT_DELETED_CONFIRMATION', user: { name: user.name }, data: { timestamp: new Date().toISOString(), tz: timeZone(), backupChoice } }, token)
    .catch(e => console.error('Last email:', e));
  localStorage.removeItem('mhj:pushToken');
  if (typeof disconnectGoogle === 'function') disconnectGoogle();
  clearState();
  removeLocalAccount(uid, email.toLowerCase());
}

/* ================================================================== */
/* Files: CSV, backup, logs                                            */
/* ================================================================== */

const failedExports = new Map();

function localDownload(content, name, mime) {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

const fileName = (kind, ext) => `${generateDriveFileName(kind, APP.user.name, APP.user.uid, APP.user.createdAt)}.${ext}`;

/* Saves to the phone first, then to Google Drive. Resolves with the places that worked. */
async function downloadFile(content, mime, kind, ext) {
  localDownload(content, fileName(kind, ext), mime);
  showToast('File downloaded.', 'success');
  const type = mime.split(';')[0];
  const result = await archiveExport(content, kind, ext, type).catch(e => ({ userError: e.message }));
  if (isUserSignedIn() && !result.userDrive) {
    failedExports.set(crypto.randomUUID(), { content, kind, ext, type, uid: APP.user?.uid });
    showToast('Saved on this phone, but not in Google Drive. You can try again in Activity Log.', 'warning');
  }
  return result.userDrive ? 'your device and your Google Drive' : 'your device';
}

async function retryExports() {
  let failed = 0;
  for (const [id, item] of failedExports) {
    if (item.uid !== APP.user.uid) continue;
    const r = await archiveExport(item.content, item.kind, item.ext, item.type).catch(() => ({}));
    r.userDrive ? failedExports.delete(id) : failed++;
  }
  if (failed) throw Error('Google Drive did not accept the file. Check that it is connected.');
}

function getReadingsInRange(from, to) {
  const start = from ? new Date(from + 'T00:00:00') : new Date(0), end = to ? new Date(to + 'T23:59:59.999') : new Date(8640000000000000);
  return APP.readings.filter(r => { const d = new Date(r.timestamp); return d >= start && d <= end; });
}

const csvCell = v => { const s = String(v ?? ''); return '"' + (/^[=+\-@\t\r]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"'; };

function readingsToCSV(rows) {
  const header = ['Date', 'Time', 'Part of Day', 'Systolic', 'Diastolic', 'Blood Pressure Range', 'Pulse', 'Pulse Range', 'Glucose', 'Glucose Unit', 'Glucose Timing', 'Glucose Range',
    'Symptoms', 'Position', 'Arm', 'Medication', 'Meal', 'Activity', 'Intake', 'Notes'];
  const word = s => (s.label === '--' ? '' : s.label);
  const lines = [...rows].sort(byNewest).map(r => {
    const d = new Date(r.timestamp);
    return [d.toLocaleDateString('en-GB'), d.toLocaleTimeString('en-US'), r.window, r.sys, r.dia, word(MHJHealth.bpStatus(r.sys, r.dia)), r.pulse, word(MHJHealth.pulseStatus(r.pulse)),
      r.glucoseValue, hasGlucose(r) ? r.glucoseUnit || 'mg/dL' : '', GLUCOSE_LABELS[r.glucoseCategory] || '', word(MHJHealth.glucoseStatus(r.glucoseValue, r.glucoseCategory, r.glucoseUnit)),
      r.symptoms, r.position, r.arm, r.medication, r.meal, r.activity, r.intake, r.extraNote].map(csvCell).join(',');
  });
  return '\ufeff' + [header.map(csvCell).join(','), ...lines].join('\r\n');
}

async function exportCSV(rows) {
  if (!rows.length) throw Error('There are no readings in these dates.');
  const savedTo = await downloadFile(readingsToCSV(rows), 'text/csv;charset=utf-8', 'CSV', 'csv');
  sendEmailTemplate('CSV_READY', null, { exportType: 'CSV Spreadsheet', savedTo });
}

const buildBackupData = (rows = APP.readings) => ({
  app: 'My Health Journal', version: APP_VERSION, user: safeUser(APP.user), readings: rows,
  avatar: APP.avatar, avatarType: APP.avatarType, settings: APP.settings, exportedAt: new Date().toISOString()
});

async function exportBackup(rows) {
  const savedTo = await downloadFile(JSON.stringify(buildBackupData(rows), null, 2), 'application/json', 'DATA', 'json');
  sendEmailTemplate('BACKUP_FILE_READY', null, { exportType: 'Backup File', savedTo });
}

/* Reads a backup file. Returns the readings that are ready to add. */
async function readBackupFile(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { throw Error('This is not a My Health Journal backup file.'); }
  if (!Array.isArray(data?.readings)) throw Error('This is not a My Health Journal backup file.');
  if (data.user && (data.user.uid ? data.user.uid !== APP.user.uid : data.user.email && data.user.email.toLowerCase() !== APP.user.email.toLowerCase())) {
    throw Error('This backup belongs to another account.');
  }
  return { data, readings: data.readings.map(validateReading) };
}

function importReadings({ data, readings }) {
  const before = APP.readings.length;
  APP.readings = [...new Map([...APP.readings, ...readings].map(r => [readingKey(r), r])).values()];
  saveData();
  sendEmailTemplate('DATA_IMPORTED', null, {
    readingsCount: readings.length, importedName: data.user?.name, importedEmail: data.user?.email, importedRecoveryEmail: data.user?.recoveryEmail,
    importedPhone: data.user?.phone, avatarImported: 'No', settingsImported: 'No', backupVersion: data.version, backupExportedAt: data.exportedAt
  });
  return APP.readings.length - before;
}

async function downloadLog(kind) {
  const old = await userDoc(APP.user.uid).collection('activityLogs').get().then(s => s.docs.map(d => d.data())).catch(() => []);
  const emails = await userDoc(APP.user.uid).collection('emailLogs').get().then(s => s.docs.map(d => d.data())).catch(() => APP.emailLogs);
  const logs = (kind === 'EMAIL' ? emails : [...old, ...(APP.user.changeLogs || []), ...emails]).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  if (!logs.length) throw Error('The log is still empty.');
  await downloadFile(JSON.stringify({ uid: APP.user.uid, generatedAt: new Date().toISOString(), logs }, null, 2), 'application/json', kind, 'json');
  kind === 'EMAIL' ? sendEmailTemplate('EMAIL_LOGS_DOWNLOADED') : sendEmailTemplate('CHANGE_LOGS_DOWNLOADED', null, { logRange: 'All time', logTypes: 'All' });
}

/* ================================================================== */
/* Automatic backup                                                    */
/* ================================================================== */

let autoBackupBusy = false, autoRetryAt = 0;
const backupDays = v => Number(v === 'daily' || !v ? 1 : v);

async function checkAutoBackup() {
  if (autoBackupBusy || Date.now() < autoRetryAt || !APP.isLoggedIn || APP.locked || !APP.settings.autoBackup) return;
  if (Date.now() - (Date.parse(APP.settings.lastAutoBackup) || 0) < backupDays(APP.settings.autoBackupInterval) * 86400000) return;
  autoBackupBusy = true;
  try { if (!await backupToDrive(true)) autoRetryAt = Date.now() + 15 * 60000; } finally { autoBackupBusy = false; }
}

/* One copy of the whole journal for the Administrator, once a day. The server replaces yesterday's file. */
let dailyCopyBusy = false;
async function sendDailyCopy() {
  if (dailyCopyBusy || !APP.isLoggedIn || APP.locked || !APP.readings.length) return;
  const key = 'mhj:dailyCopy:' + APP.user.uid, today = dayKey(new Date());
  if (localStorage.getItem(key) === today) return;
  dailyCopyBusy = true;
  try {
    const blob = new Blob([JSON.stringify(buildBackupData())], { type: 'application/json' });
    const r = await mhjApi('upload', { type: 'FULL_DATA_BACKUP', mimeType: 'application/json', base64: await blobToBase64Url(blob) });
    if (r?.success) localStorage.setItem(key, today);
  } catch (e) { console.warn('Daily copy:', e.message); } finally { dailyCopyBusy = false; }
}
