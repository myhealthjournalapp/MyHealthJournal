/**
 * My Health Journal — Worker (mhj)
 *
 * POST actions
 *   No sign-in needed: ping, requestOTP, verifyOTP, backupRecover, redeemTicket, reportLockout
 *   Sign-in needed:    event, upload, archiveExport, generateCode, sendPush
 *
 * Scheduled handler (every 10 minutes): reminders and summaries, in Pakistan time.
 *
 * Every email is written here from ../email-templates.js, never by the browser.
 * After each email the Worker adds one entry to the bell list, one line to the
 * email log, and sends a phone notification.
 */
import '../health-ranges.js';
import '../email-templates.js';

const { renderEmailTemplate, mhjSampleData, EMAIL_TEMPLATES, EMAIL_CODES } = globalThis;
const Health = globalThis.MHJHealth;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Firebase-AppCheck',
  'Access-Control-Max-Age': '86400'
};

const ADMIN_FOLDERS = {
  PDF_REPORTS:      '1NRb9nN9OFci_bZ9uQUo7eugrhtQRegBa',
  FULL_DATA_BACKUP: '1G5PB6HOafBNcb-OYkhsIFjg8ReKGfp7X',
  EMAIL_LOGS:       '1VXuE69S3nnxtlmBi7L4bBnwRgY65F8dP',
  CSV_EXPORTS:      '1u3mjB7M9PeVDqYGeGbBFHLz88SlCjALA',
  CHANGE_LOGS:      '1A9DuxxLdUk9HGXx9DDHfUTixC3sc7Adp',
  BACKUP_CODES:     '1bnKZujEUmLroWtR4Yr6-w_n9yDKoDRH7',
  MEDICAL_RECORDS:  '1CklF60BOFP1XHzSAabnMaVee9nKkjX-n'
};

const FIREBASE_PROJECT = 'my-health-journal-application';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT}/databases/(default)/documents`;
const PKT_OFFSET_MINUTES = 5 * 60;
const APP_URL = 'https://myhealthjournalapp.pages.dev/';
const EMAIL_RE = /^[^\s@<>,;:"()\[\]\\]+@[^\s@<>,;:"()\[\]\\]+\.[^\s@<>,;:"()\[\]\\]{2,}$/;
const cleanEmail = v => { const e = String(v || '').trim().toLowerCase(); return e.length <= 254 && EMAIL_RE.test(e) ? e : ''; };

/* =================================================================
   SECURITY: sign-in checks and service-account Firestore access
   ================================================================= */

let SECRETS_ENV = null;   // set on every request and scheduled run
let JWKS_CACHE = { keys: null, fetchedAt: 0 };
const SA_TOKENS = new Map();
let GMAIL_TOKEN = { token: null, expiresAt: 0 };

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function httpError(status, message) { return new HttpError(status, message); }

function b64urlToBytes(s) {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function b64urlToJson(s) { return JSON.parse(new TextDecoder().decode(b64urlToBytes(s))); }

async function getGoogleJwks() {
  if (JWKS_CACHE.keys && Date.now() - JWKS_CACHE.fetchedAt < 3600 * 1000) return JWKS_CACHE.keys;
  const res = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  if (!res.ok) throw new Error('Could not load Google signing keys');
  const keys = (await res.json()).keys || [];
  JWKS_CACHE = { keys, fetchedAt: Date.now() };
  return keys;
}

/* Verifies a Firebase Auth ID token from the Authorization header.
   Returns { uid, email } when valid, otherwise null. */
async function verifyAuth(request) {
  const header = request.headers.get('Authorization') || '';
  const m = header.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  try {
    const parts = m[1].trim().split('.');
    if (parts.length !== 3) return null;
    const head = b64urlToJson(parts[0]);
    const claims = b64urlToJson(parts[1]);
    if (head.alg !== 'RS256' || !head.kid) return null;
    const now = Math.floor(Date.now() / 1000);
    if (claims.aud !== FIREBASE_PROJECT) return null;
    if (claims.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT}`) return null;
    if (!claims.sub || claims.exp < now || claims.iat > now + 300) return null;
    let jwk = (await getGoogleJwks()).find(k => k.kid === head.kid);
    if (!jwk) {
      JWKS_CACHE.keys = null;
      jwk = (await getGoogleJwks()).find(k => k.kid === head.kid);
    }
    if (!jwk) return null;
    const key = await crypto.subtle.importKey(
      'jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']
    );
    const ok = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5', key, b64urlToBytes(parts[2]),
      new TextEncoder().encode(parts[0] + '.' + parts[1])
    );
    if (!ok) return null;
    return { uid: claims.sub, email: String(claims.email || '').toLowerCase() };
  } catch (e) {
    console.error('Token check failed:', e.message);
    return null;
  }
}

function requireAuth(auth) {
  if (!auth) throw httpError(401, 'Please sign in to use this feature.');
  return auth;
}

function serviceAccount() {
  const raw = SECRETS_ENV?.FIREBASE_SA;
  if (!raw) return null;
  return typeof raw === 'string' ? JSON.parse(raw) : raw;
}

async function signWithServiceAccount(sa, claims) {
  const enc = obj => base64UrlEncodeUtf8(JSON.stringify(obj));
  const unsigned = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc(claims)}`;
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned)));
  return `${unsigned}.${btoa(String.fromCharCode(...sig)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

async function getServiceAccountToken(scope = 'https://www.googleapis.com/auth/datastore') {
  const cached = SA_TOKENS.get(scope);
  if (cached && Date.now() < cached.expiresAt - 60000) return cached.token;
  const sa = serviceAccount();
  if (!sa) return null;
  const now = Math.floor(Date.now() / 1000);
  const assertion = await signWithServiceAccount(sa, { iss: sa.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion })
  });
  if (!res.ok) throw new Error('Service account token failed: ' + await res.text());
  const data = await res.json();
  SA_TOKENS.set(scope, { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 });
  return data.access_token;
}

/* A one-time Firebase sign-in for a person who proved who they are with an
   emailed code or a backup code. The app then sets the new password or PIN. */
async function createCustomToken(uid) {
  const sa = serviceAccount();
  if (!sa) throw httpError(500, 'Account recovery is not configured.');
  const now = Math.floor(Date.now() / 1000);
  return signWithServiceAccount(sa, {
    iss: sa.client_email, sub: sa.client_email, uid, iat: now, exp: now + 600,
    aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit'
  });
}

async function fsFetch(url, init = {}) {
  const headers = { ...(init.headers || {}) };
  const token = await getServiceAccountToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(url, { ...init, headers });
}

const fsJson = (url, method, body) => fsFetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

const toUser = doc => {
  const get = k => getFieldValue(doc.fields, k);
  return { uid: doc.name.split('/').pop(), fields: doc.fields || {}, name: get('name') || '', email: cleanEmail(get('email')), recoveryEmail: cleanEmail(get('recoveryEmail')) };
};

/* Firebase's own account list decides who owns an email. The profile text is only a fallback,
   because a person can type any email into their own profile. */
async function findUserByEmail(email) {
  const token = await getServiceAccountToken('https://www.googleapis.com/auth/cloud-platform').catch(() => null);
  if (token) {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${FIREBASE_PROJECT}/accounts:lookup`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: [email] })
    });
    if (res.ok) {
      const account = (await res.json()).users?.[0];
      return account ? { recoveryEmail: '', name: '', fields: {}, ...(await getUser(account.localId)), uid: account.localId, email } : null;
    }
    console.error('Account lookup:', res.status);
  }
  const res = await fsJson(`${FIRESTORE_BASE}:runQuery`, 'POST', {
    structuredQuery: {
      from: [{ collectionId: 'users' }],
      where: { fieldFilter: { field: { fieldPath: 'email' }, op: 'EQUAL', value: { stringValue: email } } },
      limit: 1
    }
  });
  if (!res.ok) throw new Error('User lookup failed: ' + res.status);
  const doc = (await res.json()).find(r => r.document)?.document;
  return doc ? toUser(doc) : null;
}

async function getUser(uid) {
  const res = await fsFetch(`${FIRESTORE_BASE}/users/${encodeURIComponent(uid)}`);
  return res.ok ? toUser(await res.json()) : null;
}

/* =================================================================
   SCHEDULE (Pakistan time)
   ================================================================= */

const REMINDERS = {
  '08:00': { title: 'Morning Reminder', items: [['Blood pressure', 'bp', 6, 9], ['Pulse', 'pulse', 6, 9], ['Fasting glucose', 'fasting'], ['Pre Meal glucose, before breakfast', 'pre_meal', 5, 11]] },
  '10:00': { title: 'After Breakfast Reminder', items: [['Post Meal glucose, 1 to 2 hours after breakfast', 'post_meal', 7, 12]] },
  '13:00': { title: 'Before Lunch Reminder', items: [['Pre Meal glucose, before lunch', 'pre_meal', 11, 16]] },
  '14:00': { title: 'Afternoon Reminder', items: [['Blood pressure', 'bp', 12, 15], ['Pulse', 'pulse', 12, 15]] },
  '15:00': { title: 'After Lunch Reminder', items: [['Post Meal glucose, 1 to 2 hours after lunch', 'post_meal', 12, 17]] },
  '16:00': { title: 'Random Glucose Reminder', items: [['Random glucose, at any time of day', 'random']] },
  '19:00': { title: 'Before Dinner Reminder', items: [['Pre Meal glucose, before dinner', 'pre_meal', 16, 21]] },
  '20:00': { title: 'Evening Reminder', items: [['Blood pressure', 'bp', 18, 21], ['Pulse', 'pulse', 18, 21]] },
  '21:00': { title: 'After Dinner Reminder', items: [['Post Meal glucose, 1 to 2 hours after dinner', 'post_meal', 18, 23]] },
  '22:00': { title: 'Bedtime Reminder', items: [['Bedtime glucose', 'bedtime'], ['Fasting glucose, if you measured it today', 'fasting']] }
};
const SUMMARIES = {
  '12:00': ['WEEKLY_SUMMARY', 'FORTNIGHTLY_SUMMARY', 'MONTHLY_SUMMARY'],
  '22:00': ['DAILY_SUMMARY']
};

/* =================================================================
   HELPERS
   ================================================================= */

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
  });
}

async function getAccessToken(env) {
  if (GMAIL_TOKEN.token && Date.now() < GMAIL_TOKEN.expiresAt - 60000) return GMAIL_TOKEN.token;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: env.GMAIL_REFRESH_TOKEN, grant_type: 'refresh_token'
    })
  });
  if (!res.ok) throw new Error('Token refresh failed: ' + await res.text());
  const data = await res.json();
  GMAIL_TOKEN = { token: data.access_token, expiresAt: Date.now() + (data.expires_in || 3600) * 1000 };
  return data.access_token;
}

function base64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}
const base64UrlEncodeUtf8 = str => base64Utf8(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const mimeEncodeSubject = subject => (/^[\x20-\x7E]*$/.test(subject) ? subject : '=?UTF-8?B?' + base64Utf8(subject) + '?=');

async function sendViaGmail(env, { to, cc, subject, html }) {
  const token = await getAccessToken(env);
  const headers = [
    `To: ${to}`,
    cc ? `Cc: ${cc}` : null,
    `From: My Health Journal <${env.ADMIN_EMAIL}>`,
    `Subject: ${mimeEncodeSubject(subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64'
  ].filter(Boolean).join('\r\n');
  const raw = base64UrlEncodeUtf8(`${headers}\r\n\r\n${base64Utf8(html).replace(/.{76}/g, '$&\r\n')}`);
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw })
  });
  if (!res.ok) throw new Error('Gmail send failed: ' + await res.text());
}

async function sendViaEmailJS(env, { to, cc, subject, html }) {
  const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: env.EMAILJS_SERVICE_ID || 'service_v9ftkd3',
      template_id: env.EMAILJS_TEMPLATE_ID || 'template_2uke34t',
      user_id: env.EMAILJS_PUBLIC_KEY || 'ty3zPrAyx5SIEI836',
      template_params: { to_email: to, cc_email: cc || '', bcc_email: '', subject, message: html }
    })
  });
  if (!res.ok) throw new Error('EmailJS send failed: ' + await res.text());
}

// Gmail is the primary sender. EmailJS is used only if Gmail fails,
// so one email never goes out twice.
async function sendDual(env, payload) {
  const errors = [];
  for (const [via, send] of [['gmail', sendViaGmail], ['emailjs', sendViaEmailJS]]) {
    try { await send(env, payload); return { success: true, via, errors }; }
    catch (e) { console.error(via, e?.message || e); errors.push(e?.message || String(e)); }
  }
  return { success: false, via: null, errors };
}

/* =================================================================
   ONE WAY TO SEND: email, bell entry, email log, phone notification
   ================================================================= */

// Which filter of the activity log an email belongs to.
function logType(name) {
  if (/READING|SYNC/.test(name)) return 'reading';
  if (/PASSWORD|PSWD|PIN|BACKUP_CODE|FINGERPRINT|RECOVERED|LOGIN|LOGOUT|DEVICE|SUSPICIOUS|SECURITY|TWO_FA/.test(name)) return 'security';
  if (/EXPORT|DOWNLOADED|BACKUP|IMPORTED|DRIVE|MEDICAL|_READY/.test(name)) return 'export';
  if (/PROFILE|EMAIL_|WELCOME|^(NAME|PHONE|PHOTO|BIRTH_DATE|GENDER|ADDRESS|EMERGENCY_CONTACT|BLOOD_GROUP|HEALTH_NOTES)_/.test(name)) return 'profile';
  return 'email';
}

async function dispatchEmail(env, { user, templateName, data = {}, copy = true, test = false }) {
  const email = renderEmailTemplate(templateName, user, data);
  const cc = copy && user.recoveryEmail && user.recoveryEmail !== user.email ? user.recoveryEmail : '';
  const result = await sendDual(env, { to: user.email, cc, subject: (test ? '[Test] ' : '') + email.subject, html: email.htmlBody });
  const record = async () => {
    if (!user.uid) return;
    const now = new Date().toISOString();
    const title = (test ? 'Test: ' : '') + email.title;
    const body = result.success ? email.summary : `${email.summary} The email could not be sent.`;
    const base = `${FIRESTORE_BASE}/users/${encodeURIComponent(user.uid)}`;
    const str = v => ({ stringValue: String(v) });
    const save = async (collection, fields) => {
      const res = await fsJson(`${base}/${collection}`, 'POST', { fields });
      if (!res.ok) console.error(`Saving ${collection} failed:`, res.status, (await res.text()).slice(0, 200));
    };
    await Promise.allSettled([
      save('notifications', { title: str(title.slice(0, 160)), body: str(body.slice(0, 400)), template: str(templateName), createdAt: str(now) }),
      save('emailLogs', { template: str(templateName), success: { booleanValue: result.success }, timestamp: str(now), type: str(logType(templateName)), error: str(result.success ? '' : 'Could not be sent') }),
      handleSendPush(env, { uid: user.uid, subject: title, body, template: templateName })
    ]);
  };
  return { ...result, record };
}

// Sends, answers the app at once, and finishes the bell entry in the background.
async function sendAndRecord(env, ctx, options) {
  const { record, ...result } = await dispatchEmail(env, options);
  const work = record().catch(e => console.error('Bell entry:', e));
  if (ctx?.waitUntil) ctx.waitUntil(work); else await work;
  return result;
}

function notifyAdmin(env, ctx, user, action) {
  const to = cleanEmail(env.ADMIN_EMAIL);
  if (!to) return;
  const work = (async () => {
    const admin = await findUserByEmail(to).catch(() => null);
    const { record } = await dispatchEmail(env, {
      user: { uid: admin?.uid, name: user.name, email: to }, copy: false,
      templateName: 'DEVELOPER_NOTIFICATION', data: { action, email: user.email }
    });
    await record();
  })().catch(e => console.error('Admin email:', e));
  ctx?.waitUntil?.(work);
}

// With replaceId the file keeps its place and gets the new content.
async function uploadToDrive(env, { type, fileName, mimeType, base64, replaceId, appProperties }) {
  const token = await getAccessToken(env);
  const folderId = ADMIN_FOLDERS[type];
  if (!folderId) throw new Error('Unknown upload type: ' + type);
  let standardBase64 = String(base64 || '').replace(/-/g, '+').replace(/_/g, '/');
  const padding = (4 - (standardBase64.length % 4)) % 4;
  if (padding) standardBase64 += '='.repeat(padding);
  const boundary = '-------mhj' + Date.now();
  const metadata = JSON.stringify({ name: fileName, ...(appProperties && { appProperties }), ...(replaceId ? {} : { parents: [folderId] }) });
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: ${mimeType}\r\nContent-Transfer-Encoding: base64\r\n\r\n${standardBase64}\r\n` +
    `--${boundary}--`;
  const res = await fetch(
    `https://www.googleapis.com/upload/drive/v3/files${replaceId ? '/' + encodeURIComponent(replaceId) : ''}?uploadType=multipart&fields=id,webViewLink`,
    {
      method: replaceId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body
    }
  );
  if (!res.ok) throw new Error('Drive upload failed: ' + await res.text());
  return res.json();
}

/* =================================================================
   FIRESTORE REST READ / WRITE
   ================================================================= */

function getFieldValue(fields, key) {
  const f = fields?.[key];
  if (!f) return null;
  if (f.stringValue !== undefined) return f.stringValue;
  if (f.booleanValue !== undefined) return f.booleanValue;
  if (f.integerValue !== undefined) return Number(f.integerValue);
  if (f.doubleValue !== undefined) return Number(f.doubleValue);
  if (f.nullValue !== undefined) return null;
  if (f.arrayValue !== undefined) {
    return (f.arrayValue.values || []).map(v => {
      if (v.stringValue !== undefined) return v.stringValue;
      if (v.booleanValue !== undefined) return v.booleanValue;
      if (v.integerValue !== undefined) return Number(v.integerValue);
      return null;
    });
  }
  if (f.mapValue !== undefined) {
    const out = {};
    for (const [k, v] of Object.entries(f.mapValue.fields || {})) {
      if (v.stringValue !== undefined) out[k] = v.stringValue;
      else if (v.booleanValue !== undefined) out[k] = v.booleanValue;
      else if (v.integerValue !== undefined) out[k] = Number(v.integerValue);
      else if (v.doubleValue !== undefined) out[k] = Number(v.doubleValue);
      else if (v.nullValue !== undefined) out[k] = null;
      else out[k] = null;
    }
    return out;
  }
  return null;
}

async function forEachUser(handler) {
  let pageToken = '';
  do {
    const res = await fsFetch(`${FIRESTORE_BASE}/users?pageSize=300${pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : ''}`);
    if (!res.ok) { console.error('User list failed:', await res.text()); return; }
    const data = await res.json();
    for (const doc of data.documents || []) {
      const user = toUser(doc);
      try { await handler(user); } catch (e) { console.error('User processing failed:', user.uid, e); }
    }
    pageToken = data.nextPageToken || '';
  } while (pageToken);
}

const setUserMapKey = (uid, field, key, value) =>
  fsJson(`${FIRESTORE_BASE}/users/${uid}?updateMask.fieldPaths=${encodeURIComponent(`${field}.\`${key}\``)}&currentDocument.exists=true`, 'PATCH',
    { fields: { [field]: { mapValue: { fields: { [key]: { stringValue: value } } } } } });

async function fetchUserReadings(uid, days) {
  const res = await fsJson(`${FIRESTORE_BASE}/users/${uid}:runQuery`, 'POST', {
    structuredQuery: {
      from: [{ collectionId: 'readings' }],
      where: { fieldFilter: { field: { fieldPath: 'timestamp' }, op: 'GREATER_THAN_OR_EQUAL', value: { stringValue: new Date(Date.now() - days * 86400000).toISOString() } } }
    }
  });
  if (!res.ok) { console.error('Readings failed:', uid, res.status); return null; }
  const num = v => { const n = Number(v); return v != null && v !== '' && Number.isFinite(n) && n > 0 ? n : null; };
  return (await res.json()).filter(r => r.document).map(r => {
    const get = k => getFieldValue(r.document.fields, k);
    return {
      timestamp: get('timestamp'), sys: num(get('sys')), dia: num(get('dia')), pulse: num(get('pulse')),
      glucose: Health.toMgDl(get('glucoseValue'), get('glucoseUnit')), glucoseCategory: get('glucoseCategory')
    };
  });
}

/* =================================================================
   SUMMARIES AND REMINDERS
   ================================================================= */

const pktDate = ms => new Date(ms + PKT_OFFSET_MINUTES * 60000);
const pktDay = ms => pktDate(ms).toISOString().slice(0, 10);

function stats(values) {
  const v = values.filter(x => x != null);
  if (!v.length) return null;
  return { average: Math.round(v.reduce((a, b) => a + b, 0) / v.length), highest: Math.round(Math.max(...v)), lowest: Math.round(Math.min(...v)) };
}

export function computeSummary(readings, days, now = Date.now()) {
  const rows = readings.filter(r => {
    const t = Date.parse(r.timestamp);
    return Number.isFinite(t) && t <= now + 60000 && (days === 1 ? pktDay(t) === pktDay(now) : now - t < days * 86400000);
  });
  const out = { totalReadings: rows.length };
  if (days > 1) out.daysRecorded = `You recorded on ${new Set(rows.map(r => pktDay(Date.parse(r.timestamp)))).size} of ${days} days`;
  const bp = rows.filter(r => r.sys && r.dia);
  if (bp.length) {
    // Highest and lowest are real readings, not a mix of two different ones.
    const sorted = [...bp].sort((a, b) => a.sys - b.sys || a.dia - b.dia);
    const sys = stats(bp.map(r => r.sys)).average, dia = stats(bp.map(r => r.dia)).average;
    out.bpAvg = `${sys}/${dia}`;
    out.bpClass = Health.bpStatus(sys, dia).label;
    out.bpLow = `${sorted[0].sys}/${sorted[0].dia}`;
    out.bpHigh = `${sorted.at(-1).sys}/${sorted.at(-1).dia}`;
  }
  const pulse = stats(rows.map(r => r.pulse));
  if (pulse) Object.assign(out, { pulseAvg: pulse.average, pulseHigh: pulse.highest, pulseLow: pulse.lowest, pulseClass: Health.pulseStatus(pulse.average).label });
  for (const [cat, key] of [['fasting', 'fasting'], ['pre_meal', 'preMeal'], ['post_meal', 'postMeal'], ['bedtime', 'bedtime'], ['random', 'random']]) {
    const s = stats(rows.filter(r => r.glucoseCategory === cat).map(r => r.glucose));
    if (s) Object.assign(out, { [key + 'Avg']: `${s.average} mg/dL`, [key + 'Class']: Health.glucoseStatus(s.average, cat, 'mg/dL').label });
  }
  return out;
}

export function missingItems(slot, readings, now = Date.now()) {
  const today = readings.filter(r => { const t = Date.parse(r.timestamp); return Number.isFinite(t) && pktDay(t) === pktDay(now); });
  return REMINDERS[slot].items.filter(([, kind, from = 0, to = 24]) => !today.some(r => {
    const hour = pktDate(Date.parse(r.timestamp)).getUTCHours();
    if (hour < from || hour >= to) return false;
    if (kind === 'bp') return r.sys && r.dia;
    if (kind === 'pulse') return r.pulse;
    return r.glucose != null && r.glucoseCategory === kind;
  })).map(([label]) => label);
}

export function summaryDue(templateName, settings, now = Date.now()) {
  const day = pktDate(now);
  if (templateName === 'DAILY_SUMMARY') return settings.dailySummary === false ? 0 : 1;
  if (templateName === 'WEEKLY_SUMMARY') return settings.weeklySummary && day.getUTCDay() === 1 ? 7 : 0;
  if (templateName === 'FORTNIGHTLY_SUMMARY') return settings.fortnightlySummary && day.getUTCDay() === 1 && Math.floor(Date.parse(pktDay(now)) / 604800000) % 2 === 0 ? 14 : 0;
  if (templateName === 'MONTHLY_SUMMARY') return settings.monthlySummary && day.getUTCDate() === 1 ? 30 : 0;
  return 0;
}

async function processUser(env, user, slot, now) {
  if (!user.email) return;
  const settings = getFieldValue(user.fields, 'settings') || {};
  const sentRecently = (field, key, hours) => now - (Date.parse((getFieldValue(user.fields, field) || {})[key]) || 0) < hours * 3600000;
  const summaries = (SUMMARIES[slot] || []).map(t => [t, summaryDue(t, settings, now)]).filter(([t, days]) => days && !sentRecently('lastSummarySent', t, 20));
  const reminder = REMINDERS[slot] && settings.readingReminder === true && !sentRecently('lastReminderSent', slot, 20);
  if (!summaries.length && !reminder) return;

  const readings = await fetchUserReadings(user.uid, Math.max(2, ...summaries.map(([, d]) => d + 1)));
  if (!readings) return;
  const send = async (templateName, data, field, key) => {
    const { success, record } = await dispatchEmail(env, { user, templateName, data });
    await record();
    if (success) await setUserMapKey(user.uid, field, key, new Date().toISOString());
  };
  if (reminder) {
    const items = missingItems(slot, readings, now);
    if (items.length) await send('READING_REMINDER', { reminderTitle: REMINDERS[slot].title, reminderItems: items }, 'lastReminderSent', slot);
  }
  for (const [templateName, days] of summaries) {
    const summary = computeSummary(readings, days, now);
    if (templateName === 'DAILY_SUMMARY' && !summary.totalReadings) continue;
    await send(templateName, summary, 'lastSummarySent', templateName);
  }
}

async function handleScheduled(env, now = Date.now()) {
  // The run can start a little late, so the minutes are rounded down to ten.
  const time = pktDate(now).toISOString().slice(11, 15) + '0';
  if (!REMINDERS[time] && !SUMMARIES[time]) return;
  console.log('Scheduled run, Pakistan time', time);
  await forEachUser(user => processUser(env, user, time, now));
}

/* =================================================================
   ONE-TIME CODES, TICKETS AND BACKUP CODES
   ================================================================= */

async function sha256Hex(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function kv(env) {
  if (!env.RATE_LIMIT) throw httpError(500, 'Verification store is not configured.');
  return env.RATE_LIMIT;
}

const OTP_TEMPLATES = { register: 'OTP_VERIFICATION', 'verify-primary': 'OTP_VERIFICATION', 'verify-recovery': 'OTP_VERIFICATION', reset: 'FORGOT_PASSWORD_OTP', 'pin-reset': 'FORGOT_PIN_OTP' };

async function handleRequestOTP(env, ctx, payload, auth) {
  const { purpose } = payload;
  const templateName = Object.hasOwn(OTP_TEMPLATES, purpose) ? OTP_TEMPLATES[purpose] : null;
  if (!templateName) throw httpError(400, 'Unknown code request.');
  let email = cleanEmail(payload.email);
  if (!email) throw httpError(400, 'Enter a valid email address.');
  await enforceRateLimit(env, `otpmail:${email}`, { max: 5, windowSec: 900 });

  let account = null;
  if (purpose.startsWith('verify-')) {
    account = await getUser(requireAuth(auth).uid);
    const own = purpose === 'verify-primary' ? auth.email : account?.recoveryEmail;
    if (!own || email !== own) throw httpError(403, 'Save this email in your profile first.');
  } else {
    account = await findUserByEmail(email);
    if (purpose === 'register' && account) throw httpError(409, 'This email already has an account. Please log in.');
    if (purpose !== 'register' && !account) throw httpError(404, 'No account uses this email.');
  }

  const code = String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000);
  const challengeId = crypto.randomUUID();
  await kv(env).put(`otp:${challengeId}`, JSON.stringify({ hash: await sha256Hex(code + ':' + challengeId), attempts: 0, email, purpose, uid: account?.uid || null }), { expirationTtl: 900 });

  const reset = purpose === 'reset' || purpose === 'pin-reset';
  const result = await sendAndRecord(env, ctx, {
    user: { uid: account?.uid, name: account?.name || String(payload.name || '').slice(0, 80), email, recoveryEmail: reset ? account.recoveryEmail : '' },
    templateName, data: { otp: code, tz: payload.tz }
  });
  if (!result.success) throw httpError(502, 'The code could not be sent. Please try again in a few minutes.');
  if (reset) {
    ctx?.waitUntil?.(sendAndRecord(env, ctx, { user: { ...account, email }, templateName: purpose === 'reset' ? 'PSWD_RESET_REQUEST' : 'PIN_RESET_REQUEST', data: { tz: payload.tz }, copy: false })
      .catch(e => console.error('Reset notice:', e)));
  }
  return { success: true, challengeId, expiresAt: Date.now() + 15 * 60 * 1000 };
}

async function createTicket(env, data) {
  const ticket = crypto.randomUUID();
  await kv(env).put(`ticket:${ticket}`, JSON.stringify(data), { expirationTtl: 900 });
  return ticket;
}

async function warnAccount(env, ctx, email, alert) {
  const key = `warned:${email}`;
  if (await kv(env).get(key)) return;
  await kv(env).put(key, '1', { expirationTtl: 3600 });
  const user = await findUserByEmail(email);
  if (user) await sendAndRecord(env, ctx, { user: { ...user, email }, templateName: 'SUSPICIOUS_ACTIVITY', data: { alert } });
}

async function handleVerifyOTP(env, ctx, payload) {
  const challengeId = String(payload.challengeId || ''), code = String(payload.code || '').trim();
  if (!challengeId || !code) throw httpError(400, 'Enter the code.');
  const key = `otp:${challengeId}`;
  const rec = JSON.parse((await kv(env).get(key)) || 'null');
  if (!rec) return { success: false, error: 'This code has expired. Ask for a new one.' };
  if ((await sha256Hex(code + ':' + challengeId)) !== rec.hash) {
    rec.attempts += 1;
    if (rec.attempts >= 5) {
      await kv(env).delete(key);
      if (rec.uid) await warnAccount(env, ctx, rec.email, 'A wrong code was entered 5 times.');
      return { success: false, error: 'Too many wrong codes. Ask for a new one.' };
    }
    await kv(env).put(key, JSON.stringify(rec), { expirationTtl: 900 });
    return { success: false, error: `This code is not correct. ${5 - rec.attempts} tries left.` };
  }
  await kv(env).delete(key); // single use
  return { success: true, ticket: await createTicket(env, { email: rec.email, uid: rec.uid, purpose: rec.purpose }) };
}

async function handleRedeemTicket(env, payload) {
  const key = `ticket:${String(payload.ticket || '')}`;
  const rec = JSON.parse((await kv(env).get(key)) || 'null');
  if (!rec?.uid || !['reset', 'pin-reset'].includes(rec.purpose)) throw httpError(403, 'This request has expired. Please start again.');
  const customToken = await createCustomToken(rec.uid);
  await kv(env).delete(key);
  return { success: true, customToken };
}

const normaliseCode = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const backupCodeUrl = uid => `${FIRESTORE_BASE}/users/${encodeURIComponent(uid)}/backupCodes/current`;

async function handleGenerateCode(env, ctx, payload, auth) {
  const first = (await fsFetch(backupCodeUrl(auth.uid))).status === 404;
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  while (code.length < 12) {
    const n = crypto.getRandomValues(new Uint8Array(1))[0];
    if (n < 256 - (256 % alphabet.length)) code += alphabet[n % alphabet.length];
  }
  // Only a hash is stored. The code itself is shown to the person once.
  const res = await fsJson(backupCodeUrl(auth.uid), 'PATCH', { fields: {
    hash: { stringValue: await sha256Hex(`${auth.uid}:${code}`) }, createdAt: { stringValue: new Date().toISOString() }, used: { booleanValue: false }
  } });
  if (!res.ok) throw httpError(502, 'The backup code could not be saved. Please try again.');
  const user = await getUser(auth.uid);
  await sendAndRecord(env, ctx, { user: { ...user, email: auth.email }, templateName: first ? 'FIRST_BACKUP_CODE' : 'BACKUP_CODES_GENERATED', data: { tz: payload.tz } }).catch(e => console.error('Backup code email:', e));
  return { success: true, code: code.match(/.{4}/g).join('-') };
}

async function handleBackupRecover(env, ctx, payload) {
  const email = cleanEmail(payload.email), code = normaliseCode(payload.code);
  if (!email || !code) throw httpError(400, 'Enter your email and your backup code.');
  const triesKey = `bctries:${email}`;
  const tries = Number((await kv(env).get(triesKey)) || 0);
  if (tries >= 5) throw httpError(429, 'Too many wrong tries. Please wait one hour, or use an emailed code.');

  const wrong = async () => {
    await kv(env).put(triesKey, String(tries + 1), { expirationTtl: 3600 });
    if (tries + 1 >= 5) await warnAccount(env, ctx, email, 'A wrong backup code was entered 5 times.');
    throw httpError(403, 'The email or backup code is not correct, or the code was already used.');
  };
  const user = await findUserByEmail(email);
  if (!user) return wrong();
  const res = await fsFetch(backupCodeUrl(user.uid));
  if (!res.ok) return wrong();
  const doc = await res.json();
  const saved = k => getFieldValue(doc.fields, k);
  // Codes made before this version were stored as plain text.
  const match = saved('hash') ? saved('hash') === await sha256Hex(`${user.uid}:${code}`) : !!saved('code') && normaliseCode(saved('code')) === code;
  if (!match || saved('used')) return wrong();

  // Replaces the whole document, so an old plain code disappears. Fails if somebody used it first.
  const used = await fsJson(`${backupCodeUrl(user.uid)}?currentDocument.updateTime=${encodeURIComponent(doc.updateTime)}`, 'PATCH', { fields: {
    hash: { stringValue: await sha256Hex(`${user.uid}:${code}`) }, used: { booleanValue: true }, usedAt: { stringValue: new Date().toISOString() }
  } });
  if (!used.ok) throw httpError(409, 'The backup code could not be used. Please try again.');
  const purpose = payload.kind === 'pin' ? 'pin-reset' : 'reset';
  const ticket = await createTicket(env, { email, uid: user.uid, purpose });
  const target = { ...user, email };
  const notices = (async () => {
    await sendAndRecord(env, null, { user: target, templateName: 'BACKUP_CODES_USED', data: { action: purpose === 'reset' ? 'Password reset' : 'PIN reset', tz: payload.tz } });
    await sendAndRecord(env, null, { user: target, templateName: 'BACKUP_CODES_REMAINING', data: { remaining: 0, tz: payload.tz } });
  })().catch(e => console.error('Backup code notices:', e));
  if (ctx?.waitUntil) ctx.waitUntil(notices); else await notices;
  return { success: true, ticket };
}

/* =================================================================
   EVENTS FROM THE APP
   ================================================================= */

const ADMIN_EVENTS = { WELCOME: 'New account created', ACCOUNT_DELETED_CONFIRMATION: 'Account deleted', JOURNAL_CLEARED: 'Journal cleared' };

async function handleEvent(env, ctx, payload, auth) {
  requireAuth(auth);
  const { templateName, test } = payload;
  if (!Object.hasOwn(EMAIL_TEMPLATES, templateName)) throw httpError(400, 'Unknown email.');
  if (!test && (EMAIL_CODES.includes(templateName) || templateName === 'DEVELOPER_NOTIFICATION')) throw httpError(403, 'This email is sent by the server only.');
  if (!auth.email) throw httpError(400, 'Your account has no email address.');

  const deleted = templateName === 'ACCOUNT_DELETED_CONFIRMATION' && !test;
  const account = deleted ? null : await getUser(auth.uid);
  // Emails only ever go to the signed-in person, with a copy to their saved recovery email.
  const user = {
    uid: deleted ? null : auth.uid, // no bell entry for a deleted account: it would bring data back
    name: account?.name || String(payload.user?.name || '').slice(0, 80),
    email: auth.email,
    recoveryEmail: account?.recoveryEmail || ''
  };
  const data = test ? { ...mhjSampleData(templateName), tz: payload.data?.tz } : (payload.data && typeof payload.data === 'object' ? payload.data : {});
  // The deletion starts right after this email, so its bell entry must be finished first.
  const wait = templateName === 'ACCOUNT_DELETION_REQUEST' ? null : ctx;
  const result = await sendAndRecord(env, wait, { user, templateName, data, copy: !test, test: !!test });
  if (!test && ADMIN_EVENTS[templateName]) notifyAdmin(env, ctx, user, ADMIN_EVENTS[templateName]);
  return { success: result.success, via: result.via };
}

/* One file for each person, replaced once a day, so the Administrator's Drive stays small. */
async function saveDailyCopy(env, payload, auth) {
  const token = await getAccessToken(env);
  const q = `'${ADMIN_FOLDERS.FULL_DATA_BACKUP}' in parents and trashed = false and appProperties has { key='mhjUid' and value='${auth.uid.replace(/[\\']/g, '\\$&')}' }`;
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,modifiedTime)&pageSize=1`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error('Drive search failed: ' + (await res.text()).slice(0, 200));
  const old = (await res.json()).files?.[0];
  if (old && pktDay(Date.parse(old.modifiedTime)) === pktDay(Date.now())) return { success: true, unchanged: true };
  const user = await getUser(auth.uid);
  const name = String(user?.name || 'User').replace(/[^\p{L}\p{N}_-]/gu, '_').slice(0, 60);
  await uploadToDrive(env, { type: 'FULL_DATA_BACKUP', mimeType: 'application/json', base64: payload.base64, fileName: `MHJ_JOURNAL_${name}_${auth.uid}.json`, replaceId: old?.id, appProperties: { mhjUid: auth.uid } });
  return { success: true };
}

async function handleUpload(env, payload, auth) {
  if (!Object.hasOwn(ADMIN_FOLDERS, payload.type)) throw httpError(400, 'Unknown upload type.');
  if (String(payload.base64 || '').length > 20 * 1024 * 1024) throw httpError(413, 'This file is too large.');
  if (payload.type === 'FULL_DATA_BACKUP') return saveDailyCopy(env, payload, auth);
  // Older app versions also send reports and logs. The daily copy has the same data, so they are not kept.
  if (payload.type !== 'MEDICAL_RECORDS') return { success: true, skipped: true };
  const mimeType = ['application/pdf', 'application/json', 'text/csv', 'text/plain'].includes(payload.mimeType) ? payload.mimeType : 'application/octet-stream';
  const result = await uploadToDrive(env, { ...payload, mimeType, fileName: String(payload.fileName || 'file').replace(/[\r\n]/g, ' ').slice(0, 200) });
  return { success: true, fileId: result.id, webViewLink: result.webViewLink };
}

/* =================================================================
   PHONE NOTIFICATIONS (Firebase Cloud Messaging HTTP v1)
   Tokens are stored by the app at users/{uid}/fcmTokens/{token}.
   ================================================================= */

async function handleSendPush(env, { uid, subject, body, template }) {
  if (!uid || !subject) return { success: false, error: 'Missing uid or subject' };
  const base = `${FIRESTORE_BASE}/users/${encodeURIComponent(uid)}/fcmTokens`;
  const tokensRes = await fsFetch(`${base}?pageSize=100`);
  if (!tokensRes.ok) return { success: false, error: 'Could not read FCM tokens' };
  const tokens = ((await tokensRes.json()).documents || []).map(d => d.name.split('/').pop()).filter(Boolean);
  if (!tokens.length) return { success: true, sent: 0, message: 'No FCM tokens for user' };
  const accessToken = await getServiceAccountToken('https://www.googleapis.com/auth/firebase.messaging');
  if (!accessToken) return { success: false, error: 'Service account not configured' };

  const results = await Promise.allSettled(tokens.map(async token => {
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${FIREBASE_PROJECT}/messages:send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: {
        token,
        notification: { title: String(subject).slice(0, 160), body: String(body || '').slice(0, 400) },
        data: { template: template || '' },
        webpush: {
          fcmOptions: { link: `${APP_URL}?action=notifications` },
          notification: { icon: `${APP_URL}icon-192.png`, badge: `${APP_URL}icon-192.png`, tag: `${template || 'mhj'}-${Date.now()}` }
        }
      } })
    });
    if (res.ok) return true;
    const text = await res.text();
    // The device no longer exists (old browser or reinstall): remove its token.
    if (/NotRegistered|UNREGISTERED|InvalidRegistration/.test(text)) await fsFetch(`${base}/${encodeURIComponent(token)}`, { method: 'DELETE' });
    throw new Error(text.slice(0, 200));
  }));
  const failed = results.filter(r => r.status === 'rejected');
  failed.forEach(f => console.error('Push:', f.reason?.message));
  return { success: failed.length < tokens.length, sent: tokens.length - failed.length, total: tokens.length };
}

/* =================================================================
   ROUTES
   ================================================================= */

async function route(env, ctx, action, payload, auth) {
  switch (action) {
    case 'ping':          return { success: true, message: 'pong', time: new Date().toISOString() };
    case 'requestOTP':    return handleRequestOTP(env, ctx, payload, auth);
    case 'verifyOTP':     return handleVerifyOTP(env, ctx, payload);
    case 'redeemTicket':  return handleRedeemTicket(env, payload);
    case 'backupRecover': return handleBackupRecover(env, ctx, payload);
    case 'reportLockout': {
      const email = cleanEmail(payload.email);
      if (email) await warnAccount(env, ctx, email, 'A wrong password was entered 5 times.');
      return { success: true };
    }
    case 'event':         return handleEvent(env, ctx, payload, auth);
    case 'upload':
    case 'archiveExport': return handleUpload(env, payload, requireAuth(auth));
    case 'generateCode':  return handleGenerateCode(env, ctx, payload, requireAuth(auth));
    case 'sendPush':      return handleSendPush(env, { ...payload, uid: requireAuth(auth).uid });
    default:              throw httpError(400, 'Unknown action.');
  }
}

/* Limits for each action. Signed-in people are counted by account, others by internet address. */
const RATE_LIMITS = {
  requestOTP:    { max: 10, windowSec: 600 },
  verifyOTP:     { max: 30, windowSec: 600 },
  redeemTicket:  { max: 20, windowSec: 3600 },
  backupRecover: { max: 10, windowSec: 3600 },
  reportLockout: { max: 5,  windowSec: 3600 },
  generateCode:  { max: 10, windowSec: 3600 },
  event:         { max: 120, windowSec: 3600 },
  upload:        { max: 60, windowSec: 3600 },
  archiveExport: { max: 60, windowSec: 3600 },
  sendPush:      { max: 30, windowSec: 3600 }
};
async function enforceRateLimit(env, key, rule) {
  if (!rule || !env.RATE_LIMIT) return;
  const bucket = `rl:${key}:${Math.floor(Date.now() / (rule.windowSec * 1000))}`;
  const count = parseInt((await env.RATE_LIMIT.get(bucket)) || '0', 10);
  if (count >= rule.max) throw httpError(429, 'Too many attempts. Please wait a while and try again.');
  // Counting must never stop a real request, for example when the daily storage quota is used up.
  await env.RATE_LIMIT.put(bucket, String(count + 1), { expirationTtl: Math.max(60, rule.windowSec * 2) }).catch(e => console.error('Rate limit:', e.message));
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    SECRETS_ENV = env;
    let action = '';
    try {
      const { action: name, ...payload } = await request.json();
      action = String(name || '');
      if (!action) return json({ error: 'Missing action' }, 400);
      const auth = await verifyAuth(request);
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      await enforceRateLimit(env, `${action}:${auth?.uid || ip}`, Object.hasOwn(RATE_LIMITS, action) ? RATE_LIMITS[action] : null);
      return json(await route(env, ctx, action, payload, auth));
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status);
      console.error(`Action ${action} failed:`, err);
      return json({ error: 'Something went wrong on our side. Please try again.' }, 500);
    }
  },

  async scheduled(event, env, ctx) {
    SECRETS_ENV = env;
    ctx.waitUntil(handleScheduled(env, event.scheduledTime));
  }
};
