/* Tests for worker.js with a pretend Gmail, Firestore and Firebase. Nothing real is contacted.
   Run: node worker/test.mjs */
import assert from 'node:assert/strict';
import worker, { computeSummary, missingItems, summaryDue } from './worker.js';

const { subtle } = crypto;
const pair = await subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' };
const pem = `-----BEGIN PRIVATE KEY-----\n${Buffer.from(await subtle.exportKey('pkcs8', pair.privateKey)).toString('base64')}\n-----END PRIVATE KEY-----`;
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
async function idToken(uid, email, over = {}) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ sub: uid, email, aud: 'my-health-journal-application', iss: 'https://securetoken.google.com/my-health-journal-application', iat: now, exp: now + 3600, ...over })}`;
  return `${body}.${Buffer.from(await subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, Buffer.from(body))).toString('base64url')}`;
}

let lookupDown = false, docs, mails, pushes, gmailDown, emailJsDown, kvData;
const enc = v => typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : v && typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } } : { stringValue: v };
const fields = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));
const put = (path, o) => docs.set(path, { fields: fields(o), updateTime: 't1' });
const list = c => [...docs].filter(([p]) => p.startsWith(c + '/') && !p.slice(c.length + 1).includes('/')).map(([p, d]) => ({ name: 'x/documents/' + p, ...d }));
function reset() {
  docs = new Map(); mails = []; pushes = []; gmailDown = emailJsDown = false; kvData = new Map();
  put('users/u1', { name: 'Sara <b>', email: 'sara@example.com', recoveryEmail: 'rec@example.com', settings: { readingReminder: true, weeklySummary: true } });
}
let drive = new Map(), driveNow = () => new Date().toISOString();
const reply = (o, status = 200) => new Response(JSON.stringify(o), { status });
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.includes('/jwk/')) return reply({ keys: [jwk] });
  if (url.includes('oauth2.googleapis.com')) return reply({ access_token: 'tok', expires_in: 3600 });
  if (url.includes('googleapis.com/drive/v3/files?q=')) { const uid = /value='([^']+)'/.exec(decodeURIComponent(url))[1]; return reply({ files: [...drive.values()].filter(f => f.uid === uid) }); }
  if (url.includes('googleapis.com/upload/drive')) {
    const meta = JSON.parse(/charset=UTF-8\r\n\r\n(.*)\r\n/.exec(init.body)[1]), id = /files\/([^?]+)/.exec(url)?.[1] || 'f' + drive.size;
    drive.set(id, { id, name: meta.name, uid: meta.appProperties?.mhjUid, method: init.method, modifiedTime: driveNow() }); return reply({ id });
  }
  if (url.includes('gmail.googleapis.com')) {
    if (gmailDown) return reply({ e: 1 }, 500);
    const raw = Buffer.from(JSON.parse(init.body).raw, 'base64url').toString();
    const [head, body] = raw.split('\r\n\r\n');
    mails.push({ head, html: Buffer.from(body, 'base64').toString(), to: /^To: (.*)$/m.exec(head)?.[1].trim(), cc: /^Cc: (.*)$/m.exec(head)?.[1].trim() || '', via: 'gmail' });
    return reply({ id: '1' });
  }
  if (url.includes('api.emailjs.com')) {
    if (emailJsDown) return reply({}, 500);
    const p = JSON.parse(init.body).template_params; mails.push({ head: '', html: p.message, to: p.to_email, cc: p.cc_email, bcc: p.bcc_email, via: 'emailjs' }); return new Response('OK');
  }
  if (url.includes('identitytoolkit')) {
    if (lookupDown) return reply({}, 403);
    const email = JSON.parse(init.body).email[0], hit = list('users').find(d => d.fields.email?.stringValue === email && !d.name.endsWith('/evil'));
    return reply(hit ? { users: [{ localId: hit.name.split('/').pop() }] } : {});
  }
  if (url.includes('fcm.googleapis.com')) { pushes.push(JSON.parse(init.body).message); return reply({}); }
  if (url.includes('firestore.googleapis.com')) {
    const u = new URL(url), path = decodeURIComponent(u.pathname.split('/documents')[1].replace(/^\//, ''));
    if (path.endsWith(':runQuery')) {
      const q = JSON.parse(init.body).structuredQuery, coll = [path.replace(':runQuery', ''), q.from[0].collectionId].filter(Boolean).join('/');
      const f = q.where.fieldFilter, rows = list(coll).filter(d => { const v = d.fields[f.field.fieldPath]?.stringValue; return f.op === 'EQUAL' ? v === f.value.stringValue : v >= f.value.stringValue; });
      return reply(rows.length ? rows.map(document => ({ document })) : [{}]);
    }
    if (init.method === 'POST') { docs.set(`${path}/${crypto.randomUUID()}`, { ...JSON.parse(init.body), updateTime: 't1' }); return reply({}); }
    if (init.method === 'PATCH') {
      const cur = docs.get(path), want = u.searchParams.get('currentDocument.updateTime');
      if (want && cur?.updateTime !== want) return reply({}, 400);
      const f = JSON.parse(init.body).fields, mask = u.searchParams.get('updateMask.fieldPaths');
      docs.set(path, { fields: mask ? { ...cur.fields, ...f } : f, updateTime: 't' + Math.random() }); return reply({});
    }
    if (path.split('/').length % 2) return reply({ documents: list(path) });
    return docs.has(path) ? reply({ name: 'x/documents/' + path, ...docs.get(path) }) : reply({}, 404);
  }
  throw new Error('Unexpected call ' + url);
};
const env = {
  ADMIN_EMAIL: 'admin@example.com', ADMIN_BCC_1: 'one@example.com', ADMIN_BCC_2: 'two@example.com', FIREBASE_SA: JSON.stringify({ client_email: 'sa@x', private_key: pem }),
  RATE_LIMIT: { get: async k => kvData.get(k) ?? null, put: async (k, v) => { kvData.set(k, v); }, delete: async k => { kvData.delete(k); } }
};
let ipCount = 0;
async function call(action, payload = {}, token, ip = 'ip' + ipCount++) {
  const waits = [];
  const res = await worker.fetch(new Request('https://w/', { method: 'POST', headers: { 'cf-connecting-ip': ip, ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify({ action, ...payload }) }), env, { waitUntil: p => waits.push(p) });
  const out = await res.json(); await Promise.all(waits);
  return { status: res.status, ...out };
}
const bell = () => list('users/u1/notifications').map(d => ({ t: d.fields.template.stringValue, title: d.fields.title.stringValue, body: d.fields.body.stringValue }));
const codeOf = m => /class="code">(\d{6})</.exec(m.html)[1];
let passed = 0;
async function test(name, fn) { reset(); await fn(); passed++; console.log('ok  ' + name); }

const sara = await idToken('u1', 'sara@example.com');

await test('every template is sent once, reaches the bell and the log, and never uses BCC', async () => {
  put('users/u1/fcmTokens/phone', { createdAt: 'x' });
  for (const name of Object.keys(EMAIL_TEMPLATES)) {
    const before = { m: mails.length, b: bell().length, p: pushes.length };
    kvData.clear();
    const r = await call('event', { templateName: name, test: true }, sara);
    assert.equal(r.success, true, name);
    assert.equal(mails.length, before.m + 1, name); assert.equal(bell().length, before.b + 1, name); assert.equal(pushes.length, before.p + 1, name);
    const m = mails.at(-1);
    assert.equal(m.to, 'sara@example.com'); assert.ok(!/bcc/i.test(m.head)); assert.ok(!/one@example|two@example/.test(JSON.stringify(m)));
    assert.ok(!/\{\{|undefined|NaN|<b>/.test(m.html), name); assert.ok(!/123456/.test(JSON.stringify(bell())), name);
  }
  assert.equal(bell().length, Object.keys(EMAIL_TEMPLATES).length); assert.equal(list('users/u1/emailLogs').length, bell().length);
});
await test('without sign-in nobody can send an email', async () => {
  assert.equal((await call('event', { templateName: 'WELCOME', to: 'victim@example.com', html: 'spam' })).status, 401);
  assert.equal((await call('event', { templateName: 'WELCOME' }, await idToken('u1', 'sara@example.com', { exp: 1 }))).status, 401);
  assert.equal(mails.length, 0);
});
await test('address, copy and HTML from the browser are ignored', async () => {
  await call('event', { templateName: 'READING_DELETED', to: 'victim@example.com', cc: 'v2@example.com', html: 'spam', subject: 'spam', data: { readingTimestamp: '<img src=x>' } }, sara);
  assert.equal(mails[0].to, 'sara@example.com'); assert.equal(mails[0].cc, 'rec@example.com'); assert.ok(!/spam|<img src=x>/.test(mails[0].html));
});
await test('EmailJS takes over without BCC, and a total failure shows in the bell', async () => {
  gmailDown = true; await call('event', { templateName: 'LOGOUT' }, sara); assert.equal(mails[0].via, 'emailjs'); assert.equal(mails[0].bcc, '');
  emailJsDown = true; const r = await call('event', { templateName: 'LOGOUT' }, sara); assert.equal(r.success, false);
  assert.ok(bell().some(b => /could not be sent/.test(b.body)));
});
await test('sign-up code: right template, no copy, wrong code, single use', async () => {
  const r = await call('requestOTP', { email: 'New@Example.com', purpose: 'register', recoveryEmail: 'x@example.com', html: 'spam' });
  assert.equal(mails[0].to, 'new@example.com'); assert.equal(mails[0].cc, ''); assert.equal(r.code, undefined);
  const wrong = await call('verifyOTP', { challengeId: r.challengeId, code: '000000' }); assert.equal(wrong.success, false); assert.match(wrong.error, /4 tries/);
  const ok = await call('verifyOTP', { challengeId: r.challengeId, code: codeOf(mails[0]) }); assert.ok(ok.ticket);
  assert.equal((await call('verifyOTP', { challengeId: r.challengeId, code: codeOf(mails[0]) })).success, false);
  assert.equal((await call('redeemTicket', { ticket: ok.ticket })).status, 403); // a sign-up ticket cannot open an account
  assert.equal((await call('requestOTP', { email: 'sara@example.com', purpose: 'register' })).status, 409);
});
await test('password and PIN reset: own templates, notice, one-time sign-in', async () => {
  for (const [purpose, subject, notice] of [['reset', 'Forgot Password OTP', 'PSWD_RESET_REQUEST'], ['pin-reset', 'Forgot PIN OTP', 'PIN_RESET_REQUEST']]) {
    reset();
    const r = await call('requestOTP', { email: 'sara@example.com', purpose });
    assert.ok(mails[0].html.includes(`<title>${subject}</title>`)); assert.equal(mails[0].cc, 'rec@example.com');
    assert.ok(bell().some(b => b.t === notice)); assert.ok(!JSON.stringify(bell()).includes(codeOf(mails[0])));
    const { ticket } = await call('verifyOTP', { challengeId: r.challengeId, code: codeOf(mails[0]) });
    const { customToken } = await call('redeemTicket', { ticket });
    assert.equal(JSON.parse(Buffer.from(customToken.split('.')[1], 'base64url')).uid, 'u1');
    assert.equal((await call('redeemTicket', { ticket })).status, 403);
  }
  assert.equal((await call('requestOTP', { email: 'nobody@example.com', purpose: 'reset' })).status, 404);
});
await test('five wrong codes stop the code and warn the owner once', async () => {
  const r = await call('requestOTP', { email: 'sara@example.com', purpose: 'reset' });
  for (let i = 0; i < 5; i++) await call('verifyOTP', { challengeId: r.challengeId, code: '000000' });
  assert.equal((await call('verifyOTP', { challengeId: r.challengeId, code: codeOf(mails[0]) })).success, false);
  await call('reportLockout', { email: 'sara@example.com' });
  assert.equal(bell().filter(b => b.t === 'SUSPICIOUS_ACTIVITY').length, 1);
});
await test('an account that types another email into its profile gets nothing', async () => {
  docs = new Map([['users/evil', { fields: fields({ name: 'E', email: 'sara@example.com', recoveryEmail: 'evil@example.com' }), updateTime: 't1' }], ...docs]);
  await call('requestOTP', { email: 'sara@example.com', purpose: 'reset' });
  assert.equal(mails[0].cc, 'rec@example.com');
  docs.delete('users/evil'); lookupDown = true;
  assert.equal((await call('requestOTP', { email: 'sara@example.com', purpose: 'reset' })).success, true); lookupDown = false;
});
await test('email check: only own addresses', async () => {
  assert.equal((await call('requestOTP', { email: 'victim@example.com', purpose: 'verify-recovery' }, sara)).status, 403);
  assert.equal((await call('requestOTP', { email: 'sara@example.com', purpose: 'verify-primary' })).status, 401);
  assert.equal((await call('requestOTP', { email: 'rec@example.com', purpose: 'verify-recovery' }, sara)).success, true);
  assert.equal(mails[0].to, 'rec@example.com');
});
await test('backup code: stored as a hash, works once, wrong codes are limited', async () => {
  const { code } = await call('generateCode', {}, sara);
  assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.ok(!JSON.stringify([...docs]).includes(code) && !JSON.stringify([...docs]).includes(code.replaceAll('-', '')));
  assert.ok(!JSON.stringify(mails).includes(code));
  assert.equal((await call('backupRecover', { email: 'sara@example.com', code: 'WRONG' })).status, 403);
  const r = await call('backupRecover', { email: 'sara@example.com', code: code.toLowerCase(), kind: 'password' });
  assert.ok((await call('redeemTicket', { ticket: r.ticket })).customToken);
  assert.ok(bell().some(b => b.t === 'BACKUP_CODES_USED') && bell().some(b => b.t === 'BACKUP_CODES_REMAINING'));
  assert.equal((await call('backupRecover', { email: 'sara@example.com', code })).status, 403);
  for (let i = 0; i < 4; i++) await call('backupRecover', { email: 'sara@example.com', code: 'WRONG' });
  assert.equal((await call('backupRecover', { email: 'sara@example.com', code })).status, 429);
});
await test('exact messages: first backup code, then a new one; titles say what happened', async () => {
  await call('generateCode', {}, sara); await call('generateCode', {}, sara);
  assert.deepEqual(bell().map(b => b.title), ['First Backup Code Made', 'New Backup Code Made']);
  const title = async (templateName, data) => { await call('event', { templateName, data }, sara); assert.match(mails.at(-1).html, new RegExp(`<title>${bell().at(-1).title}</title>`)); return bell().at(-1).title; };
  assert.equal(await title('READINGS_DELETED', { readingsCount: 5 }), '5 Readings Deleted');
  assert.equal(await title('READING_DELETED', { readingsCount: 3 }), '3 Readings Deleted'); // app 2.1.0
  assert.equal(await title('READING_CREATED', { reading: { sys: 120, dia: 70, glucoseValue: 90, glucoseCategory: 'fasting' } }), 'BP and Glucose Reading Recorded');
  assert.equal(await title('PROFILE_UPDATED', { detailChanges: [{ name: 'Phone Number', action: 'Added', now: '1' }, { name: 'Address', action: 'Removed', old: '<b>x' }] }), 'Phone Number Added, Address Removed');
  assert.equal(await title('RECOVERY_EMAIL_REMOVED', { oldEmail: 'a@example.com' }), 'Recovery Email Removed');
  assert.ok(!/Your earlier backup code/.test(mails[0].html));
  assert.ok(Object.keys(EMAIL_TEMPLATES).every(k => EMAIL_TRIGGERS[k] && EMAIL_GROUPS.filter(([, c]) => c.includes(k)).length === 1));
});
await test('administrator Drive: one file for each person, replaced once a day; reports are not kept', async () => {
  drive = new Map();
  const send = (type = 'FULL_DATA_BACKUP') => call('upload', { type, base64: 'e30', mimeType: 'application/json', fileName: 'x' }, sara);
  assert.equal((await call('upload', { type: 'FULL_DATA_BACKUP', base64: 'e30' })).status, 401);
  assert.equal((await send()).success, true); assert.equal((await send()).unchanged, true); assert.equal(drive.size, 1);
  const file = [...drive.values()][0]; assert.equal(file.uid, 'u1'); assert.equal(file.method, 'POST'); assert.match(file.name, /u1\.json$/);
  file.modifiedTime = new Date(Date.now() - 2 * 86400000).toISOString();
  await send(); assert.equal(drive.size, 1); assert.equal([...drive.values()][0].method, 'PATCH');
  assert.equal((await send('PDF_REPORTS')).skipped, true); assert.equal(drive.size, 1);
  await send('MEDICAL_RECORDS'); assert.equal(drive.size, 2);
});
await test('an old plain backup code still works once and is then removed', async () => {
  put('users/u1/backupCodes/current', { code: 'AB12CD34', used: false });
  assert.ok((await call('backupRecover', { email: 'sara@example.com', code: 'ab12cd34' })).ticket);
  assert.equal(docs.get('users/u1/backupCodes/current').fields.code, undefined);
});
await test('a deleted account gets the last email but no new data', async () => {
  docs.clear();
  assert.equal((await call('event', { templateName: 'ACCOUNT_DELETED_CONFIRMATION', user: { name: 'Sara' } }, sara)).success, true);
  assert.equal(docs.size, 0); assert.equal(mails[0].to, 'sara@example.com'); assert.equal(mails[1].to, 'admin@example.com');
});
await test('codes and administrator emails cannot be started from the app', async () => {
  for (const templateName of ['OTP_VERIFICATION', 'DEVELOPER_NOTIFICATION']) assert.equal((await call('event', { templateName }, sara)).status, 403);
  assert.equal((await call('event', { templateName: 'constructor' }, sara)).status, 400);
});

const at = (day, hhmm) => Date.parse(`${day}T${hhmm}:00+05:00`);
async function cron(ms) { const waits = []; await worker.scheduled({ scheduledTime: ms }, env, { waitUntil: p => waits.push(p) }); await Promise.all(waits); }
await test('schedule: one reminder for each time slot, weekly on Monday, daily only with readings', async () => {
  const today = new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
  await cron(at(today, '08:04')); assert.equal(mails.length, 1); assert.match(mails[0].html, /Fasting glucose/); assert.equal(bell()[0].title, 'Morning Reminder');
  await cron(at(today, '09:00')); assert.equal(mails.length, 1);
  await cron(at(today, '22:00')); assert.ok(!mails.some(m => /Daily Summary/.test(m.html)));
  reset(); put('users/u1', { name: 'S', email: 'sara@example.com', settings: { readingReminder: false } });
  await cron(at(today, '08:00')); assert.equal(mails.length, 0);
  put('users/u1/readings/r1', { timestamp: new Date(at(today, '08:30')).toISOString(), sys: 118, dia: 80 });
  await cron(at(today, '22:00')); assert.equal(mails.length, 1); assert.match(mails[0].html, /Normal/);
});
await test('summaries: mmol/L, real highest and lowest, days recorded', async () => {
  const now = at('2026-12-21', '12:00'), iso = h => new Date(now - h * 3600000).toISOString();
  const s = computeSummary([{ timestamp: iso(1), sys: 150, dia: 70 }, { timestamp: iso(30), sys: 110, dia: 85 }, { timestamp: iso(2), glucose: 7 * 18, glucoseCategory: 'fasting' }], 7, now);
  assert.equal(s.bpHigh, '150/70'); assert.equal(s.bpLow, '110/85'); assert.equal(s.fastingClass, 'Diabetes Range'); assert.match(s.daysRecorded, /2 of 7/);
  assert.equal(summaryDue('WEEKLY_SUMMARY', { weeklySummary: true }, now), 7); assert.equal(summaryDue('WEEKLY_SUMMARY', { weeklySummary: true }, now + 86400000), 0);
  const due = [0, 7, 14, 21].map(d => summaryDue('FORTNIGHTLY_SUMMARY', { fortnightlySummary: true }, now + d * 86400000)); assert.equal(due.filter(Boolean).length, 2); assert.notEqual(due[0], due[1]);
  assert.deepEqual(missingItems('14:00', [{ timestamp: new Date(at('2026-12-21', '13:10')).toISOString(), sys: 120, dia: 70 }], at('2026-12-21', '14:00')), ['Pulse']);
});
console.log(`\n${passed} groups passed`);
