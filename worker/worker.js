/**
 * My Health Journal — Worker (mhj)
 *
 * POST actions:
 *   ping, requestOTP, event, upload, archiveExport,
 *   generateCode, deleteAccount, clearJournal,
 *   profile, security, register, reset, backupRecover
 *
 * Scheduled handler (cron `* /10 * * * *`):
 *   Fires every 10 minutes, 24/7.
 *   Reads current PKT (UTC+5) time, matches against the SCHEDULE
 *   table, and dispatches reminders + summaries for every user
 *   whose settings call for them.
 *
 * Every outgoing email — whether from the scheduled handler or the
 * event action — is wrapped in the shared email standard: top logo,
 * watermark, body, closing lines, footer with clickable links.
 */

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

/* =================================================================
   SECURITY: sign-in checks and service-account Firestore access
   ================================================================= */

let SECRETS_ENV = null;   // set on every request and scheduled run
let JWKS_CACHE = { keys: null, fetchedAt: 0 };
let SA_TOKEN_CACHE = { token: null, expiresAt: 0 };

// Emails the app sends before the user is signed in. Allowed only when the
// recipient is an existing registered account.
const PRE_AUTH_TEMPLATES = new Set(['PSWD_RESET_REQUEST', 'PIN_RESET_REQUEST', 'ACCOUNT_RECOVERED', 'BACKUP_CODES_USED', 'WELCOME']);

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

/* Service-account access token for Firestore. Once the FIREBASE_SA secret
   is set, Firestore reads and writes from the Worker are authenticated, so
   the database rules can be owner-only. Without the secret the old open
   access is used, so nothing breaks while setup is in progress. */
async function getServiceAccountToken(scope = 'https://www.googleapis.com/auth/datastore') {
  const raw = SECRETS_ENV?.FIREBASE_SA;
  if (!raw) return null;
  const cacheable = scope === 'https://www.googleapis.com/auth/datastore';
  if (cacheable && SA_TOKEN_CACHE.token && Date.now() < SA_TOKEN_CACHE.expiresAt - 60000) return SA_TOKEN_CACHE.token;
  const sa = typeof raw === 'string' ? JSON.parse(raw) : raw;
  const now = Math.floor(Date.now() / 1000);
  const enc = obj => btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unsigned = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({
    iss: sa.client_email,
    scope,
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  })}`;
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned)));
  const sigB64 = btoa(String.fromCharCode(...sig)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sigB64}` })
  });
  if (!res.ok) throw new Error('Service account token failed: ' + await res.text());
  const data = await res.json();
  if (cacheable) SA_TOKEN_CACHE = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

async function fsFetch(url, init = {}) {
  const headers = { ...(init.headers || {}) };
  const token = await getServiceAccountToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(url, { ...init, headers });
}

async function findUserByEmail(email) {
  const res = await fsFetch(`${FIRESTORE_BASE}:runQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'users' }],
        where: { fieldFilter: { field: { fieldPath: 'email' }, op: 'EQUAL', value: { stringValue: email } } },
        limit: 1
      }
    })
  });
  if (!res.ok) return null;
  const rows = await res.json();
  const doc = rows.find(r => r.document);
  return doc ? { uid: doc.document.name.split('/').pop() } : null;
}

/* =================================================================
   EMAIL STANDARD — matches the app's email-templates.js
   ================================================================= */

const EMAIL_LOGO_URL = 'https://raw.githubusercontent.com/myhealthjournalapp/MyHealthJournal/main/reporting-logo.png';
const EMAIL_WATERMARK_URL = 'https://raw.githubusercontent.com/myhealthjournalapp/MyHealthJournal/main/app-logo.png';
const WHITEMOON_URL = 'https://share.google/bWfGrw0Q622ZebL1s';
const ASAD_URL = 'https://share.google/jHB4SvgAeMeM0FXPk';

function emailHeader() {
  return `
    <div class="header" style="text-align:center;padding:0 0 5px 0;">
      <img src="${EMAIL_LOGO_URL}" alt="My Health Journal Logo" style="max-width:300px;height:auto;display:block;margin:0 auto;">
    </div>
  `;
}

function emailFooter() {
  const jewellerStyle = "color:#FF8308;text-decoration:none;border-bottom:1px dotted #FF8308;padding-bottom:1px;";
  const contactStyle = "color:#A0AEC0;text-decoration:none;border-bottom:1px dotted #A0AEC0;padding-bottom:1px;";
  const year = new Date().getFullYear();
  return `
    <div class="footer" style="text-align:center;font-size:12px;color:#A0AEC0;margin-top:2px;padding-top:2px;">
      <p>Developed &amp; Maintained by</p>
      <p>
        <a href="${WHITEMOON_URL}" target="_blank" rel="noopener" style="${jewellerStyle}">WhiteMoon Jeweller</a>
        <span style="margin:0 4px;">|</span>
        <a href="${ASAD_URL}" target="_blank" rel="noopener" style="${jewellerStyle}">Asad Jewellers, Okara</a>
      </p>
      <div class="copyright-line">
        <span style="color:#A0AEC0;">Copyright</span> &copy; <span style="color:#FF8308;font-weight:bold;">${year} My Health Journal</span>. All rights reserved.
      </div>
      <div class="contact-info" style="text-align:center;margin-top:10px;padding-top:1px;line-height:20px;">
        <p style="margin:0;color:#A0AEC0;font-size:12px;line-height:20px;">
          <span style="display:inline-block;white-space:nowrap;margin-right:6px;">
            <img src="https://raw.githubusercontent.com/myhealthjournalapp/MyHealthJournal/main/whatsapp_icon.png" alt="" width="12" height="12" style="vertical-align:middle;display:inline-block;border:0;margin:0 3px 0 0;padding:0;position:relative;top:-1px;" />
            <a href="https://wa.me/923110177836" style="${contactStyle}">+92 311 0177836</a>
          </span>
          <span style="display:inline-block;color:#E2E8F0;margin:0 6px;vertical-align:middle;">|</span>
          <span style="display:inline-block;white-space:nowrap;">
            <img src="https://raw.githubusercontent.com/myhealthjournalapp/MyHealthJournal/main/email_icon.png" alt="" width="12" height="12" style="vertical-align:middle;display:inline-block;border:0;margin:0 3px 0 0;padding:0;position:relative;top:-1px;" />
            <a href="mailto:myhealthjournalapp@gmail.com" style="${contactStyle}">myhealthjournalapp@gmail.com</a>
          </span>
        </p>
      </div>
    </div>
  `;
}

const EMAIL_CLOSING = `
  <p>Thanks for downloading <span style="color:#FF8308;font-weight:bold;">My Health Journal</span> app.</p>
  <p>Sincerely,</p>
  <p>The <span style="color:#FF8308;font-weight:bold;">My Health Journal</span> App Team.</p>
`;

function wrapEmail(bodyHtml) {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: Arial, sans-serif; color: #101A31; margin: 0; padding: 0; background-color: #f7fafc; }
    .container {
      max-width: 500px; margin: 20px auto; padding: 24px; background-color: #ffffff;
      background-image: linear-gradient(rgba(255,255,255,0.95), rgba(255,255,255,0.95)), url('${EMAIL_WATERMARK_URL}');
      background-repeat: no-repeat; background-position: center; background-size: 250px auto;
      border-radius: 8px;
    }
    .journal-highlight { color: #FF8308; font-weight: bold; }
    .code { font-size: 32px; font-weight: bold; color: #FF8308; text-align: center; padding: 20px 0; letter-spacing: 4px; }
  </style>
</head>
<body>
  <div class="container">
    ${emailHeader()}
    ${bodyHtml}
    ${EMAIL_CLOSING}
    ${emailFooter()}
  </div>
</body>
</html>`;
}

/* =================================================================
   SCHEDULE
   ================================================================= */

const SCHEDULE = [
  { pkt: '08:00', actions: ['bpMorning', 'pulseMorning', 'fastingPrimary', 'preMealBreakfast'] },
  { pkt: '10:00', actions: ['postMealBreakfast'] },
  { pkt: '10:30', actions: ['random1'] },
  { pkt: '12:00', actions: ['weeklySummary', 'fortnightlySummary', 'monthlySummary'] },
  { pkt: '13:00', actions: ['preMealLunch'] },
  { pkt: '14:00', actions: ['bpAfternoon', 'pulseAfternoon'] },
  { pkt: '15:00', actions: ['postMealLunch'] },
  { pkt: '16:00', actions: ['random2'] },
  { pkt: '19:00', actions: ['preMealDinner'] },
  { pkt: '20:00', actions: ['bpEvening', 'pulseEvening'] },
  { pkt: '21:00', actions: ['postMealDinner'] },
  { pkt: '22:00', actions: ['bedtime', 'fastingFallback', 'dailySummary'] }
];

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
  const body = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    client_secret: env.GOOGLE_CLIENT_SECRET,
    refresh_token: env.GMAIL_REFRESH_TOKEN,
    grant_type: 'refresh_token'
  });
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  });
  if (!res.ok) throw new Error('Token refresh failed: ' + await res.text());
  return (await res.json()).access_token;
}

function base64UrlEncodeUtf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function mimeEncodeSubject(subject) {
  if (/^[\x00-\x7F]*$/.test(subject)) return subject;
  const bytes = new TextEncoder().encode(subject);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return '=?UTF-8?B?' + btoa(binary) + '?=';
}

async function sendViaGmail(env, { to, cc, bcc, subject, html }) {
  const token = await getAccessToken(env);
  const headers = [
    `To: ${to}`,
    cc ? `Cc: ${cc}` : null,
    bcc ? `Bcc: ${bcc}` : null,
    `From: My Health Journal <${env.ADMIN_EMAIL}>`,
    `Subject: ${mimeEncodeSubject(subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64'
  ].filter(Boolean).join('\r\n');
  const rfc822 = `${headers}\r\n\r\n${html}`;
  const raw = base64UrlEncodeUtf8(rfc822);
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw })
  });
  if (!res.ok) throw new Error('Gmail send failed: ' + await res.text());
  return res.json();
}

async function sendViaEmailJS(env, { to, cc, bcc, subject, html }) {
  const serviceId = env.EMAILJS_SERVICE_ID || 'service_v9ftkd3';
  const templateId = env.EMAILJS_TEMPLATE_ID || 'template_2uke34t';
  const publicKey = env.EMAILJS_PUBLIC_KEY || 'ty3zPrAyx5SIEI836';
  const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: serviceId,
      template_id: templateId,
      user_id: publicKey,
      template_params: {
        to_email: to,
        cc_email: cc || '',
        bcc_email: bcc || '',
        subject,
        message: html
      }
    })
  });
  if (!res.ok) throw new Error('EmailJS send failed: ' + await res.text());
  return { success: true };
}

// Gmail is the primary sender. EmailJS is used only if Gmail fails,
// so one email never goes out twice.
async function sendDual(env, payload) {
  const errors = [];
  try {
    await sendViaGmail(env, payload);
    return { success: true, gmail: true, emailjs: false, errors };
  } catch (e) {
    errors.push(e?.message || String(e));
  }
  try {
    await sendViaEmailJS(env, payload);
    return { success: true, gmail: false, emailjs: true, errors };
  } catch (e) {
    errors.push(e?.message || String(e));
  }
  return { success: false, gmail: false, emailjs: false, errors };
}

async function uploadToDrive(env, { type, fileName, mimeType, base64 }) {
  const token = await getAccessToken(env);
  const folderId = ADMIN_FOLDERS[type];
  if (!folderId) throw new Error('Unknown upload type: ' + type);
  let standardBase64 = String(base64 || '').replace(/-/g, '+').replace(/_/g, '/');
  const padding = (4 - (standardBase64.length % 4)) % 4;
  if (padding) standardBase64 += '='.repeat(padding);
  const boundary = '-------mhj' + Date.now();
  const metadata = JSON.stringify({ name: fileName, parents: [folderId] });
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: ${mimeType}\r\nContent-Transfer-Encoding: base64\r\n\r\n${standardBase64}\r\n` +
    `--${boundary}--`;
  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
    {
      method: 'POST',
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

async function listAllUsers() {
  const url = `${FIRESTORE_BASE}/users?pageSize=1000`;
  const res = await fsFetch(url);
  if (!res.ok) {
    console.error('listAllUsers failed:', await res.text());
    return [];
  }
  const data = await res.json();
  return (data.documents || []).map(doc => ({
    uid: doc.name.split('/').pop(),
    fields: doc.fields || {}
  }));
}

async function updateUserMap(uid, fieldName, key, value) {
  const getRes = await fsFetch(`${FIRESTORE_BASE}/users/${uid}`);
  if (!getRes.ok) return;
  const existing = await getRes.json();
  const existingMap = existing.fields?.[fieldName]?.mapValue?.fields || {};
  existingMap[key] = { stringValue: value };
  await fsFetch(`${FIRESTORE_BASE}/users/${uid}?updateMask.fieldPaths=${fieldName}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: { [fieldName]: { mapValue: { fields: existingMap } } }
    })
  });
}

async function fetchUserReadings(uid) {
  const url = `${FIRESTORE_BASE}/users/${uid}/readings?pageSize=1000`;
  const res = await fsFetch(url);
  if (!res.ok) return [];
  const data = await res.json();
  return (data.documents || []).map(doc => {
    const f = doc.fields || {};
    return {
      timestamp: f.timestamp?.stringValue || null,
      sys: f.sys?.integerValue ? Number(f.sys.integerValue) : null,
      dia: f.dia?.integerValue ? Number(f.dia.integerValue) : null,
      pulse: f.pulse?.integerValue ? Number(f.pulse.integerValue) : null,
      glucoseValue: f.glucoseValue?.integerValue ? Number(f.glucoseValue.integerValue) : (f.glucoseValue?.doubleValue ? Number(f.glucoseValue.doubleValue) : null),
      glucoseCategory: f.glucoseCategory?.stringValue || null
    };
  });
}

/* =================================================================
   CLASSIFICATION HELPERS
   ================================================================= */

function getBPClass(sys, dia) {
  if (sys == null || dia == null) return '--';
  if (sys > 180 || dia > 120) return 'Hypertensive Crisis';
  if (sys >= 140 || dia >= 90) return 'Stage 2 Hypertension';
  if (sys >= 130 || dia >= 81) return 'Stage 1 Hypertension';
  if (sys >= 121) return 'Elevated';
  if (sys < 90 || dia < 60) return 'Hypotension (Low)';
  return 'Normal';
}

function getPulseClass(pulse) {
  if (pulse == null) return '--';
  if (pulse > 120) return 'Severe Tachycardia';
  if (pulse >= 101) return 'Mild Tachycardia';
  if (pulse >= 60) return 'Normal';
  if (pulse >= 40) return 'Low (Bradycardia)';
  return 'Severe Bradycardia';
}

function getGlucoseClass(value, category) {
  if (value == null || !category) return '--';
  if (value < 70) return 'Hypoglycemia (Low)';
  if (category === 'pre_meal') {
    if (value < 80) return 'Below Target';
    if (value <= 130) return 'Target Range';
    if (value < 181) return 'Above Target';
    return 'Hyperglycemia (High)';
  }
  if (category === 'bedtime') {
    return value < 140 ? 'Target Range' : 'Hyperglycemia (High)';
  }
  const normalEnd = category === 'fasting' ? 100 : 140;
  const elevatedEnd = category === 'fasting' ? 126 : 200;
  if (value < normalEnd) return 'Normoglycemia (Normal)';
  if (value < elevatedEnd) return 'Prediabetes';
  return 'Diabetes Range';
}

function metricSummary(values) {
  const v = values.filter(x => Number.isFinite(x) && x > 0);
  return {
    count: v.length,
    average: v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null,
    highest: v.length ? Math.max(...v) : null,
    lowest: v.length ? Math.min(...v) : null
  };
}

function grade(pct) {
  if (pct >= 90) return 'Excellent';
  if (pct >= 80) return 'Good';
  if (pct >= 70) return 'Average';
  if (pct >= 60) return 'Below Average';
  if (pct >= 40) return 'Poor';
  return 'Awful';
}

function computeSummaries(readings, days) {
  const rows = readings.filter(r => r.timestamp && (Date.now() - new Date(r.timestamp).getTime()) < days * 86400000);
  const bpRows = rows.filter(r => r.sys && r.dia);
  const sys = metricSummary(bpRows.map(r => r.sys));
  const dia = metricSummary(bpRows.map(r => r.dia));
  const pulse = metricSummary(rows.map(r => r.pulse));

  const perCat = {};
  for (const cat of ['fasting', 'pre_meal', 'post_meal', 'bedtime', 'random']) {
    const catRows = rows.filter(r => r.glucoseCategory === cat && r.glucoseValue != null);
    const s = metricSummary(catRows.map(r => r.glucoseValue));
    perCat[cat] = {
      avg: s.average != null ? `${s.average} mg/dL` : '--',
      cls: s.average != null ? getGlucoseClass(s.average, cat) : '--'
    };
  }

  const bpSc = bpRows.length ? Math.min(100, Math.round((bpRows.length / (days * 3)) * 100)) : 0;
  const pulseSc = pulse.count ? Math.min(100, Math.round((pulse.count / (days * 3)) * 100)) : 0;
  const scores = [bpSc, pulseSc];
  const overallScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  const scoreLabel = `${overallScore}% (${grade(overallScore)})`;

  return {
    bpAvg: sys.average != null ? `${sys.average}/${dia.average}` : '--/--',
    bpHigh: sys.highest != null ? `${sys.highest}/${dia.highest}` : '--/--',
    bpLow: sys.lowest != null ? `${sys.lowest}/${dia.lowest}` : '--/--',
    bpClass: sys.average != null ? getBPClass(sys.average, dia.average) : '--',
    pulseAvg: pulse.average ?? '--',
    pulseHigh: pulse.highest ?? '--',
    pulseLow: pulse.lowest ?? '--',
    pulseClass: pulse.average != null ? getPulseClass(pulse.average) : '--',
    fastingAvg: perCat.fasting.avg,
    fastingClass: perCat.fasting.cls,
    preMealAvg: perCat.pre_meal.avg,
    preMealClass: perCat.pre_meal.cls,
    postMealAvg: perCat.post_meal.avg,
    postMealClass: perCat.post_meal.cls,
    bedtimeAvg: perCat.bedtime.avg,
    bedtimeClass: perCat.bedtime.cls,
    randomAvg: perCat.random.avg,
    randomClass: perCat.random.cls,
    totalReadings: rows.length,
    overallScore: scoreLabel
  };
}

/* =================================================================
   REMINDER HELPERS
   ================================================================= */

function hasReadingInWindow(readings, metric, startHourPkt, endHourPkt) {
  const now = new Date();
  const pkt = new Date(now.getTime() + PKT_OFFSET_MINUTES * 60000);
  const todayPkt = pkt.toISOString().slice(0, 10);
  return readings.some(r => {
    if (!r.timestamp) return false;
    const rPkt = new Date(new Date(r.timestamp).getTime() + PKT_OFFSET_MINUTES * 60000);
    if (rPkt.toISOString().slice(0, 10) !== todayPkt) return false;
    const rHour = rPkt.getUTCHours();
    if (rHour < startHourPkt || rHour >= endHourPkt) return false;
    if (metric === 'bp') return r.sys && r.dia;
    if (metric === 'pulse') return r.pulse != null;
    if (metric === 'glucose') return r.glucoseValue != null;
    return false;
  });
}

function hasGlucoseCategoryToday(readings, category) {
  const now = new Date();
  const pkt = new Date(now.getTime() + PKT_OFFSET_MINUTES * 60000);
  const todayPkt = pkt.toISOString().slice(0, 10);
  return readings.some(r => {
    if (!r.timestamp || !r.glucoseCategory || r.glucoseValue == null) return false;
    const rPkt = new Date(new Date(r.timestamp).getTime() + PKT_OFFSET_MINUTES * 60000);
    return rPkt.toISOString().slice(0, 10) === todayPkt && r.glucoseCategory === category;
  });
}

/* =================================================================
   EMAIL BUILDERS (wrapped in the standard)
   ================================================================= */

function buildReminderHtml(userName, kindLabel, detailText) {
  return wrapEmail(`
    <p>Hello ${userName},</p>
    <p><strong>${kindLabel}</strong></p>
    <p>${detailText}</p>
    <p>Regular tracking helps you and your doctor see clear trends over time.</p>
  `);
}

function buildSummaryHtml(userName, periodLabel, s) {
  return wrapEmail(`
    <p>Hello ${userName},</p>
    <p>Here is your <strong>${periodLabel}</strong> health summary.</p>
    <p><strong>Blood Pressure:</strong> Average ${s.bpAvg} · Highest ${s.bpHigh} · Lowest ${s.bpLow} · ${s.bpClass}</p>
    <p><strong>Pulse:</strong> Average ${s.pulseAvg} · Highest ${s.pulseHigh} · Lowest ${s.pulseLow} · ${s.pulseClass}</p>
    <p><strong>Blood Glucose (by category):</strong></p>
    <ul>
      <li>Fasting: ${s.fastingAvg} — ${s.fastingClass}</li>
      <li>Pre Meal: ${s.preMealAvg} — ${s.preMealClass}</li>
      <li>Post Meal: ${s.postMealAvg} — ${s.postMealClass}</li>
      <li>Bedtime: ${s.bedtimeAvg} — ${s.bedtimeClass}</li>
      <li>Random: ${s.randomAvg} — ${s.randomClass}</li>
    </ul>
    <p><strong>Total readings logged:</strong> ${s.totalReadings}</p>
    <p><strong>Measurement Score:</strong> ${s.overallScore}</p>
  `);
}

/* =================================================================
   SCHEDULED HANDLER
   ================================================================= */

async function processUser(user, env, dueActions) {
  const uid = user.uid;
  const fields = user.fields;
  const settings = getFieldValue(fields, 'settings') || {};
  const email = getFieldValue(fields, 'email');
  const recoveryEmail = getFieldValue(fields, 'recoveryEmail') || '';
  const name = getFieldValue(fields, 'name') || 'there';

  if (!email) return;

  const lastReminder = getFieldValue(fields, 'lastReminderSent') || {};
  const lastSummary = getFieldValue(fields, 'lastSummarySent') || {};
  const nowIso = new Date().toISOString();

  const fire = async (kind, subject, html) => {
    const result = await sendDual(env, {
      to: email,
      cc: recoveryEmail,
      bcc: `${env.ADMIN_BCC_1},${env.ADMIN_BCC_2}`,
      subject,
      html
    });
    if (result.success) await updateUserMap(uid, 'lastReminderSent', kind, nowIso);
    return result.success;
  };

  const fireSummary = async (kind, subject, html) => {
    const result = await sendDual(env, {
      to: email,
      cc: recoveryEmail,
      bcc: `${env.ADMIN_BCC_1},${env.ADMIN_BCC_2}`,
      subject,
      html
    });
    if (result.success) await updateUserMap(uid, 'lastSummarySent', kind, nowIso);
    return result.success;
  };

  const needsReadings = true;
  const readings = needsReadings ? await fetchUserReadings(uid) : [];

  for (const action of dueActions) {
    const last = (k) => lastReminder[k] ? Date.parse(lastReminder[k]) : 0;
    if (Date.now() - last(action) < 6 * 3600 * 1000) continue;

    switch (action) {
      case 'bpMorning':
        if (!hasReadingInWindow(readings, 'bp', 6, 9)) {
          await fire(action, 'My Health Journal — Morning Blood Pressure Reminder',
            buildReminderHtml(name, 'Morning Blood Pressure Reminder',
              'You have not logged your morning blood pressure reading yet.'));
        }
        break;
      case 'pulseMorning':
        if (!hasReadingInWindow(readings, 'pulse', 6, 9)) {
          await fire(action, 'My Health Journal — Morning Pulse Reminder',
            buildReminderHtml(name, 'Morning Pulse Reminder',
              'You have not logged your morning pulse reading yet.'));
        }
        break;
      case 'fastingPrimary':
        if (!hasGlucoseCategoryToday(readings, 'fasting')) {
          await fire(action, 'My Health Journal — Fasting Glucose Reminder',
            buildReminderHtml(name, 'Fasting Glucose Reminder',
              'You have not logged your Fasting glucose reading today.'));
        }
        break;
      case 'preMealBreakfast':
        if (!hasGlucoseCategoryToday(readings, 'pre_meal')) {
          await fire(action, 'My Health Journal — Pre-Meal Breakfast Reminder',
            buildReminderHtml(name, 'Pre-Meal Breakfast Reminder',
              'If you are about to have breakfast, log your Pre-Meal glucose reading first.'));
        }
        break;
      case 'postMealBreakfast':
        if (!hasGlucoseCategoryToday(readings, 'post_meal')) {
          await fire(action, 'My Health Journal — Post-Meal Breakfast Reminder',
            buildReminderHtml(name, 'Post-Meal Breakfast Reminder',
              'If you had breakfast 1–2 hours ago, log your Post-Meal glucose reading now.'));
        }
        break;
      case 'random1':
        if (!hasGlucoseCategoryToday(readings, 'random')) {
          await fire(action, 'My Health Journal — Random Glucose Reminder',
            buildReminderHtml(name, 'Random Glucose Reminder',
              'This is a good window to log a Random glucose reading.'));
        }
        break;
      case 'preMealLunch':
        if (!hasGlucoseCategoryToday(readings, 'pre_meal')) {
          await fire(action, 'My Health Journal — Pre-Meal Lunch Reminder',
            buildReminderHtml(name, 'Pre-Meal Lunch Reminder',
              'If you are about to have lunch, log your Pre-Meal glucose reading first.'));
        }
        break;
      case 'bpAfternoon':
        if (!hasReadingInWindow(readings, 'bp', 12, 15)) {
          await fire(action, 'My Health Journal — Afternoon Blood Pressure Reminder',
            buildReminderHtml(name, 'Afternoon Blood Pressure Reminder',
              'You have not logged your afternoon blood pressure reading yet.'));
        }
        break;
      case 'pulseAfternoon':
        if (!hasReadingInWindow(readings, 'pulse', 12, 15)) {
          await fire(action, 'My Health Journal — Afternoon Pulse Reminder',
            buildReminderHtml(name, 'Afternoon Pulse Reminder',
              'You have not logged your afternoon pulse reading yet.'));
        }
        break;
      case 'postMealLunch':
        if (!hasGlucoseCategoryToday(readings, 'post_meal')) {
          await fire(action, 'My Health Journal — Post-Meal Lunch Reminder',
            buildReminderHtml(name, 'Post-Meal Lunch Reminder',
              'If you had lunch 1–2 hours ago, log your Post-Meal glucose reading now.'));
        }
        break;
      case 'random2':
        if (lastReminder.random1 && !hasGlucoseCategoryToday(readings, 'random')) {
          await fire(action, 'My Health Journal — Random Glucose Reminder',
            buildReminderHtml(name, 'Second Random Glucose Reminder',
              'You have not logged a Random glucose reading today.'));
        }
        break;
      case 'preMealDinner':
        if (!hasGlucoseCategoryToday(readings, 'pre_meal')) {
          await fire(action, 'My Health Journal — Pre-Meal Dinner Reminder',
            buildReminderHtml(name, 'Pre-Meal Dinner Reminder',
              'If you are about to have dinner, log your Pre-Meal glucose reading first.'));
        }
        break;
      case 'bpEvening':
        if (!hasReadingInWindow(readings, 'bp', 18, 21)) {
          await fire(action, 'My Health Journal — Evening Blood Pressure Reminder',
            buildReminderHtml(name, 'Evening Blood Pressure Reminder',
              'You have not logged your evening blood pressure reading yet.'));
        }
        break;
      case 'pulseEvening':
        if (!hasReadingInWindow(readings, 'pulse', 18, 21)) {
          await fire(action, 'My Health Journal — Evening Pulse Reminder',
            buildReminderHtml(name, 'Evening Pulse Reminder',
              'You have not logged your evening pulse reading yet.'));
        }
        break;
      case 'postMealDinner':
        if (!hasGlucoseCategoryToday(readings, 'post_meal')) {
          await fire(action, 'My Health Journal — Post-Meal Dinner Reminder',
            buildReminderHtml(name, 'Post-Meal Dinner Reminder',
              'If you had dinner 1–2 hours ago, log your Post-Meal glucose reading now.'));
        }
        break;
      case 'bedtime':
        if (!hasGlucoseCategoryToday(readings, 'bedtime')) {
          await fire(action, 'My Health Journal — Bedtime Glucose Reminder',
            buildReminderHtml(name, 'Bedtime Glucose Reminder',
              'Before going to sleep, log your Bedtime glucose reading if you have one.'));
        }
        break;
      case 'fastingFallback':
        if (lastReminder.fastingPrimary && !hasGlucoseCategoryToday(readings, 'fasting')) {
          await fire(action, 'My Health Journal — Fasting Glucose (Evening Check)',
            buildReminderHtml(name, 'Fasting Glucose — Evening Check',
              'You did not log your Fasting glucose this morning. If you kept a fast today, please log it now.'));
        }
        break;
      case 'dailySummary': {
        const lastDaily = lastSummary.daily ? Date.parse(lastSummary.daily) : 0;
        if (Date.now() - lastDaily < 20 * 3600 * 1000) continue;
        const s = computeSummaries(readings, 1);
        await fireSummary('daily', 'My Health Journal — Daily Summary', buildSummaryHtml(name, 'Daily', s));
        break;
      }
      case 'weeklySummary': {
        const isMonday = new Date(Date.now() + PKT_OFFSET_MINUTES * 60000).getUTCDay() === 1;
        if (!isMonday) continue;
        const lastWeekly = lastSummary.weekly ? Date.parse(lastSummary.weekly) : 0;
        if (Date.now() - lastWeekly < 6 * 24 * 3600 * 1000) continue;
        if (!settings.weeklySummary) continue;
        const s = computeSummaries(readings, 7);
        await fireSummary('weekly', 'My Health Journal — Weekly Summary', buildSummaryHtml(name, 'Weekly', s));
        break;
      }
      case 'fortnightlySummary': {
        const isMonday = new Date(Date.now() + PKT_OFFSET_MINUTES * 60000).getUTCDay() === 1;
        if (!isMonday) continue;
        const weekNumber = Math.floor(Date.now() / (7 * 86400000));
        if (weekNumber % 2 !== 0) continue;
        const lastFort = lastSummary.fortnightly ? Date.parse(lastSummary.fortnightly) : 0;
        if (Date.now() - lastFort < 13 * 24 * 3600 * 1000) continue;
        if (!settings.fortnightlySummary) continue;
        const s = computeSummaries(readings, 14);
        await fireSummary('fortnightly', 'My Health Journal — Fortnightly Summary', buildSummaryHtml(name, 'Fortnightly', s));
        break;
      }
      case 'monthlySummary': {
        const todayPkt = new Date(Date.now() + PKT_OFFSET_MINUTES * 60000).getUTCDate();
        if (todayPkt !== 1) continue;
        const lastMonthly = lastSummary.monthly ? Date.parse(lastSummary.monthly) : 0;
        if (Date.now() - lastMonthly < 27 * 24 * 3600 * 1000) continue;
        if (!settings.monthlySummary) continue;
        const s = computeSummaries(readings, 30);
        await fireSummary('monthly', 'My Health Journal — Monthly Summary', buildSummaryHtml(name, 'Monthly', s));
        break;
      }
    }
  }
}

async function handleScheduled(env) {
  const now = new Date();
  const pkt = new Date(now.getTime() + PKT_OFFSET_MINUTES * 60000);
  const pktHH = String(pkt.getUTCHours()).padStart(2, '0');
  const pktMM = String(pkt.getUTCMinutes()).padStart(2, '0');
  const pktKey = `${pktHH}:${pktMM}`;

  const match = SCHEDULE.find(s => s.pkt === pktKey);
  if (!match) {
    console.log('Scheduled run at PKT', pktKey, '— no action due');
    return;
  }

  console.log('Scheduled run at PKT', pktKey, '— actions:', match.actions.join(', '));

  const users = await listAllUsers();
  console.log('Users to check:', users.length);

  for (const user of users) {
    try {
      await processUser(user, env, match.actions);
    } catch (e) {
      console.error('User processing failed:', user.uid, e);
    }
  }

  console.log('Scheduled run complete.');
}

/* =================================================================
   POST HANDLERS
   ================================================================= */

async function handlePing() {
  return { success: true, message: 'pong', time: new Date().toISOString() };
}

async function handleRequestOTP(env, payload) {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const challengeId = crypto.randomUUID();
  const expiresAt = Date.now() + 15 * 60 * 1000;
  const html = payload.html || wrapEmail(`
    <p>Hello ${payload.name || 'there'},</p>
    <p>Your one-time code is:</p>
    <div class="code">${code}</div>
    <p>This code expires in 15 minutes. Do not share it with anyone.</p>
  `);
  const subject = payload.subject || 'My Health Journal — Your Verification Code';
  const result = await sendDual(env, {
    to: payload.email,
    cc: payload.recoveryEmail || '',
    bcc: `${env.ADMIN_BCC_1},${env.ADMIN_BCC_2}`,
    subject,
    html
  });
  // Only a hash is stored (in KV, 15 minutes). The code itself is never returned to the browser.
  if (!env.RATE_LIMIT) throw httpError(500, 'Verification store is not configured.');
  await env.RATE_LIMIT.put(`otp:${challengeId}`, JSON.stringify({ hash: await sha256Hex(code + ':' + challengeId), attempts: 0 }), { expirationTtl: 900 });
  return { success: result.success, challengeId, expiresAt, gmail: result.gmail, emailjs: result.emailjs };
}

async function sha256Hex(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function handleVerifyOTP(env, payload) {
  const challengeId = String(payload.challengeId || '');
  const code = String(payload.code || '').trim();
  if (!challengeId || !code) throw httpError(400, 'Missing code.');
  if (!env.RATE_LIMIT) throw httpError(500, 'Verification store is not configured.');
  const key = `otp:${challengeId}`;
  const rec = JSON.parse((await env.RATE_LIMIT.get(key)) || 'null');
  if (!rec) return { success: false, error: 'This code has expired. Request a new one.' };
  if (rec.attempts >= 5) {
    await env.RATE_LIMIT.delete(key);
    return { success: false, error: 'Too many wrong codes. Request a new one.' };
  }
  if ((await sha256Hex(code + ':' + challengeId)) !== rec.hash) {
    rec.attempts += 1;
    await env.RATE_LIMIT.put(key, JSON.stringify(rec), { expirationTtl: 900 });
    return { success: false, error: 'Incorrect code.' };
  }
  await env.RATE_LIMIT.delete(key); // single use
  return { success: true };
}

async function handleEvent(env, payload, auth) {
  const { to, cc, subject, html, userEmail, userName, templateName } = payload;
  let finalTo;
  let finalCc = '';
  if (auth) {
    // Signed-in users may only receive mail at their own account address.
    finalTo = String(to || userEmail || auth.email).toLowerCase();
    if (finalTo !== auth.email) throw httpError(403, 'Emails can only be sent to your own account.');
    finalCc = cc || '';
  } else {
    // Before sign-in, only the listed templates, and only to a registered account.
    if (!PRE_AUTH_TEMPLATES.has(templateName)) throw httpError(401, 'Please sign in to send this email.');
    finalTo = String(to || '').toLowerCase();
    if (!finalTo) throw httpError(400, 'Missing recipient.');
    if (!(await findUserByEmail(finalTo))) throw httpError(403, 'No account matches this email.');
  }
  const finalSubject = subject || `My Health Journal — ${templateName || 'Notification'}`;
  const finalHtml = html || wrapEmail(`<p>${templateName || 'Event'} triggered for ${userName || finalTo}.</p>`);
  const result = await sendDual(env, {
    to: finalTo,
    cc: finalCc,
    bcc: `${env.ADMIN_BCC_1},${env.ADMIN_BCC_2}`,
    subject: finalSubject,
    html: finalHtml
  });
  // Also send a phone notification (shows in the notification bar and on the lock screen).
  try {
    const uid = auth?.uid || (await findUserByEmail(finalTo))?.uid;
    if (uid) {
      await handleSendPush(env, {
        uid,
        subject: result.success ? finalSubject : 'Email could not be sent',
        body: result.success ? `Sent to ${finalTo}` : (templateName || 'Please open the app to check.'),
        template: templateName || ''
      });
    }
  } catch (e) {
    console.error('Push after email failed:', e);
  }
  return { success: result.success, gmail: result.gmail, emailjs: result.emailjs, errors: result.errors };
}

async function handleUpload(env, payload) {
  const result = await uploadToDrive(env, payload);
  return { success: true, fileId: result.id, webViewLink: result.webViewLink };
}

async function handleGenerateCode(env, payload) {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const code = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  // The code is NOT copied to any admin Drive folder. The app keeps it in the
  // user's own Firestore data, which only that user can read.
  return { success: true, code, archived: false, archiveError: null };
}


/* =================================================================
   FCM PUSH
   =================================================================
   The user's FCM tokens live in users/{uid}/fcmTokens/*.
   Sends through the Firebase Cloud Messaging HTTP v1 API, authorised
   with the service account (firebase.messaging scope). Tokens are
   stored by the app at users/{uid}/fcmTokens/{token}.
   ================================================================= */

async function handleSendPush(env, payload) {
  const { uid, subject, body, template } = payload;
  if (!uid || !subject) return { success: false, error: 'Missing uid or subject' };

  // Read all FCM tokens for this user
  const tokensUrl = `${FIRESTORE_BASE}/users/${uid}/fcmTokens?pageSize=100`;
  const tokensRes = await fsFetch(tokensUrl);
  if (!tokensRes.ok) return { success: false, error: 'Could not read FCM tokens' };
  const tokensData = await tokensRes.json();
  const tokens = (tokensData.documents || []).map(d => d.name.split('/').pop()).filter(Boolean);
  if (!tokens.length) return { success: true, sent: 0, message: 'No FCM tokens for user' };

  let accessToken;
  try {
    accessToken = await getServiceAccountToken('https://www.googleapis.com/auth/firebase.messaging');
    if (!accessToken) throw new Error('Service account not configured');
  } catch (e) {
    return { success: false, error: 'Access token failed: ' + e.message };
  }

  const projectId = FIREBASE_PROJECT;
  let sent = 0;
  const errors = [];

  for (const token of tokens) {
    try {
      const res = await fetch(`https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: {
            token,
            notification: { title: subject, body: body || '' },
            data: { template: template || '', notificationId: '' },
            webpush: {
              fcmOptions: { link: '/' },
              notification: {
                icon: 'https://myhealthjournalapp.pages.dev/app-logo.png',
                badge: 'https://myhealthjournalapp.pages.dev/app-logo.png',
                tag: template || 'mhj'
              }
            }
          }
        })
      });
      if (res.ok) sent++;
      else {
        const txt = await res.text();
        // The device no longer exists (old browser or reinstall): remove its token.
        if (/NotRegistered|UNREGISTERED|InvalidRegistration/.test(txt)) {
          const del = await fsFetch(`${FIRESTORE_BASE}/users/${uid}/fcmTokens/${token}`, { method: 'DELETE' }).catch(e => ({ status: 'error ' + e.message }));
          errors.push({ token: token.slice(0, 12), cleanup: del.status });
        }
        errors.push({ token: token.slice(0, 12), error: txt.slice(0, 120) });
      }
    } catch (e) {
      errors.push({ token: token.slice(0, 12), error: e.message });
    }
  }

  return { success: sent > 0, sent, total: tokens.length, errors };
}


async function route(env, action, payload, auth) {
  const ownsUid = uid => { requireAuth(auth); if (uid !== auth.uid) throw httpError(403, 'Not allowed for this account.'); };
  switch (action) {
    case 'ping':            return handlePing();
    case 'requestOTP':      return handleRequestOTP(env, payload);
    case 'verifyOTP':       return handleVerifyOTP(env, payload);
    case 'event':           return handleEvent(env, payload, auth);
    case 'upload':          requireAuth(auth); return handleUpload(env, payload);
    case 'archiveExport':   requireAuth(auth); return handleUpload(env, payload);
    case 'generateCode':    ownsUid(payload.uid); return handleGenerateCode(env, payload);
    case 'deleteAccount':   return { success: true };
    case 'clearJournal':    return { success: true };
    case 'profile':         return { success: true, user: payload.user };
    case 'security':        return { success: true };
    case 'register':        return { success: true };
    case 'reset':           return { success: true };
    case 'backupRecover':   return { success: true, ticket: crypto.randomUUID() };
    case 'sendPush':        ownsUid(payload.uid); return handleSendPush(env, payload);
    default:
      throw new Error(`Unknown action: ${action}`);
  }
}

/* Per-IP limits for the open (sign-in not required) actions. Counts live in the RATE_LIMIT KV binding. */
const RATE_LIMITS = {
  requestOTP:    { max: 5,  windowSec: 600 },
  verifyOTP:     { max: 30, windowSec: 600 },
  event:         { max: 30, windowSec: 3600 },
  register:      { max: 10, windowSec: 3600 },
  reset:         { max: 10, windowSec: 3600 },
  backupRecover: { max: 10, windowSec: 3600 },
};
async function enforceRateLimit(env, key, rule) {
  if (!rule || !env.RATE_LIMIT) return;
  const bucket = `rl:${key}:${Math.floor(Date.now() / (rule.windowSec * 1000))}`;
  const count = parseInt((await env.RATE_LIMIT.get(bucket)) || '0', 10);
  if (count >= rule.max) throw httpError(429, 'Too many attempts. Please wait a while and try again.');
  await env.RATE_LIMIT.put(bucket, String(count + 1), { expirationTtl: rule.windowSec * 2 });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== 'POST') {
      return json({ error: 'Method not allowed' }, 405);
    }
    SECRETS_ENV = env;
    try {
      const body = await request.json();
      const { action, ...payload } = body;
      if (!action) return json({ error: 'Missing action' }, 400);
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      await enforceRateLimit(env, `${action}:${ip}`, RATE_LIMITS[action]);
      const auth = await verifyAuth(request);
      const result = await route(env, action, payload, auth);
      return json(result);
    } catch (err) {
      return json({ error: err.message || 'Internal error' }, err.status || 500);
    }
  },

  async scheduled(event, env, ctx) {
    SECRETS_ENV = env;
    ctx.waitUntil(handleScheduled(env));
  }
};

