/* My Health Journal: the screens. Data, sign-in and lock are in account.js. */
'use strict';

const MHJ_FIREBASE = {
  apiKey: 'AIzaSyAUO4TJ8IlY46omW8eoQNyuClZHPUormdw', authDomain: 'my-health-journal-application.firebaseapp.com',
  projectId: 'my-health-journal-application', storageBucket: 'my-health-journal-application.firebasestorage.app',
  messagingSenderId: '626039155068', appId: '1:626039155068:web:85b7c7df69cb109d3b5cf9'
};
const EMERGENCY_NUMBER = '1122';

/* ================================================================== */
/* Small helpers                                                       */
/* ================================================================== */

const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const val = id => $id(id).value.trim();
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayKey = d => new Date(d).toDateString();
const daysAgo = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
const fmtTime = d => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' });
const fmtShort = d => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); // only under the chart
const fmtDate = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtBorn = d => new Date(d + 'T00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); // May 12, 1985
function fmtDay(d) {
  if (dayKey(d) === dayKey(new Date())) return 'Today';
  if (dayKey(d) === dayKey(daysAgo(1))) return 'Yesterday';
  const date = new Date(d), sameYear = date.getFullYear() === new Date().getFullYear();
  return `${date.toLocaleDateString('en-GB', { weekday: 'short' })}, ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })}`; // Thu, 24 Dec
}
const fmtWhen = d => `${fmtDay(d)}, ${fmtTime(d)}`;
const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const goodPassword = v => v.length >= 8 && /\p{L}/u.test(v) && /\d/.test(v);
const pill = s => `<span class="pill tone-${s.tone}">${esc(s.label)}</span>`;
const bpOf = r => MHJHealth.bpStatus(r.sys, r.dia);
const pulseOf = r => MHJHealth.pulseStatus(r.pulse);
const glucoseOf = r => MHJHealth.glucoseStatus(r.glucoseValue, r.glucoseCategory, r.glucoseUnit);
const glucoseText = r => `${r.glucoseValue} ${r.glucoseUnit || 'mg/dL'}`;

function metricSummary(values) {
  const v = values.filter(isPresent);
  return { count: v.length, average: v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null, highest: v.length ? Math.max(...v) : null, lowest: v.length ? Math.min(...v) : null };
}

function measurementDays(rows, from, to) {
  const day = d => { const x = new Date(d); return Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()); };
  if (from && to) return Math.max(1, Math.round((day(to) - day(from)) / 86400000) + 1);
  const dates = rows.map(r => day(r.timestamp)).filter(Number.isFinite);
  return dates.length ? Math.round((Math.max(...dates) - Math.min(...dates)) / 86400000) + 1 : 1;
}

/* An empty place shows the person's own picture, one small icon and one line. */
const emptyState = (name, title, text, action = '') =>
  `<div class="empty"><span class="art">${avatarHTML()}${icon(name)}</span><svg class="beat" viewBox="0 0 200 34" aria-hidden="true"><path pathLength="1" d="M2 18h58l7-5 7 5h16l8-14 11 26 8-17 6 5h75"/></svg><h2>${esc(title)}</h2><p>${esc(text)}</p>${action}</div>`;
const waiting = text => `<div class="waiting" role="status"><svg class="beat loop" viewBox="0 0 200 34" aria-hidden="true"><path pathLength="1" d="M2 18h58l7-5 7 5h16l8-14 11 26 8-17 6 5h75"/></svg>${esc(text)}</div>`;

/* A closed line that opens on tap. `open` shows it at once, only right after a dangerous reading was saved. */
const isUrgent = (s, r) => s.tone === 'severe' || ['veryLow', 'veryHigh'].includes(s.key) || (['diabetes', 'high'].includes(s.key) && !!r && hasGlucose(r) && glucoseMg(r) >= 300);
const NOTE_TITLES = { veryLow: 'Very Low: What to Do', low: 'Low: What to Do', severe: 'Very High: What to Do', veryHigh: 'Very High: What to Do', stage2: 'High: What to Do', high: 'High: What to Do', diabetes: 'High: What to Do' };
function adviceBox(status, r, open = false, name = '') {
  if (!status.advice) return '';
  const urgent = isUrgent(status, r), title = urgent && !status.key.startsWith('very') ? 'Very High: What to Do' : NOTE_TITLES[status.key] || 'What This Means';
  return `<details class="note-line${urgent ? ' urgent' : ''}"${open && urgent ? ' open' : ''}><summary>${icon(urgent ? 'alert' : 'info')}${name && name + (title.startsWith('What') ? ': ' : ' ')}${title}${icon('down')}</summary><div><p>${esc(status.advice)}</p>${status.advice.includes(EMERGENCY_NUMBER) ? `<a class="btn secondary compact" href="tel:${EMERGENCY_NUMBER}">${icon('phone')}Call ${EMERGENCY_NUMBER}</a>` : ''}</div></details>`;
}

/* ---------- Messages at the top of the screen ---------- */

const TOAST_ICONS = { info: 'info', success: 'check', warning: 'alert', error: 'alert' };
let toastBox;
function showToast(message, type = 'info', { undo, onEnd } = {}) {
  if (!toastBox) {
    toastBox = document.createElement('div');
    toastBox.className = 'toasts';
    toastBox.setAttribute('role', 'status');
    if ('popover' in HTMLElement.prototype) toastBox.popover = 'manual';
    document.body.append(toastBox);
  }
  if (toastBox.popover) { try { toastBox.hidePopover(); toastBox.showPopover(); } catch { /* already in the right state */ } }
  while (toastBox.children.length >= 3) toastBox.firstChild.finish();
  const toast = document.createElement('div');
  toast.className = 'toast toast-' + type;
  toast.innerHTML = icon(TOAST_ICONS[type] || 'info') + `<p>${esc(message)}</p>` + (undo ? '<button type="button">Undo</button>' : '');
  let ended = false;
  toast.finish = undone => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    toast.classList.add('leaving');
    setTimeout(() => toast.remove(), 150);
    undone ? undo() : onEnd?.();
  };
  toast.querySelector('button')?.addEventListener('click', () => toast.finish(true));
  toastBox.append(toast);
  const timer = setTimeout(toast.finish, undo ? 6000 : type === 'warning' || type === 'error' ? 7000 : 4000);
}

/* Shows that a button is working, and turns every problem into plain words. */
async function busy(button, task, errorId) {
  if (button?.getAttribute('aria-busy') === 'true') return;
  button?.setAttribute('aria-busy', 'true');
  try { return await task(); }
  catch (e) {
    console.error(e);
    errorId ? setError(errorId, plainError(e)) : showToast(plainError(e), 'error');
  } finally { button?.removeAttribute('aria-busy'); }
}

/* ---------- Fields ---------- */

function setError(id, message = '') {
  const error = $id(id + 'Error'), input = $id(id);
  if (error) error.textContent = message;
  if (input?.matches('input, select, textarea')) {
    message ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid');
    if (error) input.setAttribute('aria-describedby', message ? id + 'Error' : $id(id + 'Hint') ? id + 'Hint' : id + 'Error');
  }
  if (message) {
    const box = input?.closest('.field, .number') || error;
    box?.classList.remove('shake'); void box?.offsetWidth; box?.classList.add('shake');
  }
  return !message;
}

/* checks: [id, message or '']. Shows every message and moves to the first one. */
function checkFields(checks) {
  let first = null;
  for (const [id, message] of checks) {
    setError(id, message);
    if (message && !first) first = $id(id);
  }
  first?.focus?.({ preventScroll: false });
  return !first;
}
const emailError = (v, optional) => (!v ? (optional ? '' : 'Please enter your email.') : isEmail(v) ? '' : 'This email is not complete. Example: name@gmail.com');
const passwordError = v => (goodPassword(v) ? '' : 'Use at least 8 characters, with a letter and a number.');
const pinError = v => (/^\d{5}$/.test(v) ? '' : 'The PIN needs 5 digits.');

const pressedValues = id => $$('[aria-pressed=true]', $id(id)).map(b => b.dataset.value);
function setPressed(id, values) {
  for (const b of $$('button', $id(id))) b.setAttribute('aria-pressed', String(values.includes(b.dataset.value)));
  moveThumb($id(id));
}
function moveThumb(box) {
  const thumb = box?.querySelector('.thumb'), on = box?.querySelector('[aria-pressed=true]');
  if (!thumb || !on || !on.offsetWidth) return;
  thumb.style.width = on.offsetWidth + 'px';
  thumb.style.transform = `translateX(${on.offsetLeft}px)`;
}
const setSwitch = (id, on) => $id(id).setAttribute('aria-checked', String(!!on));

/* ---------- Windows ---------- */

/* Every window slides up from below. X, the back key and a tap outside close it. */
function wireSheet(d, close) {
  d.addEventListener('cancel', e => { if (e.target === d) { e.preventDefault(); close(); } });
  d.addEventListener('pointerdown', e => {
    const b = d.getBoundingClientRect();
    if (e.target === d && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) close();
  });
}
const slideDown = (d, end) => {
  if (d.classList.contains('closing')) return;
  d.classList.add('closing');
  setTimeout(() => { d.classList.remove('closing'); end(); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 150);
};
const closeSheet = d => d.open && slideDown(d, () => d.close());

/* Short explanations behind the (i) buttons. */
const INFO = {
  'Blood Pressure': 'Systolic, the first number, is the push when your heart beats. Diastolic, the second number, is the push between beats. Normal is 90 to 120 over 60 to 80 mmHg.',
  'Blood Glucose': 'The sugar in your blood. The normal range depends on when you measure, so each timing has its own numbers.',
  Pulse: 'How many times your heart beats in one minute (BPM). At rest, 60 to 100 is normal for most adults.',
  'Measurement Score': 'Shows how regularly you record, not how healthy you are. Every day needs BP 3 times, Pulse 3 times, Fasting 1 time and Post-Meal 3 times. Pre-Meal, Bedtime and Random are optional and do not change the score.',
  History: 'All your readings for the dates you chose. Tap a reading to select it, then export or delete one or several. Tap the arrow to see or change it.',
  Trends: [['Chart', 'Each point is one reading. Tap a point to read it. The green area is the normal or target range.'], ['Numbers', 'Average, highest and lowest for the dates and type you chose above.'], ['Ranges', 'How many of your readings were low, normal or high.'], ['Readings', 'Your newest readings for these dates. The arrow opens History with the same dates and type.']],
  Record: [['Details', 'You can add what was going on when you measured, such as symptoms, food or medicine. It helps your doctor. You can leave it empty.'], ['Date & Time', 'The time is now. Change it if you measured earlier.']],
  Profile: [['Your Picture', 'The orange ring shows how much of your profile is filled.'], ['Contact', 'Your primary email is for login and all messages. Your recovery email gets a copy of security emails, in case you lose the first one. An orange sign means the email is verified. If the sign is grey, tap it to verify.'], ['Personal', 'Your name, date of birth and gender are printed on your reports.'], ['Address & Emergency', 'Who should be called, your address and your blood group. They are printed on your PDF report.'], ['Health Notes', 'Allergies, conditions and medicines your doctor should know. They are printed on your PDF report.']],
  'Backup Code': 'A 12-character code that opens your account if you cannot get emails. It works once. Keep it on paper or in another safe place.',
  'Backup & Exports': [['Files', 'PDF is for your doctor. CSV opens in Excel or Google Sheets. The Backup File holds everything, so you can bring it back later.'], ['Google Drive', 'Connect your own Google Drive to keep copies there. Google ends the connection after 1 hour, so the app may ask again.']]
};
const infoButton = key => `<button type="button" class="info" data-info="${esc(key)}" aria-label="What is this? ${esc(key)}">${icon('info')}</button>`;
const showInfo = key => ask({
  title: key, text: Array.isArray(INFO[key]) ? '' : INFO[key], confirm: '', cancel: '',
  html: (Array.isArray(INFO[key]) ? `<dl class="info-list">${INFO[key].map(([t, x]) => `<div><dt>${esc(t)}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>` : '') + (['Blood Pressure', 'Blood Glucose', 'Pulse', 'Trends'].includes(key) ? '<p class="note">This is information, not a diagnosis.</p>' : '')
});

/* Resolves with the field values, or null when closed. onConfirm may throw: the message then shows in the window. */
function ask({ title, text = '', html = '', confirm = 'OK', cancel = 'Cancel', danger = false, setup, onConfirm }) {
  return new Promise(resolve => {
    const d = document.createElement('dialog');
    d.className = 'sheet';
    d.setAttribute('aria-labelledby', 'sheetTitle');
    d.innerHTML = `<form novalidate><button type="button" class="icon-btn sheet-x" data-cancel aria-label="Close">${icon('close')}</button><div class="sheet-head"><h2 id="sheetTitle">${esc(title)}</h2>${text ? `<p class="lead">${esc(text)}</p>` : ''}</div>${html}<p class="error" id="sheetError" role="alert"></p>
      <div class="actions${cancel && confirm ? '' : ' single'}"${cancel || confirm ? '' : ' hidden'}>${cancel ? `<button type="button" class="btn secondary" data-cancel>${esc(cancel)}</button>` : ''}${confirm ? `<button class="btn ${danger ? 'danger' : 'primary'}">${esc(confirm)}</button>` : ''}</div></form>`;
    document.body.append(d);
    mhjKeys.prepare(d);
    let result = null;
    const end = () => { if (d.open) d.close(); d.remove(); resolve(result); };
    d.finish = value => {
      if (d.classList.contains('closing')) return;
      result = value;
      slideDown(d, end);
    };
    d.addEventListener('close', end);
    wireSheet(d, () => d.finish(null));
    for (const b of $$('[data-cancel]', d)) b.addEventListener('click', () => d.finish(null));
    d.querySelector('form').addEventListener('submit', e => {
      e.preventDefault();
      $id('sheetError').textContent = '';
      const values = Object.fromEntries($$('input, select', d).filter(i => i.id).map(i => [i.id, i.type === 'checkbox' ? i.checked : i.value.trim()]));
      busy(e.submitter, async () => {
        if (onConfirm && await onConfirm(values) === false) return;
        d.finish(values);
      }, 'sheet');
    });
    d.showModal();
    d.querySelector('input:not([type=checkbox]):not([hidden]), select')?.focus();
    setup?.(d);
  });
}

const passwordField = (id, label = 'Password', auto = 'current-password') => `<div class="field"><label for="${id}">${label}</label><div class="with-button"><input id="${id}" type="password" autocomplete="${auto}"><button type="button" class="icon-btn" data-reveal="${id}" aria-label="Show ${label.toLowerCase()}" aria-pressed="false">${icon('eye')}</button></div></div>`;
const pinField = (id, label) => passwordField(id, label, 'new-password').replace('<input ', '<input inputmode="numeric" maxlength="5" placeholder="5 digits" ');

async function copyText(text, done = 'Copied.') {
  try { await navigator.clipboard.writeText(text); showToast(done, 'success'); }
  catch { showToast('Copying did not work. Press and hold the text to copy it.', 'warning'); }
}

/* ================================================================== */
/* Moving between screens                                              */
/* ================================================================== */

const TABS = ['home', 'history', 'trends', 'profile'];
const OPEN_PAGES = ['login', 'register', 'otp', 'forgot', 'newsecret', 'privacy', 'terms'];
const NO_BELL = [...OPEN_PAGES, 'ready'];
const renderers = {};
let pageParam = null, depth = 0;

function go(name, param = null, { replace = false } = {}) {
  if (name === 'entry') return openEntry();
  if (!OPEN_PAGES.includes(name) && !APP.isLoggedIn) return openEntry();
  const root = $id('view-' + name).hasAttribute('data-root') || name === 'login';
  if (replace || !APP.currentScreen) history.replaceState({ name, param, depth }, '');
  else history.pushState({ name, param, depth: root ? (depth = 0) : ++depth }, '');
  showPage(name, param);
}

function goBack() {
  const target = $id('view-' + APP.currentScreen)?.dataset.back || 'home';
  if (target === 'entry' || !depth) return go(target === 'profile' && !APP.isLoggedIn ? 'login' : target, null, { replace: true });
  history.back();
}

function showPage(name, param = null, back = false) {
  const page = $id('view-' + name), before = APP.currentScreen;
  for (const p of $$('.page')) { p.hidden = p !== page; p.classList.remove('enter', 'back'); }
  if (before !== name) { page.classList.toggle('back', back); page.classList.add('enter'); }
  APP.currentScreen = name;
  pageParam = param;
  const isRoot = page.hasAttribute('data-root'), bare = page.hasAttribute('data-bare');
  $id('pageTitle').textContent = page.dataset.title;
  $id('pageInfo').hidden = !page.dataset.infoPage;
  if (page.dataset.infoPage) { $id('pageInfo').dataset.info = page.dataset.infoPage; $id('pageInfo').setAttribute('aria-label', `What is this? ${page.dataset.infoPage}`); }
  $id('backBtn').hidden = isRoot || !page.dataset.back;
  $id('topLogo').hidden = name !== 'home';
  $id('topbar').hidden = bare && !page.dataset.back;
  $id('bellBtn').hidden = NO_BELL.includes(name) || name === 'notifications';
  $id('topFace').hidden = NO_BELL.includes(name) || !APP.isLoggedIn || ['profile', 'record'].includes(name);
  if (!$id('topFace').hidden) $id('topFace').innerHTML = avatarHTML();
  const showNav = APP.isLoggedIn && !NO_BELL.includes(name) && name !== 'record' && name !== 'result';
  $id('nav').hidden = !showNav;
  $id('app').classList.toggle('has-nav', showNav);
  const tab = TABS.includes(name) ? name : name === 'detail' ? 'history' : name === 'notifications' ? null : 'profile';
  for (const b of $$('.nav [data-tab]')) b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  movePill();
  document.title = page.dataset.title && page.dataset.title !== 'My Health Journal' ? `${page.dataset.title} · My Health Journal` : 'My Health Journal';
  if (before !== name || !back) scrollTo(0, 0);
  renderers[name]?.(param);
  for (const s of $$('.segmented', page)) moveThumb(s);
  if (before && before !== name) $id('main').focus({ preventScroll: true });
}

function movePill() {
  const nav = $id('nav'), on = nav.querySelector('[aria-current]'), sign = nav.querySelector('.nav-pill');
  sign.style.opacity = on && on.dataset.tab !== 'record' ? 1 : 0;
  if (on && on.offsetWidth) sign.style.transform = `translateX(${on.offsetLeft + (on.offsetWidth - 58) / 2}px)`;
}

/* The first screen for someone who is not signed in, or whose hour is over. */
function openEntry() {
  if (firebase.auth().currentUser && !APP.recovery?.signedIn) return showLock();
  go('login', null, { replace: true });
}

window.mhjRefresh = kind => {
  if (APP.locked || !APP.isLoggedIn) return;
  const live = { profile: ['profile', 'home', 'security'], activity: ['activity'] }[kind] || ['home', 'history', 'trends'];
  if (live.includes(APP.currentScreen)) renderers[APP.currentScreen]?.(pageParam);
};

/* After password, PIN, sign-up or recovery. */
function enterApp() {
  hideLock();
  startAtToday(); Object.assign(homeView, { range: 1, metric: 'bp', timing: null, score: false });
  if ($id('loginSheet').open) $id('loginSheet').close();
  mhjWatchBell();
  loadMedicalRecords();
  const action = new URLSearchParams(location.search).get('action');
  if (action) history.replaceState(history.state, '', location.pathname);
  go(['record', 'history', 'notifications'].includes(action) ? action : 'home', null, { replace: true });
  setTimeout(checkAutoBackup, 3000);
  setTimeout(sendDailyCopy, 6000);
}

/* ================================================================== */
/* Lock                                                                */
/* ================================================================== */

function showLock() {
  const current = firebase.auth().currentUser;
  if (!current) return openEntry();
  APP.locked = true;
  document.body.classList.add('locked');
  for (const d of $$('dialog[open]:not(#lock)')) d.finish ? d.finish(null) : d.close();
  const name = (APP.user?.name || loadData(current.email)?.user?.name || '').split(' ')[0];
  $id('lockTitle').textContent = name ? `Welcome Back, ${name}` : 'Welcome Back';
  drawFinger('lockFinger', current.uid);
  lockMode(null);
  if (!$id('lock').open) $id('lock').showModal();
}
window.mhjShowLock = showLock;

function hideLock() {
  APP.locked = false;
  document.body.classList.remove('locked');
  if ($id('lock').open) $id('lock').close();
}

/* null shows the login screen. 'pin' and 'password' slide up from below. */
function lockMode(mode) {
  const current = firebase.auth().currentUser;
  $id('pinForm').hidden = mode !== 'pin';
  $id('lockPasswordForm').hidden = mode !== 'password';
  $id('lockShade').hidden = !mode;
  $id('lockEmail').value = current?.email || '';
  $id('lockPin').value = $id('lockPassword').value = '';
  drawPins();
  setError('lockPin'); setError('lockPassword');
  if (mode) $id(mode === 'pin' ? 'lockPin' : 'lockPassword').focus();
}

/* Five dots that fill while the PIN is typed. */
function drawPins() {
  const n = $id('lockPin').value.length;
  $$('.pins span').forEach((s, i) => { s.classList.toggle('full', i < n); s.classList.toggle('next', i === n); });
}

/* The fingerprint button always shows. On a phone without it, a tap explains why. */
async function drawFinger(id, uid) {
  const can = await fingerPossible();
  $id(id).dataset.can = can ? '1' : '';
  $id(id).dataset.ready = can && uid && hasFinger(uid) ? '1' : '';
}

async function afterUnlock() {
  mhjKeys.hide();
  if (APP.isLoggedIn) { hideLock(); window.mhjRefresh(); checkAutoBackup(); return; }
  await hydrateUser(firebase.auth().currentUser);
  scheduleLock();
  enterApp();
}

const NO_FINGER = 'Fingerprint does not work in this browser or phone. Please use your PIN or password.';
let pinBusy = false;
async function tryPin() {
  if (pinBusy) return;
  pinBusy = true;
  const uid = firebase.auth().currentUser?.uid;
  try {
    await unlockWithPin($id('lockPin').value);
    await afterUnlock();
  } catch (e) {
    console.error('PIN:', e.message);
    navigator.vibrate?.(80);
    if (uid && pinBlocked(uid)) { lockMode('password'); setError('lockPassword', plainError(e)); }
    else { $id('lockPin').value = ''; drawPins(); setError('lockPin', plainError(e)); }
  } finally { pinBusy = false; }
}

function setupLock() {
  const lock = $id('lock'), input = $id('lockPin');
  lock.addEventListener('cancel', e => e.preventDefault());
  lock.addEventListener('close', () => { if (APP.locked) lock.showModal(); });
  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').slice(0, 5);
    drawPins();
    setError('lockPin');
    if (input.value.length === 5) setTimeout(() => { if (input.value.length === 5) tryPin(); }, 120); // one entry counts once
  });
  $id('pinForm').addEventListener('submit', e => { e.preventDefault(); if (setError('lockPin', pinError(input.value))) tryPin(); });
  $id('lockPasswordForm').addEventListener('submit', e => {
    e.preventDefault();
    if (!setError('lockPassword', $id('lockPassword').value ? '' : 'Please enter your password.')) return;
    busy(e.submitter, async () => { await unlockWithPassword($id('lockPassword').value); await afterUnlock(); }, 'lockPassword');
  });
  for (const b of $$('[data-lock-close]', lock)) b.addEventListener('click', () => lockMode(null));
  $id('lockShade').addEventListener('click', () => lockMode(null));
  const leave = (button, page) => busy(button, async () => {
    await logoutUser(); hideLock(); mhjWatchBell(); go(page, null, { replace: true });
  });
  $id('lockLogin').addEventListener('click', () => lockMode('password'));
  $id('lockPinTile').addEventListener('click', () => {
    const uid = firebase.auth().currentUser?.uid;
    if (!hasPin(uid)) return showToast('No PIN is set on this phone yet. Please use Login.', 'warning');
    if (pinBlocked(uid)) return showToast('Too many wrong PINs. Please use Login.', 'warning');
    lockMode('pin');
  });
  $id('lockFinger').addEventListener('click', e => {
    if (!e.currentTarget.dataset.can) return showToast(NO_FINGER);
    if (!e.currentTarget.dataset.ready) return showToast('Open the app with your PIN or password once. Then turn on Fingerprint in Profile, Security.');
    busy(e.currentTarget, async () => { await unlockWithFinger(); await afterUnlock(); });
  });
  $id('lockForgotPin').addEventListener('click', () => leaveLockFor('pin'));
  $id('lockChangePin').addEventListener('click', () => leaveLockFor('pin'));
  $id('lockForgotPassword').addEventListener('click', () => leaveLockFor('password'));
  $id('lockChangePassword').addEventListener('click', () => leaveLockFor('password'));
  $id('lockRegister').addEventListener('click', async e => { const b = e.currentTarget; if (await ask({ title: 'Register Another Account?', text: 'This logs you out on this phone. Your readings stay in your account.', confirm: 'Continue' })) leave(b, 'register'); });
  $id('lockSwitch').addEventListener('click', async e => { const b = e.currentTarget; if (await ask({ title: 'Switch Account?', text: 'This logs you out on this phone, so you can log in with another account.', confirm: 'Switch Account' })) { await leave(b, 'login'); openAccounts(); } });
  $id('lockLogout').addEventListener('click', async e => { const b = e.currentTarget; if (await ask({ title: 'Log Out Fully?', text: 'Your PIN and fingerprint stop working until you log in with your password. Choose this if other people use this phone.', confirm: 'Log Out Fully' })) leave(b, 'login'); });
}

/* Recovery pages are shown without unlocking: the journal behind them stays closed. */
function leaveLockFor(kind) {
  const email = firebase.auth().currentUser.email;
  $id('lock').open && (APP.locked = false, $id('lock').close());
  document.body.classList.remove('locked');
  if (APP.isLoggedIn) { stopSync(); APP.isLoggedIn = false; }
  go('forgot', { kind, email });
}

/* ================================================================== */
/* Welcome, log in, sign up, codes                                     */
/* ================================================================== */

renderers.login = () => {
  const last = localStorage.getItem('mhj:lastActive') || readStore('mhj:accounts', []).at(-1) || '';
  $id('loginIntro').textContent = last ? 'Welcome Back' : 'Welcome';
};

function openLogin(email = localStorage.getItem('mhj:lastActive') || readStore('mhj:accounts', []).at(-1) || '') {
  $id('loginEmail').value = email;
  $id('loginPassword').value = '';
  setError('loginEmail'); setError('loginPassword');
  if (!$id('loginSheet').open) $id('loginSheet').showModal();
  $id(email ? 'loginPassword' : 'loginEmail').focus();
}

/* PIN and fingerprint only open a phone that is still connected. After a full log out, each explains its own next step. */
async function openQuick(kind) {
  const pin = kind === 'pin', email = localStorage.getItem('mhj:lastActive') || '', uid = loadData(email)?.user?.uid;
  const ready = !!uid && (pin ? hasPin(uid) : hasFinger(uid));
  const can = pin || await fingerPossible();
  const name = pin ? 'PIN' : 'Fingerprint';
  const text = !can ? 'Fingerprint does not work in this browser or phone. Please log in with your password.'
    : ready ? `You logged out fully, so ${email} needs its password once. After that, your ${pin ? 'PIN' : 'fingerprint'} opens the app again.`
    : pin ? 'No PIN is set on this phone yet. Log in with your password, then set a PIN in Profile, Security.'
    : 'Fingerprint is not turned on yet. Log in with your password, then turn it on in Profile, Security.';
  const title = !can ? 'Fingerprint Not Available' : ready ? `${name} Needs Your Password Once` : pin ? 'No PIN Yet' : 'Fingerprint Is Off';
  if (await ask({ title, text, html: `<span class="quick-art">${icon(pin ? 'keypad' : 'finger')}</span>`, confirm: 'Use Password' })) openLogin();
}

/* The emails that were used on this phone. Each one can be opened or removed. */
async function openAccounts() {
  const rows = () => readStore('mhj:accounts', []).map(a => {
    const name = loadData(a)?.user?.name;
    return `<li><button type="button" class="row" data-email="${esc(a)}">${icon('user')}<span class="row-text"><b>${esc(name || a)}</b>${name ? `<small>${esc(a)}</small>` : ''}</span></button><button type="button" class="icon-btn" data-forget="${esc(a)}" aria-label="Remove ${esc(a)} from this phone">${icon('trash')}</button></li>`;
  }).join('') || '<li class="note">No email is saved on this phone.</li>';
  let chosen;
  const other = await ask({
    title: 'Switch Account', text: readStore('mhj:accounts', []).length ? 'Tap an account to log in. The bin removes it from this phone.' : '', confirm: 'Use Another Email', cancel: '',
    html: `<ul class="accounts">${rows()}</ul>`,
    setup: d => d.querySelector('.accounts').addEventListener('click', async e => {
      const b = e.target.closest('button');
      if (b?.dataset.email) { chosen = b.dataset.email; return d.finish(null); }
      const email = b?.dataset.forget;
      if (!email) return;
      const uid = loadData(email)?.user?.uid;
      if (uid && readStore('mhj:outbox:' + uid, []).length) return showToast('Some readings of this account are not synced yet. Log in to it once first.', 'warning');
      if (!await ask({ title: 'Remove This Email?', text: `${email} and its PIN are removed from this phone. The account and all synced readings stay safe online.`, confirm: 'Remove', danger: true })) return;
      removeLocalAccount(uid, email);
      d.querySelector('.accounts').innerHTML = rows();
      renderers.login();
      showToast('The email was removed from this phone.', 'success');
    })
  });
  if (chosen || other) openLogin(chosen || '');
}

/* The first screen: two large buttons, fingerprint, and four small ones. */
function setupEntry() {
  const sheet = $id('loginSheet');
  wireSheet(sheet, () => closeSheet(sheet));
  sheet.querySelector('[data-close]').addEventListener('click', () => closeSheet(sheet));
  $id('entryLogin').addEventListener('click', () => openLogin());
  $id('entryPinTile').addEventListener('click', () => openQuick('pin'));
  $id('entryFinger').addEventListener('click', () => openQuick('finger'));
  $id('entryRegister').addEventListener('click', () => go('register'));
  $id('entrySwitch').addEventListener('click', openAccounts);
  $id('entryChangePin').addEventListener('click', () => go('forgot', { kind: 'pin' }));
  $id('entryChangePassword').addEventListener('click', () => go('forgot', { kind: 'password' }));
  $id('loginForgot').addEventListener('click', () => { const email = val('loginEmail'); sheet.close(); go('forgot', { kind: 'password', email }); });
}

let otpFlow = null, resendTimer = null;

/* Sends a code and opens the code page. onTicket runs after a correct code. */
async function startCode({ email, name, purpose, back, onTicket }) {
  const { challengeId } = await requestCode(email, name, purpose);
  otpFlow = { email, name, purpose, onTicket, challengeId, back };
  $id('otpEmail').textContent = email;
  $id('otpInput').value = '';
  setError('otpInput');
  drawOtp();
  countdown();
  if (APP.currentScreen !== 'otp') go('otp');
  $id('otpInput').focus();
}

function countdown() {
  const button = $id('otpResend'), until = Date.now() + 30000;
  clearInterval(resendTimer);
  const tick = () => {
    const left = Math.ceil((until - Date.now()) / 1000);
    button.disabled = left > 0;
    button.textContent = left > 0 ? `Send a New Code in ${left} s` : 'Send a New Code';
    if (left <= 0) clearInterval(resendTimer);
  };
  tick();
  resendTimer = setInterval(tick, 1000);
}

function drawOtp() {
  const code = $id('otpInput').value;
  $$('.otp span').forEach((s, i) => {
    const digit = code[i] || '';
    if (s.textContent !== digit) { s.textContent = digit; s.classList.toggle('full', !!digit); }
    s.classList.toggle('next', i === Math.min(code.length, 5));
  });
}

renderers.otp = () => { if (!otpFlow) openEntry(); };

function submitCode(button) {
  const code = $id('otpInput').value;
  if (!setError('otpInput', code.length === 6 ? '' : 'Please enter all 6 digits.')) return;
  busy(button, async () => {
    const flow = otpFlow;
    let ticket = flow.ticket;
    if (!ticket) {
      try { ticket = flow.ticket = await checkCode(flow.challengeId, code); }
      catch (e) { $id('otpInput').value = ''; drawOtp(); document.querySelector('.otp').classList.add('bad'); throw e; }
    }
    await flow.onTicket(ticket);
    otpFlow = null;
  }, 'otpInput');
}

let regStep = 1;
function showRegStep(step) {
  regStep = step;
  for (const s of $$('#registerForm .step')) s.hidden = Number(s.dataset.step) !== step;
  $$('#regSteps i').forEach((i, n) => i.classList.toggle('on', n < step));
  $id('regSteps').setAttribute('aria-valuenow', step);
  $id('regSteps').setAttribute('aria-label', `Step ${step} of 3`);
  $id('regNext').textContent = step === 3 ? 'Register Account' : 'Next';
  scrollTo(0, 0);
}
renderers.register = () => showRegStep(regStep);

const REG_CHECKS = {
  1: () => [['regName', val('regName') ? '' : 'Please enter your name.'], ['regEmail', emailError(val('regEmail'))], ['regPassword', passwordError($id('regPassword').value)]],
  2: () => {
    const dob = val('regDob');
    return [['regDob', !dob ? 'Please choose your date of birth.' : new Date(dob) > new Date() || new Date(dob) < new Date('1900-01-01') ? 'Please check this date.' : ''],
      ['regGender', pressedValues('regGender').length ? '' : 'Please choose one.']];
  },
  3: () => {
    const pin = val('regPin'), rec = val('regRecoveryEmail').toLowerCase();
    return [['regPin', pinError(pin)], ['regPinConfirm', pin && pin !== val('regPinConfirm') ? 'The two PINs are not the same.' : ''],
      ['regRecoveryEmail', emailError(rec, true) || (rec && rec === val('regEmail').toLowerCase() ? 'Please use a different email than your primary email.' : '')],
      ['regConsent', $id('regConsent').checked ? '' : 'The app needs your permission to keep your readings.'], ['regTerms', $id('regTerms').checked ? '' : 'Please accept both to continue.']];
  }
};

function submitRegister(button) {
  if (!checkFields(REG_CHECKS[regStep]())) return;
  if (regStep < 3) return showRegStep(regStep + 1);
  const data = {
    name: val('regName'), email: val('regEmail').toLowerCase(), recoveryEmail: val('regRecoveryEmail').toLowerCase(), phone: val('regPhone'),
    dob: val('regDob'), gender: pressedValues('regGender')[0], password: $id('regPassword').value, pin: val('regPin'), consent: true
  };
  busy(button, async () => {
    try {
      await startCode({
        email: data.email, name: data.name, purpose: 'register', onTicket: async () => {
          await completeRegistration(data);
          $id('registerForm').reset(); setPressed('regGender', []); regStep = 1;
          hideLock(); mhjWatchBell();
          $id('readyText').textContent = `Welcome, ${data.name.split(' ')[0]}.`;
          go('ready', null, { replace: true });
        }
      });
    } catch (e) {
      if (!/already/i.test(e.message)) throw e;
      showRegStep(1);
      setError('regEmail', 'This email already has an account. Please log in.');
    }
  });
}

/* ---------- Forgot password or PIN ---------- */

let forgotKind = 'password';
renderers.forgot = param => {
  if (param?.kind) forgotKind = param.kind;
  const isPin = forgotKind === 'pin';
  $id('pageTitle').textContent = isPin ? 'Change PIN' : 'Change Password';
  $id('forgotIntro').textContent = `We send a code to your email. Then you choose a new ${isPin ? 'PIN' : 'password'}.`;
  $id('forgotEmail').value ||= param?.email || val('loginEmail');
  $id('backupEmail').value ||= $id('forgotEmail').value;
  toggleBackupForm(false);
};
function toggleBackupForm(on) { $id('backupForm').hidden = !on; $id('forgotForm').hidden = on; }

function openNewSecret(ticket, viaBackupCode) {
  APP.recovery = { ticket, viaBackupCode };
  go('newsecret', forgotKind, { replace: true });
}
renderers.newsecret = kind => {
  if (!APP.recovery) return openEntry();
  const isPin = kind === 'pin';
  $id('pageTitle').textContent = isPin ? 'New PIN' : 'New Password';
  $id('secretPin').hidden = !isPin;
  $id('secretPassword').hidden = isPin;
  $id('secretSave').textContent = isPin ? 'Save New PIN' : 'Save New Password';
  $id(isPin ? 'newPin' : 'newPassword').focus();
};

function setupAuthForms() {
  $id('loginForm').addEventListener('submit', e => {
    e.preventDefault();
    const email = val('loginEmail'), password = $id('loginPassword').value;
    if (!checkFields([['loginEmail', emailError(email)], ['loginPassword', password ? '' : 'Please enter your password.']])) return;
    busy(e.submitter, async () => { await loginUser(email, password); $id('loginPassword').value = ''; enterApp(); }, 'loginPassword');
  });
  $id('registerForm').addEventListener('submit', e => { e.preventDefault(); submitRegister(e.submitter); });
  $id('otpForm').addEventListener('submit', e => { e.preventDefault(); submitCode(e.submitter); });
  $id('otpInput').addEventListener('input', e => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6);
    document.querySelector('.otp').classList.remove('bad');
    setError('otpInput');
    drawOtp();
    if (e.target.value.length === 6) submitCode($id('otpForm').querySelector('.primary'));
  });
  $id('otpResend').addEventListener('click', e => busy(e.currentTarget, async () => { await startCode(otpFlow); showToast('A new code is on its way.', 'success'); }, 'otpInput'));
  $id('forgotForm').addEventListener('submit', e => {
    e.preventDefault();
    const email = val('forgotEmail').toLowerCase();
    if (!setError('forgotEmail', emailError(email))) return;
    busy(e.submitter, () => startCode({ email, purpose: forgotKind === 'pin' ? 'pin-reset' : 'reset', onTicket: t => openNewSecret(t, false) }), 'forgotEmail');
  });
  $id('useBackupCode').addEventListener('click', () => { $id('backupEmail').value = $id('forgotEmail').value; toggleBackupForm(true); $id(val('backupEmail') ? 'backupCode' : 'backupEmail').focus(); });
  $id('useEmailCode').addEventListener('click', () => toggleBackupForm(false));
  $id('backupForm').addEventListener('submit', e => {
    e.preventDefault();
    const email = val('backupEmail').toLowerCase(), code = val('backupCode');
    if (!checkFields([['backupEmail', emailError(email)], ['backupCode', code ? '' : 'Please enter your backup code.']])) return;
    busy(e.submitter, async () => {
      const { ticket } = await mhjApi('backupRecover', { email, code, kind: forgotKind, tz: timeZone() });
      $id('backupCode').value = '';
      openNewSecret(ticket, true);
    }, 'backupCode');
  });
  $id('secretForm').addEventListener('submit', e => {
    e.preventDefault();
    const isPin = !$id('secretPin').hidden, password = $id('newPassword').value, pin = val('newPin');
    const checks = isPin ? [['newPin', pinError(pin)], ['newPinConfirm', pin === val('newPinConfirm') ? '' : 'The two PINs are not the same.']] : [['newPassword', passwordError(password)]];
    if (!checkFields(checks)) return;
    busy(e.submitter, async () => {
      await completeReset(isPin ? { pin } : { password });
      e.target.reset();
      enterApp();
      showToast(isPin ? 'Your new PIN is saved.' : 'Your new password is saved.', 'success');
    }, isPin ? 'newPinConfirm' : 'newPassword');
  });
}

/* ================================================================== */
/* Home                                                                */
/* ================================================================== */

const latest = test => [...APP.readings].sort(byNewest).find(test);
const METRICS = {
  bp: { name: 'Blood Pressure', short: 'BP', unit: 'mmHg', icon: 'cuff', color: '#FF8308', has: hasBP, status: bpOf },
  glucose: { name: 'Blood Glucose', short: 'Glucose', unit: 'mg/dL', icon: 'drop', color: '#2F74E0', has: hasGlucose, status: glucoseOf },
  pulse: { name: 'Pulse', short: 'Pulse', unit: 'BPM', icon: 'beat', color: '#D9485F', has: hasPulse, status: pulseOf }
};
const chosenUnit = () => latest(hasGlucose)?.glucoseUnit || localStorage.getItem('mhj:glucoseUnit') || 'mg/dL';
const inUnit = (mg, unit) => (unit === 'mmol/L' ? (mg / 18).toFixed(1) : String(Math.round(mg)));

/* Average, highest and lowest of one type. Glucose rows must all have the same timing. */
function numbersOf(metric, rows, unit) {
  if (!rows.length) return { average: '–', highest: '–', lowest: '–' };
  if (metric === 'bp') {
    const s = metricSummary(rows.map(r => r.sys)), d = metricSummary(rows.map(r => r.dia)), top = [...rows].sort((a, b) => a.sys - b.sys || a.dia - b.dia);
    return { average: `${s.average}/${d.average}`, highest: `${top.at(-1).sys}/${top.at(-1).dia}`, lowest: `${top[0].sys}/${top[0].dia}` };
  }
  if (metric === 'pulse') return metricSummary(rows.map(r => r.pulse));
  const mg = rows.map(glucoseMg);
  return { average: inUnit(mg.reduce((a, b) => a + b, 0) / mg.length, unit), highest: inUnit(Math.max(...mg), unit), lowest: inUnit(Math.min(...mg), unit) };
}

/* The marker stands in the coloured part that belongs to the result. */
function meter(metric, r) {
  const s = METRICS[metric].status(r), part = (v, a, b) => (v >= a && v <= b ? (v - a) / (b - a) : .5);
  let zone, inside, zones = 3;
  if (metric === 'bp') {
    zones = 5;
    zone = { low: 0, normal: 1, elevated: 2, stage1: 3, stage2: 4, severe: 4 }[s.key];
    inside = part(r.sys, ...[[60, 90], [90, 120], [120, 130], [130, 140], [140, 200]][zone]);
  } else if (metric === 'pulse') {
    zone = r.pulse < 60 ? 0 : r.pulse <= 100 ? 1 : 2;
    inside = part(r.pulse, ...[[30, 60], [60, 100], [100, 160]][zone]);
  } else {
    const mg = glucoseMg(r), [a, b] = GLUCOSE_TARGETS[r.glucoseCategory];
    zone = mg < a ? 0 : s.tone === 'good' ? 1 : 2;
    inside = part(mg, ...[[30, a], [a, b], [b, 300]][zone]);
  }
  return `<div class="meter${zones === 3 ? ' three' : ''}" role="img" aria-label="${esc(s.label)}"><i style="left:${((zone + Math.min(.92, Math.max(.08, inside))) / zones * 100).toFixed(1)}%"></i></div>`;
}

/* A small line of the last readings. Glucose uses only the same timing. */
function sparkline(values, color) {
  if (values.length < 2) return '';
  const min = Math.min(...values), max = Math.max(...values), y = v => (max === min ? 17 : 30 - (v - min) / (max - min) * 26), x = i => 3 + i * 86 / (values.length - 1);
  return `<svg class="spark" viewBox="0 0 92 34" aria-hidden="true"><path pathLength="1" stroke="${color}" d="M${values.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}"/><circle cx="89" cy="${y(values.at(-1)).toFixed(1)}" r="4" fill="${color}"/></svg>`;
}

/* ---------- Measurement Score ---------- */

/* Needed every day. Pre-Meal, Bedtime and Random are optional and never change the score. */
const MUST = [['BP', 3, hasBP], ['Pulse', 3, hasPulse], ['Fasting', 1, r => hasGlucose(r) && r.glucoseCategory === 'fasting'], ['Post-Meal', 3, r => hasGlucose(r) && r.glucoseCategory === 'post_meal']];
const OPTIONAL = ['pre_meal', 'bedtime', 'random'];
const EXPECTED = { bp: 3, pulse: 3, fasting: 1, post_meal: 3 };
function measurementScore(rows, days) {
  const lines = MUST.map(([name, need, test]) => {
    const byDay = new Map();
    for (const r of rows.filter(test)) { const k = dayKey(r.timestamp); byDay.set(k, (byDay.get(k) || 0) + 1); }
    return { name, need: need * days, done: [...byDay.values()].reduce((a, n) => a + Math.min(n, need), 0) };
  });
  const percent = Math.round(lines.reduce((a, l) => a + l.done, 0) / lines.reduce((a, l) => a + l.need, 0) * 100);
  const [label, tone] = percent >= 90 ? ['Excellent', 'good'] : percent >= 80 ? ['Good', 'good'] : percent >= 70 ? ['Average', 'watch'] : percent >= 60 ? ['Below Average', 'watch'] : percent >= 40 ? ['Poor', 'raised'] : percent ? ['Very Low', 'high'] : ['Not Started', 'none'];
  return { lines, percent, label, tone, optional: OPTIONAL.map(c => [GLUCOSE_LABELS[c], rows.filter(r => hasGlucose(r) && r.glucoseCategory === c).length]) };
}

/* ---------- The screen ---------- */

const homeView = { range: 1, metric: 'bp', timing: null, score: false };

function metricCard(key) {
  const m = METRICS[key], r = latest(m.has);
  if (!r) return `<section class="card none-yet"><div>${avatarHTML()}<div><b>No ${m.name} recorded yet</b><small>Your numbers appear here.</small></div></div><button type="button" class="btn secondary" data-record="${key}">Record ${m.name}</button></section>`;
  const same = [...APP.readings].sort(byNewest).filter(x => m.has(x) && (key !== 'glucose' || x.glucoseCategory === r.glucoseCategory)).slice(0, 7).reverse();
  const values = same.map(x => (key === 'bp' ? x.sys : key === 'pulse' ? x.pulse : glucoseMg(x)));
  const value = key === 'bp' ? `${r.sys}/${r.dia}` : key === 'pulse' ? r.pulse : r.glucoseValue, status = m.status(r);
  const recent = Date.now() - new Date(r.timestamp) < 86400000;
  return `<section class="card metric hero-${key}" data-trend="${key}"><h2 class="card-title${key === 'pulse' ? ' kind-beat' : ''}">${icon(m.icon)}${m.name}${infoButton(m.name)}<button type="button" class="icon-btn arrow" data-trend="${key}" aria-label="${m.name} Trends">${icon('next')}</button></h2>
    <div class="between"><p class="big"><span>${esc(value)}</span><small>${esc(key === 'glucose' ? r.glucoseUnit || 'mg/dL' : m.unit)}</small></p>${sparkline(values, m.color)}</div>${meter(key, r)}
    <div class="between">${pill(status)}<span class="when">${key === 'glucose' ? GLUCOSE_LABELS[r.glucoseCategory] + ', ' : ''}${fmtWhen(r.timestamp)}</span></div>${recent ? adviceBox(status, r) : ''}</section>`;
}

function summaryHTML() {
  const { range, metric } = homeView, m = METRICS[metric], unit = metric === 'glucose' ? chosenUnit() : m.unit;
  homeView.timing ||= latest(hasGlucose)?.glucoseCategory || 'fasting';
  const all = getReadingsInRange(isoDay(daysAgo(range - 1))), rows = all.filter(r => m.has(r) && (metric !== 'glucose' || r.glucoseCategory === homeView.timing));
  const n = numbersOf(metric, rows, unit), tab = (key, options, on) => `<div class="segmented" role="group" data-view="${key}">${options.map(([v, l]) => `<button type="button" data-value="${v}" aria-pressed="${String(v) === String(on)}">${l}</button>`).join('')}<i class="thumb"></i></div>`;
  const hourNow = new Date().getHours(), start = { Morning: 6, Afternoon: 12, Evening: 17 };
  const below = range === 1
    ? `<ul class="windows">${[['Morning', 'sunrise', '6 AM – 12 PM'], ['Afternoon', 'sun', '12 – 5 PM'], ['Evening', 'moon', '5 PM – 6 AM']].map(([name, sign, hours]) => { const c = rows.filter(r => partOfDay(new Date(r.timestamp)) === name).length; return `<li class="${c ? 'done' : ''}">${icon(sign)}<b>${name}</b><small>${hours}</small><span>${c ? `${c} Done` : hourNow < start[name] ? 'Later' : 'Pending'}</span></li>`; }).join('')}</ul>`
    : `<div class="days">${[6, 5, 4, 3, 2, 1, 0].map((d, i) => { const day = daysAgo(d), c = rows.filter(r => dayKey(r.timestamp) === dayKey(day)).length; return `<span>${day.toLocaleDateString('en-GB', { weekday: 'short' })}<b class="${c ? '' : 'none'}" style="--d:${i}">${c}</b></span>`; }).join('')}</div><p class="hint">Readings on each day.</p>`;
  const score = measurementScore(all, range);
  return `<section class="card summary"><h2 class="card-title">Summary</h2>${tab('range', [[1, 'Today'], [7, 'Last 7 Days']], range)}${tab('metric', Object.entries(METRICS).map(([k, x]) => [k, x.short]), metric)}
    ${metric === 'glucose' ? `<div class="chip-grid" role="group" aria-label="Glucose timing" data-view="timing">${GLUCOSE_CATEGORIES.map(c => `<button type="button" class="chip" data-value="${c}" aria-pressed="${c === homeView.timing}">${GLUCOSE_LABELS[c]}</button>`).join('')}</div>` : ''}
    <div><small>Average</small><p class="big"><span>${n.average}</span><small>${esc(unit)}</small></p></div>
    <dl class="stats"><div><dt>Highest</dt><dd>${n.highest}</dd></div><div><dt>Lowest</dt><dd>${n.lowest}</dd></div><div><dt>Readings</dt><dd>${rows.length}</dd></div></dl>${below}</section>
    <details class="card slim score"${homeView.score ? ' open' : ''}><summary>Measurement Score${infoButton('Measurement Score')}${icon('down')}</summary><div class="score-list"><div class="between"><p class="big"><span>${score.percent}%</span><small>${range === 1 ? 'Today' : 'Last 7 Days'}</small></p>${pill(score)}</div>
    ${score.lines.map(l => `<div><div class="between"><b>${l.name}</b><span>${l.done} of ${l.need}</span></div><div class="track"><i style="--w:${l.done / l.need * 100}%"></i></div></div>`).join('')}
    <p class="hint">Optional: ${score.optional.map(([name, c]) => `${name} ${c}`).join(' · ')}</p></div></details>`;
}

function drawSummary() {
  const box = $id('homeSummary');
  if (!box) return;
  box.innerHTML = summaryHTML();
  for (const s of $$('.segmented', box)) moveThumb(s);
}

/* The clock on Home runs, so the seconds are true. */
function tickClock() {
  if (document.hidden || APP.currentScreen !== 'home') return;
  const now = new Date();
  $id('homeDate').textContent = `${now.toLocaleDateString('en-GB', { weekday: 'short' })}, ${now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${fmtTime(now)}`;
}
setInterval(tickClock, 1000);

let homeSeen = false;
renderers.home = () => {
  const hour = new Date().getHours(), body = $id('homeBody'), parts = [];
  $id('homeGreeting').textContent = hour >= 4 && hour < 12 ? 'Good Morning' : hour >= 12 && hour < 17 ? 'Good Afternoon' : 'Good Evening';
  $id('homeName').textContent = APP.user.name || '';
  tickClock();
  if (!hasPin(APP.user.uid) && !localStorage.getItem('mhj:noPinHint:' + APP.user.uid)) {
    parts.push(`<div class="notice"><p>Set a PIN to open the app faster on this phone.</p><button type="button" class="go" data-act="set-pin">Set PIN</button><button type="button" class="icon-btn" data-act="hide-pin-hint" aria-label="Hide this">${icon('close')}</button></div>`);
  }
  parts.push(metricCard('bp'), metricCard('glucose'), metricCard('pulse'), '<div id="homeSummary" class="sections"></div>');
  body.innerHTML = parts.join('');
  body.classList.toggle('stagger', !homeSeen); // the cards rise once, later visits are instant
  homeSeen = true;
  [...body.children].forEach((c, i) => c.style.setProperty('--i', i));
  drawSummary();
};

function setupHome() {
  $id('homeBody').addEventListener('click', e => {
    const value = e.target.dataset.value, box = value && e.target.closest('[data-view]');
    if (!box) return;
    homeView[box.dataset.view] = box.dataset.view === 'range' ? Number(value) : value;
    drawSummary();
  });
  $id('homeBody').addEventListener('toggle', e => { if (e.target.matches('.score')) homeView.score = e.target.open; }, true);
}

/* ================================================================== */
/* Charts                                                              */
/* ================================================================== */

const CHART_TOP = '#FF8308', CHART_BOTTOM = '#101A31'; // orange and navy: far apart in lightness, so colour-blind people can tell them

const bpChart = rows => ({
  unit: 'mmHg', bands: [[90, 120], [60, 80]],
  series: [{ name: 'Systolic', color: CHART_TOP, points: rows.map(r => [+new Date(r.timestamp), r.sys]) }, { name: 'Diastolic', color: CHART_BOTTOM, points: rows.map(r => [+new Date(r.timestamp), r.dia]) }]
});
const pulseChart = rows => ({ unit: 'BPM', bands: [[60, 100]], series: [{ name: 'Pulse', color: '#D9485F', points: rows.map(r => [+new Date(r.timestamp), r.pulse]) }] });
function glucoseChart(rows, category, unit) {
  const convert = v => (unit === 'mmol/L' ? Math.round(v / 18 * 10) / 10 : Math.round(v));
  return { unit, bands: [GLUCOSE_TARGETS[category].map(convert)], series: [{ name: GLUCOSE_LABELS[category], color: GLUCOSE_COLORS[category], points: rows.map(r => [+new Date(r.timestamp), convert(glucoseMg(r))]) }] };
}

/* All sugar categories in one chart. Their targets differ, so only the low zone is drawn. */
function allGlucoseChart(rows, unit) {
  const convert = v => (unit === 'mmol/L' ? Math.round(v / 18 * 10) / 10 : Math.round(v));
  return { unit, bands: [], low: [convert(54), convert(70)], separate: true, series: GLUCOSE_CATEGORIES.map(c => ({ name: GLUCOSE_LABELS[c], color: GLUCOSE_COLORS[c], points: rows.filter(r => r.glucoseCategory === c).map(r => [+new Date(r.timestamp), convert(glucoseMg(r))]) })).filter(s => s.points.length) };
}

function niceStep(span, count) {
  const raw = span / count, base = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map(m => m * base).find(s => s >= raw);
}

function drawChart(box, { unit, bands, series, low, separate }, { height = 240 } = {}) {
  box.className = 'chart';
  box.innerHTML = '';
  const W = Math.max(260, box.clientWidth || 320), H = height, L = 32, R = series.length > 1 && !separate ? 64 : 12, T = 12, B = 24;
  for (const s of series) s.points.sort((a, b) => a[0] - b[0]);
  const all = series.flatMap(s => s.points), xs = all.map(p => p[0]), ys = all.map(p => p[1]).concat(bands.flat(), low || []);
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  if (x1 - x0 < 3600000) { x0 -= 1800000; x1 += 1800000; }
  const step = niceStep(Math.max(...ys) - Math.min(...ys) || 1, 4);
  const y0 = Math.floor(Math.min(...ys) / step) * step, y1 = Math.ceil(Math.max(...ys) / step) * step;
  const X = t => L + (t - x0) / (x1 - x0) * (W - L - R), Y = v => T + (y1 - v) / (y1 - y0) * (H - T - B);
  const ticks = [];
  for (let v = y0; v <= y1 + step / 2; v += step) ticks.push(Math.round(v * 10) / 10);
  const oneDay = dayKey(x0) === dayKey(x1);
  const xLabel = t => (oneDay ? fmtShort(t) : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));
  // Names stand at the line ends. When the ends are close, they are moved apart.
  const ends = series.map(s => ({ s, y: Y(s.points.at(-1)[1]) })).sort((a, b) => a.y - b.y);
  if (ends[1] && ends[1].y - ends[0].y < 16) { const mid = (ends[0].y + ends[1].y) / 2; ends[0].y = mid - 8; ends[1].y = mid + 8; }
  const dots = Math.max(...series.map(s => s.points.length)) <= 45;
  const summary = series.map(s => { const m = metricSummary(s.points.map(p => p[1])); return `${s.name}: average ${m.average}, lowest ${m.lowest}, highest ${m.highest} ${unit}`; }).join('. ');
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(`Chart. ${summary}`)}">
    ${bands.map(([a, b]) => `<rect class="band" x="${L}" width="${W - L - R}" y="${Y(b)}" height="${Y(a) - Y(b)}" rx="4"/>`).join('')}
    ${low ? `<rect class="band low" x="${L}" width="${W - L - R}" y="${Y(low[1])}" height="${H - B - Y(low[1])}"/>` : ''}
    ${ticks.map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
    <text x="${L}" y="${H - 4}">${xLabel(xs.length ? Math.min(...xs) : x0)}</text>${x1 > x0 && all.length > 1 ? `<text x="${W - R}" y="${H - 4}" text-anchor="end">${xLabel(Math.max(...xs))}</text>` : ''}
    ${series.map(s => `<path class="ln" pathLength="1" stroke="${s.color}" d="M${s.points.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('L')}"/>${dots ? s.points.map(p => `<circle class="dot" cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="4" fill="${s.color}"/>`).join('') : ''}`).join('')}
    ${ends.map(e => (series.length > 1 && !separate ? `<text class="end" x="${W - R + 6}" y="${e.y + 4}">${e.s.name}</text>` : '')).join('')}
    <g class="cursor" hidden></g></svg><div class="tip" hidden></div>`;
  const cursor = box.querySelector('.cursor'), tip = box.querySelector('.tip'), base = series[0].points;
  // Every line has its own days here, so the nearest dot is shown.
  const showOne = (atX, atY, rect) => {
    let best = null;
    for (const s of series) for (const p of s.points) { const d = Math.hypot(X(p[0]) - atX, (Y(p[1]) - atY) / 2); if (!best || d < best.d) best = { s, p, d }; }
    const x = X(best.p[0]);
    cursor.removeAttribute('hidden');
    cursor.innerHTML = `<line class="cross" x1="${x}" x2="${x}" y1="${T}" y2="${H - B}"/><circle cx="${x}" cy="${Y(best.p[1])}" r="6" fill="${best.s.color}" stroke="#fff" stroke-width="2"/>`;
    tip.hidden = false;
    tip.innerHTML = `<b>${best.p[1]} ${unit}</b>${best.s.name}, ${new Date(best.p[0]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${fmtTime(best.p[0])}`;
    const half = tip.offsetWidth / 2, px = x * rect.width / W;
    tip.style.transform = `translate(${Math.min(Math.max(px - half, 0), rect.width - half * 2)}px, -8px)`;
  };
  const show = e => {
    const rect = box.getBoundingClientRect(), at = (e.clientX - rect.left) * W / rect.width;
    if (separate) return showOne(at, (e.clientY - rect.top) * H / rect.height, rect);
    let i = 0;
    base.forEach((p, n) => { if (Math.abs(X(p[0]) - at) < Math.abs(X(base[i][0]) - at)) i = n; });
    const x = X(base[i][0]);
    cursor.removeAttribute('hidden');
    cursor.innerHTML = `<line class="cross" x1="${x}" x2="${x}" y1="${T}" y2="${H - B}"/>` + series.map(s => `<circle cx="${x}" cy="${Y(s.points[i][1])}" r="6" fill="${s.color}" stroke="#fff" stroke-width="2"/>`).join('');
    tip.hidden = false;
    tip.innerHTML = `<b>${series.map(s => s.points[i][1]).join('/')} ${unit}</b>${new Date(base[i][0]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${fmtTime(base[i][0])}`;
    const half = tip.offsetWidth / 2, px = x * rect.width / W;
    tip.style.transform = `translate(${Math.min(Math.max(px - half, 0), rect.width - half * 2)}px, -8px)`;
  };
  const hide = () => { cursor.setAttribute('hidden', ''); tip.hidden = true; };
  box.onpointerdown = show;
  box.onpointermove = show;
  box.onpointerleave = e => { if (e.pointerType === 'mouse') hide(); };
}

/* ================================================================== */
/* Dates used by History and Trends                                    */
/* ================================================================== */

const LONGER = [['14', '14 Days'], ['30', '30 Days'], ['60', '60 Days'], ['90', '90 Days'], ['180', '180 Days'], ['custom', 'Custom Dates']];
const dateChoice = { history: { choice: '1' }, trend: { choice: '1' } };
function rangeOf(prefix) {
  const { choice, from, to } = dateChoice[prefix];
  return choice === 'custom' ? { from, to } : { from: isoDay(daysAgo(Number(choice) - 1)), to: isoDay(new Date()), days: Number(choice) };
}

function setRange(prefix, next) {
  dateChoice[prefix] = next;
  const more = LONGER.find(([v]) => v === next.choice), box = $id(prefix + 'Range');
  setPressed(prefix + 'Range', [more ? 'more' : next.choice]);
  const last = box.querySelector('[data-value=more]');
  last.textContent = more ? (next.choice === 'custom' ? 'Custom' : more[1]) : 'More';
  last.setAttribute('aria-label', more ? `${more[1]}. Choose other dates` : 'More dates');
}

/* History and Trends always open with Today, except from See All and See Trends inside them. */
function startAtToday() {
  setRange('history', { choice: '1' }); setRange('trend', { choice: '1' });
  setPressed('historyFilter', ['all']);
  trendTiming = null; historyShown = 30;
}

function askMoreDates(prefix, onChange) {
  const now = dateChoice[prefix], before = rangeOf(prefix), today = isoDay(new Date());
  const use = (d, next) => { d.finish(true); setRange(prefix, next); onChange(); };
  ask({
    title: 'More Dates', confirm: '', cancel: '',
    html: `<div class="date-choice">${LONGER.map(([v, l]) => `<button type="button" class="chip" data-value="${v}" aria-pressed="${v === now.choice}">${l}</button>`).join('')}</div>
      <div class="stack" id="ownDates"${now.choice === 'custom' ? '' : ' hidden'}><div class="two"><div class="field"><label for="ownFrom">From</label><input id="ownFrom" type="date" max="${today}" value="${before.from}"></div><div class="field"><label for="ownTo">To</label><input id="ownTo" type="date" max="${today}" value="${before.to}"></div></div><button type="button" class="btn primary" data-own>Show These Dates</button></div>`,
    setup: d => d.addEventListener('click', e => {
      const v = e.target.dataset?.value;
      if (v === 'custom') { d.querySelector('#ownDates').hidden = false; $$('.date-choice .chip', d).forEach(b => b.setAttribute('aria-pressed', b.dataset.value === v)); d.querySelector('#ownFrom').focus(); }
      else if (v) use(d, { choice: v });
      else if ('own' in (e.target.dataset || {})) {
        const from = val('ownFrom'), to = val('ownTo');
        if (!from || !to) { $id('sheetError').textContent = 'Please choose both dates.'; return; }
        use(d, { choice: 'custom', from: from < to ? from : to, to: from < to ? to : from });
      }
    })
  });
}

function setupRange(prefix, onChange) {
  $id(prefix + 'Range').addEventListener('click', e => {
    const value = e.target.closest('button')?.dataset.value;
    if (!value) return;
    if (value === 'more') return askMoreDates(prefix, onChange);
    setRange(prefix, { choice: value });
    onChange();
  });
}

/* ================================================================== */
/* History                                                             */
/* ================================================================== */

let historyShown = 30, selecting = false;
const selected = new Set();

function readingRow(r, plain, withDay) {
  const choose = selecting && !plain, id = readingKey(r), lines = [], more = [withDay ? fmtWhen(r.timestamp) : fmtTime(r.timestamp)];
  const row = (key, value, unit) => lines.push(`<span class="line">${icon(METRICS[key].icon)}<b>${esc(value)} <small>${esc(unit)}</small></b>${pill(METRICS[key].status(r))}</span>`);
  if (hasBP(r)) row('bp', `${r.sys}/${r.dia}`, 'mmHg');
  if (hasGlucose(r)) row('glucose', r.glucoseValue, r.glucoseUnit || 'mg/dL'), more.push(GLUCOSE_LABELS[r.glucoseCategory]);
  if (hasPulse(r)) lines.length ? more.push(`Pulse ${r.pulse}, ${pulseOf(r).label}`) : row('pulse', r.pulse, 'BPM');
  const main = `<span class="main">${lines.join('')}<small>${esc(more.join(' · '))}</small></span>`;
  if (plain) return `<button type="button" class="reading" data-id="${esc(id)}">${main}${icon('next')}</button>`;
  return `<div class="reading two-part${selected.has(id) ? ' on' : ''}" data-id="${esc(id)}"><button type="button" class="pick" aria-pressed="${selected.has(id)}">${choose ? `<span class="check">${icon('check')}</span>` : ''}${main}</button><button type="button" class="icon-btn arrow" data-open aria-label="Open this reading">${icon('next')}</button></div>`;
}

const historyTypes = { all: () => true, bp: r => hasBP(r) || hasPulse(r), glucose: hasGlucose };
const seven = prefix => (APP.readings.length && dateChoice[prefix].choice === '1' ? `<button type="button" class="btn secondary" data-seven="${prefix}">See Last 7 Days</button>` : '');

renderers.history = () => {
  const { from, to } = rangeOf('history');
  const type = pressedValues('historyFilter')[0], rows = getReadingsInRange(from, to).filter(historyTypes[type]).sort(byNewest), list = $id('historyList');
  $id('historyCount').textContent = plural(rows.length, 'Reading') + (rows.length && !selecting ? ' · Tap one to select it' : '');
  if (!rows.length) {
    const what = { all: 'Readings', bp: 'BP or Pulse', glucose: 'Glucose' }[type];
    list.innerHTML = APP.readings.length
      ? emptyState('history', `No ${what} in These Dates`, 'Choose more days above to see older readings.', seven('history'))
      : emptyState('history', 'No Readings recorded yet', 'Every reading you save appears here, day by day.', '<button type="button" class="btn primary" data-go="record">Record First Reading</button>');
  } else {
    const days = new Map();
    for (const r of rows.slice(0, historyShown)) { const k = dayKey(r.timestamp); days.set(k, [...(days.get(k) || []), r]); }
    list.innerHTML = [...days.values()].map((day, i) => `<section class="day" style="--i:${i}"><h2>${fmtDay(day[0].timestamp)}</h2><div class="card">${day.map(r => readingRow(r)).join('')}</div></section>`).join('');
  }
  $id('historyMore').hidden = rows.length <= historyShown;
  drawBulk();
};

function drawBulk() {
  $id('bulkbar').hidden = !selecting || !selected.size;
  $id('bulkCount').textContent = `${selected.size} selected`;
}
function stopSelecting() { selecting = false; selected.clear(); }

/* Asks first. After that, Undo works for 6 seconds, then the message is sent. */
const waitingEnds = new Set();
function undoable(message, undo, commit) {
  const finish = () => { if (waitingEnds.delete(finish)) commit(); };
  waitingEnds.add(finish);
  showToast(message, 'info', { undo: () => { waitingEnds.delete(finish); undo(); }, onEnd: finish });
}
const kindOf = r => [hasBP(r) && 'BP', hasGlucose(r) && 'Glucose', hasPulse(r) && !hasBP(r) && 'Pulse'].filter(Boolean).join(' and ');
const readingCode = (r, action) => `${{ BP: 'BP_', Glucose: 'GLUCOSE_', Pulse: 'PULSE_' }[kindOf(r)] || ''}READING_${action}`;
const valueOf = r => [hasBP(r) && `${r.sys}/${r.dia} mmHg`, hasGlucose(r) && glucoseText(r), hasPulse(r) && `Pulse ${r.pulse} BPM`].filter(Boolean).join(', ');

async function deleteReadings(rows) {
  const one = rows.length === 1, many = `${rows.length} Readings`;
  if (!await ask({ title: one ? 'Delete This Reading?' : `Delete ${many}?`, text: one ? `${valueOf(rows[0])}. ${fmtWhen(rows[0].timestamp)}` : 'They are removed from your journal on every phone.', confirm: one ? 'Delete Reading' : `Delete ${many}`, cancel: one ? 'Keep Reading' : 'Keep Them', danger: true })) return false;
  const ids = new Set(rows.map(readingKey));
  APP.readings = APP.readings.filter(r => !ids.has(readingKey(r)));
  saveData();
  window.mhjRefresh();
  undoable(one ? `${kindOf(rows[0])} reading deleted.` : `${rows.length} readings deleted.`,
    () => { APP.readings.push(...rows); saveData(); window.mhjRefresh(); showToast(one ? 'The reading is back.' : 'The readings are back.', 'success'); },
    () => sendEmailTemplate(one ? readingCode(rows[0], 'DELETED') : 'READINGS_DELETED', null, { reading: rows[0], kind: kindOf(rows[0]), readingsCount: rows.length }));
  return true;
}

function setupHistory() {
  setupRange('history', () => { historyShown = 30; stopSelecting(); renderers.history(); });
  $id('historyFilter').addEventListener('click', e => { if (e.target.dataset.value) { setPressed('historyFilter', [e.target.dataset.value]); historyShown = 30; stopSelecting(); renderers.history(); } });
  $id('trendBody').addEventListener('click', e => { const row = e.target.closest('.reading'); if (row) go('detail', row.dataset.id); });
  document.addEventListener('click', e => { const p = e.target.dataset?.seven; if (p) { setRange(p, { choice: '7' }); renderers[p === 'trend' ? 'trends' : 'history'](); } });
  $id('historyMore').addEventListener('click', () => { historyShown += 30; renderers.history(); });
  $id('bulkClose').addEventListener('click', () => { stopSelecting(); renderers.history(); });
  $id('historyList').addEventListener('click', e => {
    const row = e.target.closest('.reading');
    if (!row) return;
    const id = row.dataset.id, before = selecting;
    if (e.target.closest('[data-open]')) return go('detail', id);
    selected.has(id) ? selected.delete(id) : selected.add(id);
    selecting = selected.size > 0;
    if (selecting !== before) return renderers.history();
    row.classList.toggle('on', selected.has(id));
    row.querySelector('.pick').setAttribute('aria-pressed', selected.has(id));
    drawBulk();
  });
  const chosen = () => APP.readings.filter(r => selected.has(readingKey(r)));
  $id('bulkDelete').addEventListener('click', async () => { const rows = chosen(); if (await deleteReadings(rows)) { stopSelecting(); renderers.history(); } });
  $id('bulkExport').addEventListener('click', async () => {
    const rows = chosen();
    const values = await ask({
      title: `Export ${plural(rows.length, 'Reading')}`, confirm: 'Export',
      html: '<div class="field"><label for="exKind">File Type</label><select id="exKind"><option value="pdf">PDF Report</option><option value="csv">CSV File</option><option value="backup">Backup File</option></select></div>',
      onConfirm: v => runExport(v.exKind, rows)
    });
    if (values) { stopSelecting(); renderers.history(); }
  });
}

/* ---------- One reading ---------- */

const findReading = id => APP.readings.find(r => readingKey(r) === id);

renderers.detail = id => {
  const r = findReading(id);
  if (!r) return go('history', null, { replace: true });
  const measures = [];
  if (hasBP(r)) measures.push(['bp', 'Blood Pressure', `${r.sys}/${r.dia}`, 'mmHg', bpOf(r)]);
  if (hasGlucose(r)) measures.push(['glucose', `Blood Glucose, ${GLUCOSE_LABELS[r.glucoseCategory]}`, r.glucoseValue, r.glucoseUnit || 'mg/dL', glucoseOf(r)]);
  if (hasPulse(r)) measures.push(['pulse', 'Pulse', r.pulse, 'BPM', pulseOf(r)]);
  const none = v => !v || ['Not applicable', 'None'].includes(v);
  const facts = [['Time', fmtWhen(r.timestamp)], ['Symptoms', wordsFor('symptoms', r)], ['Position', wordsFor('position', r)], ['Arm', r.arm], ['Medicine', wordsFor('medication', r)], ['Meal', wordsFor('meal', r)], ['Activity', wordsFor('activity', r)], ['Food & Drink', wordsFor('intake', r)], ['Note', r.extraNote], ['Changed', r.revisions?.length ? `${plural(r.revisions.length, 'time')}, last on ${fmtDate(r.revisions.at(-1).editedAt)}` : '']].filter(([, v]) => !none(v));
  $id('detailBody').className = 'sections';
  $id('detailBody').innerHTML = measures.map(([key, name, value, unit, s]) => `<section class="card metric hero-${key}"><h2 class="card-title">${icon(METRICS[key].icon)}${esc(name)}${infoButton(METRICS[key].name)}</h2><div class="between"><p class="big"><span>${esc(value)}</span><small>${esc(unit)}</small></p>${pill(s)}</div>${meter(key, r)}${adviceBox(s, r)}</section>`).join('')
    + `<dl class="card facts">${facts.map(([k, v]) => `<div${String(v).length > 26 ? ' class="long"' : ''}><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><div class="actions"><button type="button" class="btn secondary" data-act="edit-reading">${icon('edit')}Edit</button><button type="button" class="btn secondary danger-text" data-act="delete-reading">${icon('trash')}Delete</button></div>`;
};

/* ================================================================== */
/* Trends                                                              */
/* ================================================================== */

let trendTiming = null;
const BAR_COLOR = { good: '#2F9E62', watch: '#E0AE2F', raised: '#EF8A3A', high: '#D64545', severe: '#8A1C14', low: '#6C9CF0', none: '#8793A6' };

/* Chart, then numbers, then ranges. */
function trendCards({ metric, title, unit, rows, chart, statusOf, numbers, what, days, band }) {
  const counts = new Map();
  for (const r of rows) { const s = statusOf(r); counts.set(s.key, { s, n: (counts.get(s.key)?.n || 0) + 1 }); }
  const order = ['good', 'low', 'watch', 'raised', 'high', 'severe', 'none'];
  const bars = [...counts.values()].sort((a, b) => order.indexOf(a.s.tone) - order.indexOf(b.s.tone));
  const recorded = new Set(rows.map(r => dayKey(r.timestamp))).size, need = EXPECTED[what] * days;
  const box = document.createElement('div');
  box.className = 'sections';
  box.innerHTML = `<section class="card chart-card"><h2 class="card-title">${icon(METRICS[metric].icon)}${esc(title)}${infoButton(METRICS[metric].name)}<span class="light" style="margin-left:auto">${esc(unit)}</span></h2><div class="legend">${chart.series.length > 1 ? chart.series.map(s => `<span><i style="--c:${s.color}"></i>${s.name}</span>`).join('') : ''}${band ? `<span><i class="area${chart.low ? ' low' : ''}"></i>${band}</span>` : ''}</div><div data-chart></div></section>
    ${numbers ? `<section class="card stack"><h2 class="card-title">Numbers</h2><dl class="stats"><div><dt>Average</dt><dd>${numbers.average}</dd></div><div><dt>Highest</dt><dd>${numbers.highest}</dd></div><div><dt>Lowest</dt><dd>${numbers.lowest}</dd></div></dl><p class="light">${plural(rows.length, 'Reading')} on ${plural(recorded, 'Day')}${need ? ` · Measurement Score ${Math.min(100, Math.round(rows.length / need * 100))}%` : ''}</p></section>` : ''}
    <section class="card"><h2 class="card-title">Ranges</h2><div class="bars">${bars.map(({ s, n }) => `<div><span>${esc(s.label)}</span><b>${n} of ${rows.length}</b><div class="track"><i style="--w:${n / rows.length * 100}%;--c:${BAR_COLOR[s.tone]}"></i></div></div>`).join('')}</div></section>`;
  $id('trendBody').append(box);
  drawChart(box.querySelector('[data-chart]'), chart);
}

renderers.trends = param => {
  if (param?.metric) {
    setPressed('trendMetric', [param.metric]);
    pageParam = null; history.replaceState({ ...history.state, param: null }, '');
  }
  const metric = pressedValues('trendMetric')[0], { from, to } = rangeOf('trend'), rows = getReadingsInRange(from, to);
  const days = measurementDays(rows, from, to), body = $id('trendBody'), wants = m => metric === m || metric === 'all';
  $id('trendMetric').after($id('trendTiming')); // it stands above the glucose chart, wherever that is
  body.innerHTML = '';
  const show = { bp: rows.filter(hasBP), pulse: rows.filter(hasPulse), glucose: rows.filter(hasGlucose) }, unit = chosenUnit();
  const timingBox = $id('trendTiming');
  timingBox.hidden = !(wants('glucose') && show.glucose.length);
  if (!timingBox.hidden) {
    const inTiming = c => show.glucose.filter(r => r.glucoseCategory === c).length;
    trendTiming ||= [...show.glucose].sort(byNewest)[0].glucoseCategory;
    timingBox.innerHTML = [...GLUCOSE_CATEGORIES.map(c => [c, GLUCOSE_LABELS[c], inTiming(c)]), ['all', 'All Timings', show.glucose.length]]
      .map(([c, name, n]) => `<button type="button" class="chip" data-value="${c}" aria-pressed="${c === trendTiming}">${name} (${n})</button>`).join('');
  }
  if (wants('bp') && show.bp.length) trendCards({ metric: 'bp', what: 'bp', title: 'Blood Pressure', unit: 'mmHg', rows: show.bp, chart: bpChart(show.bp), statusOf: bpOf, numbers: numbersOf('bp', show.bp), days, band: 'Normal' });
  if (wants('glucose') && show.glucose.length) {
    if (metric === 'all') body.append(timingBox);
    const list = trendTiming === 'all' ? show.glucose : show.glucose.filter(r => r.glucoseCategory === trendTiming), name = GLUCOSE_LABELS[trendTiming];
    if (trendTiming === 'all') trendCards({ metric: 'glucose', title: 'All Timings', unit, rows: list, chart: allGlucoseChart(list, unit), statusOf: glucoseOf, days, band: 'Hypoglycemia (Low)' });
    else if (list.length) {
      const chart = glucoseChart(list, trendTiming, unit);
      const topOf = n => trendTiming === 'pre_meal' ? n : unit === 'mg/dL' ? n - 1 : +(n - 0.1).toFixed(1); // the limit itself is already above
      trendCards({ metric: 'glucose', what: trendTiming, title: name, unit, rows: list, chart, statusOf: glucoseOf, numbers: numbersOf('glucose', list, unit), days, band: `${['pre_meal', 'bedtime'].includes(trendTiming) ? 'Target' : 'Normal'} ${chart.bands[0][0]}–${topOf(chart.bands[0][1])}` });
    } else body.insertAdjacentHTML('beforeend', `<div class="card">${emptyState('drop', `No ${name} in These Dates`, 'Choose another timing or more days above.', '<button type="button" class="btn secondary" data-record="glucose">Record Glucose</button>')}</div>`);
  }
  if (wants('pulse') && show.pulse.length) trendCards({ metric: 'pulse', what: 'pulse', title: 'Pulse', unit: 'BPM', rows: show.pulse, chart: pulseChart(show.pulse), statusOf: pulseOf, numbers: numbersOf('pulse', show.pulse), days, band: 'Normal' });
  const listed = metric === 'all' ? rows : show[metric].filter(r => metric !== 'glucose' || trendTiming === 'all' || r.glucoseCategory === trendTiming);
  if (body.children.length && listed.length) {
    body.insertAdjacentHTML('beforeend', `<section class="card rows"><button type="button" class="row list-title" data-see-all><h2 class="row-text">Readings</h2><span class="light">See All</span>${icon('next')}</button>${[...listed].sort(byNewest).slice(0, 5).map(r => readingRow(r, true, true)).join('')}</section>`);
    body.querySelector('[data-see-all]').onclick = () => { setRange('history', { ...dateChoice.trend }); setPressed('historyFilter', [{ pulse: 'bp', all: 'all' }[metric] || metric]); stopSelecting(); go('history'); };
  }
  if (!body.children.length) {
    const m = METRICS[metric], word = m ? m.name : 'Readings';
    body.innerHTML = `<div class="card">${APP.readings.some(m ? m.has : () => true)
      ? emptyState(m?.icon || 'trends', `No ${word} in These Dates`, 'Choose more days above, or record a reading.', seven('trend') || `<button type="button" class="btn primary" data-record="${m ? metric : 'bp'}">Record ${m ? m.name : 'Measurement'}</button>`)
      : emptyState(m?.icon || 'trends', `No ${word} recorded yet`, 'Your chart appears here.', `<button type="button" class="btn primary" data-record="${m ? metric : 'bp'}">Record ${m ? m.name : 'Measurement'}</button>`)}</div>`;
  }
};

/* ================================================================== */
/* Record and edit                                                     */
/* ================================================================== */

const LIMITS = { sys: [50, 300], dia: [20, 200], pulse: [20, 250], 'mg/dL': [10, 1000], 'mmol/L': [0.5, 55] };
/* Which buttons on the form belong to which saved detail. Saved words stay the same as before, so old readings keep working. */
const REC_CHIPS = { symptoms: ['recSymptoms'], position: ['recPos'], arm: ['recArm'], medication: ['recMedKind', 'recMed'], meal: ['recMeal'], activity: ['recAct', 'recLast'], intake: ['recFood', 'recLast'] };
const ACTIVITIES = ['After walking', 'After exercise', 'After climbing stairs', 'After stressful activity', 'Resting', 'Sick'];
const chipIds = [...new Set(Object.values(REC_CHIPS).flat())];
const belongs = (key, id, value) => id !== 'recLast' || (key === 'activity') === ACTIVITIES.includes(value);
const chipsOf = key => REC_CHIPS[key].flatMap(id => $$('button', $id(id)).filter(b => belongs(key, id, b.dataset.value)));
const wordsFor = (key, r) => String(r[key] || '').split(', ').filter(Boolean).map(v => chipsOf(key).find(b => b.dataset.value === v)?.textContent || v).join(', ');
const TIMING_HINTS = { fasting: '8 hours or more without food', pre_meal: 'Just before eating', post_meal: '1 to 2 hours after eating', bedtime: 'Before sleeping', random: 'Any time' };
let editing = null;

function numberIn(id) {
  const raw = val(id).replace(',', '.');
  if (raw === '') return null;
  return /^\d+(\.\d+)?$/.test(raw) ? Number(raw) : NaN;
}
const inLimits = (v, [min, max]) => v >= min && v <= max;
const recMetric = () => (editing ? 'all' : pressedValues('recMetric')[0]);
const recUnit = () => pressedValues('recUnit')[0];

function showMetric() {
  const metric = recMetric();
  $id('recMetric').hidden = !!editing;
  // While editing, the details follow what the reading has: glucose, or BP and pulse.
  const kinds = editing ? Object.keys(METRICS).filter(k => METRICS[k].has(editing)) : [metric];
  for (const part of $$('[data-metric]', $id('recordForm'))) {
    const fits = part.dataset.metric.split(' ');
    if (part.parentElement.id === 'recordForm') part.style.order = editing && fits.some(f => kinds.includes(f)) ? -1 : ''; // what the reading has comes first
    part.hidden = part.parentElement.id === 'recordForm' ? !(metric === 'all' || fits.includes(metric)) : !fits.some(f => kinds.includes(f));
  }
  document.querySelector('[data-optional]').hidden = metric === 'pulse';
  drawPicked();
}

/* The closed groups show what was chosen inside. */
function drawPicked() {
  for (const g of $$('.group', $id('recMoreBox'))) {
    const words = $$('.chip[aria-pressed=true]', g).filter(b => !b.hidden && !b.closest('fieldset').hidden).map(b => b.textContent);
    if (g.querySelector('#recOtherSymptom') && val('recOtherSymptom')) words.push(val('recOtherSymptom'));
    if (g.querySelector('#recNote') && val('recNote')) words.push('Written');
    g.querySelector('.picked').textContent = words.join(', ');
  }
}

function readForm() {
  const metric = recMetric(), use = m => metric === 'all' || metric === m;
  return {
    sys: use('bp') ? numberIn('recSys') : null, dia: use('bp') ? numberIn('recDia') : null,
    pulse: use('bp') || use('pulse') ? numberIn('recPulse') : null,
    glucoseValue: use('glucose') ? numberIn('recGlucose') : null,
    glucoseCategory: use('glucose') ? pressedValues('recTiming')[0] || null : null, glucoseUnit: recUnit()
  };
}

/* Returns the messages for wrong or missing numbers. */
function readingProblems(v) {
  const metric = recMetric(), bad = x => x !== null && Number.isNaN(x);
  const [min, max] = LIMITS[v.glucoseUnit];
  let bp = '', pulse = '', glucose = '';
  const odd = []; // unusual, but possible: the app asks and then saves
  if (v.sys !== null || v.dia !== null || metric === 'bp') {
    if (v.sys === null || v.dia === null) bp = 'Please enter systolic and diastolic.';
    else if (bad(v.sys) || bad(v.dia) || !v.sys || !v.dia) bp = 'Please type a number above 0.';
    else {
      if (!inLimits(v.sys, LIMITS.sys)) odd.push(`Systolic ${v.sys} is unusual. Most are between 50 and 300.`);
      if (!inLimits(v.dia, LIMITS.dia)) odd.push(`Diastolic ${v.dia} is unusual. Most are between 20 and 200.`);
      if (v.sys <= v.dia) odd.push('Systolic is normally higher than diastolic. Did the two numbers change places?');
    }
  }
  if (v.pulse === null ? metric === 'pulse' : bad(v.pulse) || !v.pulse) pulse = v.pulse === null ? 'Please enter your pulse.' : 'Please type a number above 0.';
  else if (v.pulse !== null && !inLimits(v.pulse, LIMITS.pulse)) odd.push(`Pulse ${v.pulse} is unusual. Most are between 20 and 250.`);
  if (v.glucoseValue !== null || metric === 'glucose' || (v.glucoseCategory && metric !== 'all')) {
    if (v.glucoseValue === null) glucose = 'Please enter your glucose number.';
    else if (bad(v.glucoseValue) || !v.glucoseValue || v.glucoseValue > (v.glucoseUnit === 'mmol/L' ? 120 : 2000)) glucose = 'Please check this number.';
    else if (!v.glucoseCategory) glucose = 'Please choose when you measured.';
    if (!glucose && !inLimits(v.glucoseValue, [min, max])) odd.push(`${v.glucoseValue} ${v.glucoseUnit} is unusual. Most are between ${min} and ${max}. Is the unit right?`);
  }
  if (metric === 'all' && !bp && !pulse && !glucose && [v.sys, v.pulse, v.glucoseValue].every(x => x === null)) bp = 'Please enter at least one measurement.';
  return { recBp: bp, recPulse: pulse, recGlucose: glucose, odd };
}

function drawLive() {
  const v = readForm();
  const okBp = v.sys && v.dia && inLimits(v.sys, LIMITS.sys) && inLimits(v.dia, LIMITS.dia) && v.sys > v.dia;
  $id('recTimingHint').textContent = TIMING_HINTS[pressedValues('recTiming')[0]] || 'Choose one.';
  $id('recGlucose').placeholder = recUnit() === 'mmol/L' ? 'Example: 5.6' : 'Example: 100';
  $id('recBpLive').innerHTML = okBp ? pill(MHJHealth.bpStatus(v.sys, v.dia)) : '';
  $id('recPulseLive').innerHTML = v.pulse && inLimits(v.pulse, LIMITS.pulse) ? pill(MHJHealth.pulseStatus(v.pulse)) : '';
  $id('recGlucoseLive').innerHTML = v.glucoseValue && v.glucoseCategory && inLimits(v.glucoseValue, LIMITS[v.glucoseUnit]) ? pill(MHJHealth.glucoseStatus(v.glucoseValue, v.glucoseCategory, v.glucoseUnit)) : '';
}

function expand(button, open) {
  button.setAttribute('aria-expanded', open);
  $id(button.getAttribute('aria-controls')).hidden = !open;
}

function resetRecordForm() {
  $id('recordForm').reset();
  for (const id of [...chipIds, 'recTiming']) setPressed(id, []);
  for (const g of $$('.group', $id('recMoreBox'))) g.open = false;
  for (const id of ['recBp', 'recPulse', 'recGlucose', 'recDate']) setError(id);
  const now = new Date();
  $id('recDate').value = $id('recDate').max = isoDay(now);
  $id('recTime').value = now.toTimeString().slice(0, 8);
  $id('recTimeText').textContent = 'Now';
  $id('recTimeText').dataset.changed = '';
  expand($id('recTimeBtn'), false);
  setPressed('recUnit', [localStorage.getItem('mhj:glucoseUnit') || 'mg/dL']);
  drawLive();
}

/* A half-filled form stays when the person leaves and comes back. */
renderers.record = param => {
  const r = param?.edit ? findReading(param.edit) : null;
  if (r) {
    editing = r;
    resetRecordForm();
    for (const [id, key] of [['recSys', 'sys'], ['recDia', 'dia'], ['recPulse', 'pulse'], ['recGlucose', 'glucoseValue'], ['recNote', 'extraNote']]) $id(id).value = r[key] ?? '';
    setPressed('recUnit', [r.glucoseUnit || 'mg/dL']);
    setPressed('recTiming', [r.glucoseCategory]);
    const extras = [];
    for (const key of Object.keys(REC_CHIPS)) {
      const values = String(r[key] || '').split(', ').filter(Boolean), buttons = chipsOf(key);
      for (const b of buttons) if (values.includes(b.dataset.value)) b.setAttribute('aria-pressed', 'true');
      if (key === 'symptoms') extras.push(...values.filter(v => !buttons.some(b => b.dataset.value === v)));
    }
    $id('recOtherSymptom').value = extras.join(', ');
    const d = new Date(r.timestamp);
    $id('recDate').value = isoDay(d); $id('recTime').value = d.toTimeString().slice(0, 8);
    $id('recTimeText').textContent = fmtWhen(d); $id('recTimeText').dataset.changed = '';
    $id('pageTitle').textContent = 'Edit Reading';
  } else if (editing || !$id('recDate').value || !['recSys', 'recDia', 'recPulse', 'recGlucose', 'recNote'].some(id => val(id))) {
    editing = null;
    resetRecordForm();
  }
  if (param?.metric) setPressed('recMetric', [param.metric]);
  $id('recSave').textContent = editing ? 'Save Changes' : 'Save Reading';
  showMetric();
  drawLive();
  for (const s of $$('.segmented', $id('recordForm'))) moveThumb(s);
};

const partOfDay = d => { const h = d.getHours(); return h >= 6 && h < 12 ? 'Morning' : h >= 12 && h < 17 ? 'Afternoon' : 'Evening'; };

async function saveReading() {
  const values = readForm(), { odd, ...problems } = readingProblems(values);
  if (values.glucoseValue === null) values.glucoseCategory = null;
  let when = editing ? new Date(editing.timestamp) : new Date();
  if ($id('recTimeText').dataset.changed) when = new Date(`${val('recDate')}T${val('recTime') || '00:00'}`);
  const timeProblem = isNaN(when) ? 'Please choose a date.' : when > Date.now() + 60000 ? 'This time is in the future.' : '';
  if (timeProblem) expand($id('recTimeBtn'), true);
  for (const [id, message] of Object.entries(problems)) setError(id, message);
  setError('recDate', timeProblem);
  const first = problems.recBp ? (values.sys ? 'recDia' : 'recSys') : problems.recPulse ? 'recPulse' : problems.recGlucose ? 'recGlucose' : timeProblem ? 'recDate' : null;
  if (first) return $id(first).focus();
  if (odd.length && !await ask({ title: 'Is This Right?', text: odd.join(' '), confirm: 'Yes, Save It', cancel: 'Change It' })) return;

  const other = val('recOtherSymptom');
  const old = editing || {};
  const shown = b => !b.hidden && !b.closest('[hidden]');
  const details = Object.fromEntries(Object.keys(REC_CHIPS).map(key => {
    const buttons = chipsOf(key), chosen = buttons.filter(b => shown(b) && b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.value);
    // Old text that has no button stays.
    const extra = key === 'symptoms' ? (other ? [other] : []) : String(old[key] || '').split(', ').filter(v => v && !buttons.some(b => b.dataset.value === v));
    return [key, [...new Set([...chosen, ...extra])].join(', ')];
  }));
  const reading = { ...old, id: old.id || (editing ? String(old.timestamp) : crypto.randomUUID()), ...values, ...details, extraNote: val('recNote'), timestamp: when.toISOString(), window: partOfDay(when) };
  if (editing) {
    const { sys, dia, pulse, glucoseValue, glucoseCategory, glucoseUnit, timestamp } = old;
    reading.revisions = [...(old.revisions || []), { editedAt: new Date().toISOString(), oldValues: { sys, dia, pulse, glucoseValue, glucoseCategory, glucoseUnit, timestamp } }].map(x => JSON.parse(JSON.stringify(x)));
    const index = APP.readings.findIndex(r => readingKey(r) === readingKey(old));
    if (index < 0) { showToast('This reading was deleted on another device.', 'warning'); return go('history', null, { replace: true }); }
    APP.readings[index] = reading;
  } else APP.readings.push(reading);
  if (values.glucoseValue) localStorage.setItem('mhj:glucoseUnit', values.glucoseUnit);
  saveData();
  sendEmailTemplate(!editing && APP.readings.length === 1 ? 'FIRST_READING' : readingCode(reading, editing ? 'UPDATED' : 'CREATED'), null, { reading });
  const wasEditing = !!editing;
  editing = null;
  resetRecordForm();
  if (wasEditing) { showToast(`${kindOf(reading)} reading changed.`, 'success'); return go('detail', readingKey(reading), { replace: true }); }
  go('result', readingKey(reading), { replace: true });
}

function countUp(el) {
  const target = el.textContent;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const start = performance.now(), numbers = target.split('/').map(Number);
  const frame = now => {
    const t = Math.min(1, (now - start) / 500), ease = 1 - (1 - t) ** 3;
    el.textContent = t === 1 ? target : numbers.map(n => (Number.isInteger(n) ? Math.round(n * ease) : (n * ease).toFixed(1))).join('/');
    if (t < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

renderers.result = id => {
  const r = findReading(id);
  if (!r) return go('home', null, { replace: true });
  const saved = [];
  if (hasBP(r)) saved.push(['Blood Pressure', `${r.sys}/${r.dia}`, 'mmHg', bpOf(r), hasBP]);
  if (hasGlucose(r)) saved.push([`Blood Glucose, ${GLUCOSE_LABELS[r.glucoseCategory]}`, r.glucoseValue, r.glucoseUnit || 'mg/dL', glucoseOf(r), hasGlucose]);
  if (hasPulse(r)) saved.push(['Pulse', r.pulse, 'BPM', pulseOf(r), hasPulse]);
  const today = APP.readings.filter(x => dayKey(x.timestamp) === dayKey(new Date()));
  const count = [['BP', hasBP], ['Glucose', hasGlucose], ['Pulse', hasPulse]].map(([n, test]) => `${n} ${today.filter(test).length}`).join(' · ');
  $id('resultBody').className = 'sections';
  $id('resultBody').innerHTML = `<div class="card saved"><span class="tick"><svg class="stroke" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7"/></svg></span><h2>Reading Saved</h2><svg class="beat" viewBox="0 0 200 34" aria-hidden="true"><path pathLength="1" d="M2 18h58l7-5 7 5h16l8-14 11 26 8-17 6 5h75"/></svg>
    ${saved.map(([name, value, unit, s], i) => `<div class="saved-one${i && name === 'Pulse' ? ' small' : ''}"><small>${esc(name)}</small><p class="big"><span data-count>${esc(value)}</span><small>${esc(unit)}</small></p>${pill(s)}</div>`).join('')}<small>Recorded Today: ${count}</small></div>
    ${saved.some(([, , , s]) => s.advice) ? `<div class="card notes">${saved.map(([name, , , s, has]) => adviceBox(s, has === hasGlucose ? r : null, true, name.split(',')[0])).join('')}</div>` : ''}<div class="stack"><button type="button" class="btn primary" data-go="home">Done</button><button type="button" class="btn quiet" data-go="record">Record Another</button></div>`;
  for (const el of $$('[data-count]', $id('resultBody'))) countUp(el);
};

function setupRecord() {
  $id('recordForm').addEventListener('submit', e => { e.preventDefault(); saveReading(); });
  $id('recMetric').addEventListener('click', e => { if (e.target.dataset.value) { setPressed('recMetric', [e.target.dataset.value]); showMetric(); moveThumb($id('recUnit')); drawLive(); } });
  $id('recUnit').addEventListener('click', e => { if (e.target.dataset.value) { setPressed('recUnit', [e.target.dataset.value]); setError('recGlucose'); drawLive(); } });
  $id('recTiming').addEventListener('click', e => { if (!e.target.dataset.value) return; setPressed('recTiming', [e.target.dataset.value]); setError('recGlucose'); drawLive(); });
  $id('recMoreBox').addEventListener('click', e => setTimeout(() => {
    const b = e.target.closest('.chip');
    if (b) for (const id of ['recAct', 'recLast', 'recFood']) for (const twin of $$('button', $id(id))) if (twin !== b && b.closest('#recAct, #recLast, #recFood') && twin.dataset.value === b.dataset.value) twin.setAttribute('aria-pressed', b.getAttribute('aria-pressed'));
    drawPicked();
  }));
  $id('recMoreBox').addEventListener('input', drawPicked);
  for (const id of ['recSys', 'recDia', 'recPulse', 'recGlucose']) {
    const input = $id(id), group = { recSys: 'recBp', recDia: 'recBp' }[id] || id;
    input.addEventListener('input', () => {
      input.value = input.value.replace(id === 'recGlucose' ? /[^\d.,]/g : /\D/g, '');
      if ($id(group + 'Error').textContent) setError(group);
      drawLive();
      if (input.value.length === 3 && id === 'recSys') $id('recDia').focus();
    });
    input.addEventListener('blur', () => {
      const v = readForm();
      if (id === 'recSys' || input.value === '' || (id === 'recGlucose' && !v.glucoseCategory)) return;
      setError(group, readingProblems(v)[group]);
    });
  }
  $id('recTimeBtn').addEventListener('click', e => expand(e.currentTarget, e.currentTarget.getAttribute('aria-expanded') !== 'true'));
  for (const id of ['recDate', 'recTime']) $id(id).addEventListener('input', () => {
    $id('recTimeText').dataset.changed = '1';
    const d = new Date(`${val('recDate')}T${val('recTime') || '00:00'}`);
    $id('recTimeText').textContent = isNaN(d) ? 'Choose a date' : fmtWhen(d);
    setError('recDate');
  });
}

/* ================================================================== */
/* Profile                                                             */
/* ================================================================== */

// The saved names av1 to av12 never change.
const MHJ_AVATARS = Array.from({ length: 12 }, (_, i) => 'av' + (i + 1));
const MHJ_COLORS = { c1: ['#101A31', '#fff'], c2: ['#FF8308', '#101A31'], c3: ['#1D4ED8', '#fff'], c4: ['#0F766E', '#fff'], c5: ['#6D28D9', '#fff'], c6: ['#BE123C', '#fff'] };
const face = (text, color) => `<span class="face"${color ? ` style="background:${color[0]};color:${color[1]}"` : ''}>${esc(text)}</span>`;
const portrait = id => `<span class="face"><img src="avatars/${id}.webp" alt="" width="96" height="96"></span>`;
const initials = () => (APP.user?.name || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
function avatarHTML() {
  if (APP.avatarType === 'photo' && APP.avatar?.startsWith('data:image')) return `<img src="${esc(APP.avatar)}" alt="">`;
  if (APP.avatarType === 'avatar' && MHJ_AVATARS.includes(APP.avatar)) return portrait(APP.avatar);
  return face(initials(), MHJ_COLORS[APP.avatar]);
}
const PROOF = { primary: ['Primary Email', () => APP.user.emailVerified], recovery: ['Recovery Email', () => APP.user.recoveryEmailVerified] };
/* Orange when verified, grey when not. A tap on the grey sign sends a code. */
const verifySign = kind => { const [name, ok] = PROOF[kind], yes = ok(); return `<button type="button" class="verify${yes ? ' on' : ''}" data-verify="${kind}" aria-label="${name}: ${yes ? 'Verified' : 'Not verified. Tap to verify'}">${icon('verified')}</button>`; };

function ageOf(dob) {
  if (!dob) return '';
  const born = new Date(dob + 'T00:00'), now = new Date();
  const months = (now.getFullYear() - born.getFullYear()) * 12 + now.getMonth() - born.getMonth() - (now.getDate() < born.getDate() ? 1 : 0);
  if (!(months >= 0)) return '';
  return [months >= 12 && plural(Math.floor(months / 12), 'year'), (months % 12 || months < 12) && plural(months % 12, 'month')].filter(Boolean).join(', ');
}

const hasPicture = () => (APP.avatarType === 'photo' && !!APP.avatar) || (APP.avatarType === 'avatar' && MHJ_AVATARS.includes(APP.avatar));
const emergencyOf = u => [u.emergencyContact, u.relation].filter(Boolean).join(', ');
const openGroups = new Set();
const fact = ([k, v, proof]) => `<div><dt>${k}${proof && v ? verifySign(proof) : ''}</dt><dd${v ? '' : ' class="unset"'}>${esc(v || 'Not Added')}</dd></div>`;

renderers.profile = () => {
  const u = APP.user;
  const filled = [hasPicture(), u.name, u.recoveryEmail, u.phone, u.dob, u.gender, u.address, u.emergencyContact, u.bloodGroup, u.notes].filter(Boolean).length;
  $id('avatarBtn').innerHTML = avatarHTML() + icon('camera');
  $id('avatarBtn').style.setProperty('--filled', filled * 10);
  $id('pName').textContent = u.name || '';
  $id('pEmail').textContent = u.email;
  $id('pVerified').innerHTML = verifySign('primary');
  $id('pFilled').textContent = `${filled} of 10 filled`;
  $id('pUserId').textContent = u.uid;
  // [key, title, icon, one line while closed, rows]. A row with two facts shows them side by side.
  const groups = [
    ['contact', 'Contact', 'mail', u.email, [[['Primary Email', u.email, 'primary']], [['Recovery Email', u.recoveryEmail, 'recovery']], [['Phone', u.phone]]]],
    ['personal', 'Personal', 'user', [u.dob && fmtBorn(u.dob), u.gender].filter(Boolean).join(' · '), [[['Full Name', u.name]], [['Date of Birth', u.dob && fmtBorn(u.dob)], ['Age', ageOf(u.dob)]], [['Gender', u.gender]]]],
    ['address', 'Address & Emergency', 'pin', [emergencyOf(u), u.bloodGroup].filter(Boolean).join(' · '), [[['Address', u.address]], [['Emergency Contact', u.emergencyContact], ['Relation', u.relation]], [['Blood Group', u.bloodGroup]]]],
    ['notes', 'Health Notes', 'note', u.notes, [[['Notes', u.notes]]]]
  ];
  $id('pGroups').innerHTML = `<div class="card rows">${groups.map(([key, title, sign, line, rows]) => `<details class="p-group" data-group="${key}"${openGroups.has(key) ? ' open' : ''}><summary class="row">${icon(sign)}<span class="row-text"><b>${esc(title)}</b><small>${esc(line || 'Not Added')}</small></span>${icon('down')}</summary><div class="p-body"><dl class="facts stacked">${rows.map(r => (r.length > 1 ? `<div class="pair">${r.map(fact).join('')}</div>` : fact(r[0]))).join('')}</dl><button type="button" class="btn secondary compact" data-edit="${key}">${icon('edit')}Edit ${esc(title)}</button></div></details>`).join('')}</div>`;
};

async function saveAvatar(avatar, avatarType) {
  const before = hasPicture();
  Object.assign(APP, { avatar, avatarType });
  saveData();
  if (before || hasPicture()) sendEmailTemplate(!before ? 'PHOTO_ADDED' : hasPicture() ? 'PHOTO_CHANGED' : 'PHOTO_REMOVED');
  renderers.profile();
  await userDoc(APP.user.uid).set({ avatar, avatarType }, { merge: true });
  showToast('Picture changed.', 'success');
}

/* Cuts a photo to a small square, so it loads fast. */
async function shrinkPhoto(file) {
  if (!file.type.startsWith('image/')) throw Error('Please choose a photo.');
  const img = new Image(), url = URL.createObjectURL(file);
  try { img.src = url; await img.decode(); } catch { throw Error('This photo cannot be opened. Please choose another one.'); }
  const side = Math.min(img.naturalWidth, img.naturalHeight), canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  canvas.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
  URL.revokeObjectURL(url);
  return canvas.toDataURL('image/jpeg', 0.85);
}

function chooseAvatar() {
  ask({
    title: 'Your Picture', confirm: '', cancel: '',
    html: `<button type="button" class="btn secondary" data-photo>${icon('camera')}Upload a Photo</button><input type="file" id="photoFile" accept="image/*" hidden>
      <h3>Portraits</h3><div class="avatar-grid">${MHJ_AVATARS.map((id, i) => `<button type="button" data-pick="${id}" aria-label="Portrait ${i + 1}" aria-pressed="${APP.avatarType === 'avatar' && APP.avatar === id}">${portrait(id)}</button>`).join('')}</div>
      <h3>Your Initials</h3><div class="avatar-grid six">${Object.entries(MHJ_COLORS).map(([id, c], i) => `<button type="button" data-initials="${id}" aria-label="Initials, colour ${i + 1}" aria-pressed="${!['photo', 'avatar'].includes(APP.avatarType) && APP.avatar === id}">${face(initials(), c)}</button>`).join('')}</div>`,
    setup: d => {
      const save = (button, task) => busy(button, async () => { await task(); d.finish(null); }, 'sheet');
      d.addEventListener('click', e => {
        const pick = e.target.closest('[data-pick]');
        if (pick) save(pick, () => saveAvatar(pick.dataset.pick, 'avatar'));
        const letters = e.target.closest('[data-initials]');
        if (letters) save(letters, () => saveAvatar(letters.dataset.initials, 'initials'));
        if (e.target.closest('[data-photo]')) d.querySelector('#photoFile').click();
      });
      d.querySelector('#photoFile').addEventListener('change', e => e.target.files[0] && save(d.querySelector('[data-photo]'), async () => saveAvatar(await shrinkPhoto(e.target.files[0]), 'photo')));
    }
  });
}

/* ---------- Personal details: four windows, saved by themselves ---------- */

const DETAIL_FIELDS = { editName: 'name', editRecoveryEmail: 'recoveryEmail', editPhone: 'phone', editDob: 'dob', editBlood: 'bloodGroup', editAddress: 'address', editRelation: 'relation', editEmerg: 'emergencyContact', editNotes: 'notes' };
let detailsBefore = null, savingDetails = Promise.resolve();

function drawEmailStates() {
  const u = APP.user, typed = val('editEmail').toLowerCase(), line = kind => `${verifySign(kind)}<span>${PROOF[kind][1]() ? 'Verified' : 'Not verified yet. Tap the grey sign to verify.'}</span>`;
  $id('emailState').innerHTML = (typed && typed !== u.email.toLowerCase() ? '<button type="button" class="btn secondary compact" data-new-email>Change Primary Email</button>' : line('primary')) + (u.pendingEmail ? `<span>Waiting for you to confirm ${esc(u.pendingEmail)}. Open the link we sent there.</span>` : '');
  $id('recoveryState').innerHTML = u.recoveryEmail ? line('recovery') : '';
}

function fillDetails() {
  for (const [id, key] of Object.entries(DETAIL_FIELDS)) {
    const el = $id(id), value = APP.user[key] || '';
    const known = el.tagName !== 'SELECT' || !value || [...el.options].some(o => o.text === value);
    if (!known && id !== 'editRelation') el.add(new Option(value));
    el.value = known || id !== 'editRelation' ? value : 'Other';
    if (id === 'editRelation') $id('editRelationOther').value = known ? '' : value;
    setError(id);
  }
  showOtherRelation();
  $id('editEmail').value = APP.user.email;
  setError('editEmail');
  setPressed('editGender', [APP.user.gender]);
  drawEmailStates();
}
function showOtherRelation() { $id('otherRelationBox').hidden = $id('editRelation').value !== 'Other'; }

function openEdit(group) {
  const d = $id('edit-' + group);
  detailsBefore = { ...APP.user };
  fillDetails();
  drawSaved(d, false);
  d.showModal();
  d.querySelector('.sheet-x').focus();
}

function drawSaved(d, ok) {
  const line = d.querySelector('.save-state');
  line.classList.toggle('ok', ok);
  line.innerHTML = ok ? icon('check') + 'Saved' : 'Changes are saved by themselves.';
}

/* Saves what changed in this window. The tick appears when it is done. */
function saveDetails(d) {
  return savingDetails = savingDetails.then(async () => {
    if (!APP.user) return;
    const inside = id => d.contains($id(id)), changes = {};
    const recovery = val('editRecoveryEmail').toLowerCase();
    const wrong = { editName: val('editName') ? '' : 'Please enter your name.', editRecoveryEmail: emailError(recovery, true) || (recovery && recovery === APP.user.email.toLowerCase() ? 'Please use a different email than your primary email.' : ''), editDob: val('editDob') && (new Date(val('editDob')) > new Date() || val('editDob') < '1900-01-01') ? 'Please check this date.' : '' };
    for (const [id, key] of Object.entries(DETAIL_FIELDS)) {
      if (!inside(id)) continue;
      if (wrong[id]) { setError(id, wrong[id]); continue; }
      const value = key === 'recoveryEmail' ? recovery : key === 'relation' && val(id) === 'Other' ? val('editRelationOther') || 'Other' : val(id);
      if (value !== (APP.user[key] || '')) changes[key] = value;
    }
    if (inside('editGender')) { const gender = pressedValues('editGender')[0] || ''; if (gender !== (APP.user.gender || '')) changes.gender = gender; }
    if (!Object.keys(changes).length) return;
    if ('recoveryEmail' in changes) changes.recoveryEmailVerified = false;
    const user = APP.user;
    Object.assign(user, changes);
    saveData();
    drawEmailStates();
    userDoc(user.uid).set(changes, { merge: true }).catch(e => { console.error('Profile:', e); showToast(plainError(e), 'error'); });
    drawSaved(d, true);
  }).catch(e => { console.error('Profile:', e); showToast(plainError(e), 'error'); });
}

/* When the window closes: one exact message for one change, or one message with the whole list. */
const DETAIL_CODES = [['NAME', 'Name', u => u.name], ['PHONE', 'Phone Number', u => u.phone], ['BIRTH_DATE', 'Date of Birth', u => u.dob && fmtBorn(u.dob)], ['GENDER', 'Gender', u => u.gender], ['ADDRESS', 'Address', u => u.address], ['EMERGENCY_CONTACT', 'Emergency Contact', emergencyOf], ['BLOOD_GROUP', 'Blood Group', u => u.bloodGroup], ['HEALTH_NOTES', 'Health Notes', u => u.notes]];
function sendDetailMessages(before, after) {
  const action = (a, b) => (!a ? 'ADDED' : !b ? 'REMOVED' : 'CHANGED');
  const list = DETAIL_CODES.map(([code, name, get]) => ({ code, name, old: get(before) || '', now: get(after) || '' })).filter(x => x.old !== x.now);
  if (list.length === 1) { const [x] = list; sendEmailTemplate(x.code === 'NAME' ? 'NAME_CHANGED' : `${x.code}_${action(x.old, x.now)}`, null, { oldValue: x.old, newValue: x.now }); }
  else if (list.length) sendEmailTemplate('PROFILE_UPDATED', null, { detailChanges: list.map(x => ({ name: x.name, action: { ADDED: 'Added', CHANGED: 'Changed', REMOVED: 'Removed' }[action(x.old, x.now)], old: x.old, now: x.now })) });
  const a = before.recoveryEmail || '', b = after.recoveryEmail || '';
  if (a !== b) sendEmailTemplate('RECOVERY_EMAIL_' + action(a, b), null, { oldEmail: a, newEmail: b });
}

async function closeEdit(d) {
  if (!d.open || d.classList.contains('closing')) return;
  await saveDetails(d);
  // A wrong field is shown once. Closing a second time leaves the old value.
  const bad = d.querySelector('[aria-invalid=true]');
  if (bad && !d.dataset.warned) { d.dataset.warned = '1'; return bad.focus(); }
  delete d.dataset.warned;
  const before = detailsBefore;
  detailsBefore = null;
  closeSheet(d);
  if (before && APP.user) sendDetailMessages(before, { ...APP.user });
  if (APP.currentScreen === 'profile') renderers.profile();
}

async function changePrimaryEmail(button) {
  const email = val('editEmail').toLowerCase();
  if (!setError('editEmail', emailError(email))) return;
  const done = await ask({
    title: 'Change Primary Email', text: `We send a link to ${email}. Your email changes after you open it.`, confirm: 'Send Link', html: passwordField('askPassword', 'Your Password'),
    onConfirm: async v => {
      const current = await confirmPassword(v.askPassword);
      await current.verifyBeforeUpdateEmail(email);
      await userDoc(current.uid).set({ pendingEmail: email }, { merge: true });
      APP.user.pendingEmail = email;
    }
  });
  if (!done) return;
  $id('editEmail').value = APP.user.email;
  drawEmailStates();
  showToast(`Open the link we sent to ${email}.`, 'success');
}

/* The sign next to an email. */
async function onVerifySign(kind) {
  const [name, ok] = PROOF[kind], email = kind === 'primary' ? APP.user.email : APP.user.recoveryEmail;
  if (ok()) return showToast(`Your ${name} is verified.`, 'success');
  const d = document.querySelector('.edit-form')?.closest('dialog[open]') || $$('dialog[open]').find(x => x.id.startsWith('edit-'));
  if (d) await closeEdit(d);
  if (await ask({ title: `Verify ${name}`, text: `We send a 6-digit code to ${email}.`, confirm: 'Send Code', cancel: 'Not Now' })) verifyEmail(kind);
}

function verifyEmail(kind, button) {
  const primary = kind === 'primary', email = primary ? APP.user.email : APP.user.recoveryEmail;
  busy(button, () => startCode({
    email, name: APP.user.name, purpose: primary ? 'verify-primary' : 'verify-recovery', onTicket: async () => {
      const change = primary ? { emailVerified: true } : { recoveryEmailVerified: true };
      await userDoc(APP.user.uid).set(change, { merge: true });
      Object.assign(APP.user, change);
      saveData();
      sendEmailTemplate(primary ? 'PRIMARY_EMAIL_VERIFIED' : 'RECOVERY_EMAIL_VERIFIED', null, { email });
      go('profile', null, { replace: true });
      showToast(`${PROOF[kind][0]} verified.`, 'success');
    }
  }));
}

/* ---------- Security ---------- */

renderers.security = () => {
  const on = hasPin(APP.user.uid);
  setSwitch('pinSwitch', on);
  $id('pinSwitchHelp').textContent = on ? 'On for this phone.' : 'Off. After 1 hour the app asks for your password.';
  $id('changePinBtn').hidden = !on;
  fingerPossible().then(can => { $id('fingerRow').hidden = !can; if (APP.user) setSwitch('fingerSwitch', hasFinger(APP.user.uid)); });
  drawBackupCode();
};

/* The server keeps only a fingerprint of the code. This phone keeps the code itself,
   locked with the account password, so it can be viewed and downloaded again. */
const codeKey = uid => 'mhj:backupCode:' + uid;
const toB64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), fromB64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function passwordKey(password, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 310000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const codeHash = async code => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${APP.user.uid}:${code.replace(/-/g, '')}`)))].map(b => b.toString(16).padStart(2, '0')).join('');
async function keepCode(code, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await passwordKey(password, salt), new TextEncoder().encode(code));
  localStorage.setItem(codeKey(APP.user.uid), JSON.stringify({ hash: await codeHash(code), salt: toB64(salt), iv: toB64(iv), data: toB64(data) }));
}
const keptCode = () => { try { return JSON.parse(localStorage.getItem(codeKey(APP.user.uid))); } catch { return null; } };
async function openCode(password) {
  const k = keptCode();
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(k.iv) }, await passwordKey(password, fromB64(k.salt)), fromB64(k.data))); }
  catch { throw Error('Your password changed after this code was made, so it cannot be shown. Please make a new code.'); }
}

let backupInfo = null;
async function drawBackupCode() {
  const box = $id('backupState'), uid = APP.user.uid;
  box.className = '';
  box.innerHTML = waiting('Checking');
  $id('codeActions').hidden = true;
  $id('makeCodeBtn').hidden = true;
  try { backupInfo = (await userDoc(uid).collection('backupCodes').doc('current').get()).data() || null; }
  catch { box.className = 'code-state'; box.textContent = 'This could not load. Check your internet and open this page again.'; return; }
  if (APP.user?.uid !== uid) return;
  const c = backupInfo, ready = c && !c.used, here = ready && keptCode()?.hash === c.hash;
  box.className = 'code-state ' + (ready ? 'ready' : c ? 'used' : 'missing');
  box.innerHTML = `${icon(ready ? 'verified' : 'key')}<div><b>${ready ? 'Your Backup Code Is Ready' : c ? 'Your Backup Code Was Used' : 'You Have No Backup Code Yet'}</b><small>${ready ? `${c.createdAt ? `Made on ${fmtDate(c.createdAt)}. ` : ''}${here ? 'It works once.' : 'It cannot be shown on this phone, because it was made on another phone or in an older version. Your saved copy still works.'}` : 'Make a new one, so you can always get back in.'}</small></div>`;
  $id('codeActions').hidden = !here;
  $id('makeCodeBtn').hidden = false;
  $id('makeCodeBtn').className = 'btn ' + (ready ? 'secondary' : 'primary');
  $id('makeCodeBtn').textContent = ready ? 'Make a New Code' : 'Make a Backup Code';
}

const downloadCode = code => localDownload(`My Health Journal backup code\n${code}\nAccount: ${APP.user.email}\nMade: ${fmtDate(backupInfo?.createdAt || new Date())}\nIt works once. Keep it private.`, 'MHJ_backup_code.txt', 'text/plain');

async function askForCode(title, text, confirm, task) {
  let code = null;
  await ask({ title, text, confirm, html: passwordField('askPassword', 'Your Password'), onConfirm: async v => {
    if (!v.askPassword) throw Error('Please enter your password.');
    await confirmPassword(v.askPassword);
    code = await task(v.askPassword);
  } });
  return code;
}

const showCode = (code, isNew) => ask({
  title: isNew ? 'Your New Backup Code' : 'Your Backup Code', text: isNew ? 'Save it somewhere outside this phone too, such as on paper.' : 'It works once. Keep it private.', confirm: 'Done', cancel: '',
  html: `<p class="code">${esc(code)}</p><div class="actions"><button type="button" class="btn secondary" data-copy>${icon('copy')}Copy</button><button type="button" class="btn secondary" data-save>${icon('download')}Download</button></div>`,
  setup: d => {
    d.querySelector('[data-copy]').onclick = () => copyText(code, 'Code copied.');
    d.querySelector('[data-save]').onclick = () => downloadCode(code);
  }
});

/* Sets a first PIN, changes it, or turns it back on. */
async function setPin(isChange) {
  const done = await ask({
    title: isChange ? 'Change PIN' : 'Set a PIN', text: 'This PIN works on this phone only.', confirm: 'Save PIN',
    html: passwordField('askPassword', 'Your Password') + pinField('askPin', 'New 5-Digit PIN') + pinField('askPin2', 'New 5-Digit PIN Again'),
    onConfirm: async v => {
      if (pinError(v.askPin)) throw Error(pinError(v.askPin));
      if (v.askPin !== v.askPin2) throw Error('The two PINs are not the same.');
      const current = await confirmPassword(v.askPassword);
      await storePin(current.uid, v.askPin);
      markUnlocked(current.uid);
    }
  });
  if (!done) return;
  const hadPin = localStorage.getItem('mhj:hadPin:' + APP.user.uid);
  localStorage.setItem('mhj:hadPin:' + APP.user.uid, '1');
  sendEmailTemplate(isChange ? 'PIN_CHANGE_CONFIRMATION' : hadPin ? 'PIN_ENABLED_TOGGLE_TURNED_ON' : 'PIN_SET');
  showToast(isChange ? 'Your new PIN is saved.' : 'Your PIN is on.', 'success');
  renderers[APP.currentScreen]?.(pageParam);
}

async function makeBackupCode() {
  const replacing = backupInfo && !backupInfo.used;
  const code = await askForCode(replacing ? 'Make a New Code?' : 'Make a Backup Code', replacing ? 'Your old backup code stops working.' : 'It opens your account if you cannot get emails.', 'Make Code', async password => {
    const made = (await mhjApi('generateCode', { tz: timeZone() })).code;
    // The new code already counts. If this phone cannot keep it, it must still be shown.
    await keepCode(made, password).catch(e => console.error('Backup code:', e));
    return made;
  });
  if (!code) return;
  await drawBackupCode();
  await showCode(code, true);
}
async function viewBackupCode() {
  const code = await askForCode('View Your Backup Code', 'Enter your password to see it.', 'Show Code', openCode);
  if (code) await showCode(code, false);
}
async function saveBackupCode() {
  const code = await askForCode('Download Your Backup Code', 'Enter your password to save it as a file.', 'Download', openCode);
  if (code) { downloadCode(code); showToast('Backup code downloaded.', 'success'); }
}

function setupProfile() {
  $id('pGroups').addEventListener('toggle', e => { const g = e.target.dataset?.group; if (g) e.target.open ? openGroups.add(g) : openGroups.delete(g); }, true);
  $id('avatarBtn').addEventListener('click', chooseAvatar);
  $id('logoutBtn').addEventListener('click', async () => {
    const waiting = pendingReadings.size && !navigator.onLine;
    if (!await ask({ title: 'Log Out?', text: waiting ? 'You are offline. Some readings are only on this phone and sync after your next login here.' : canOpenQuick(APP.user.uid) ? `Your ${hasPin(APP.user.uid) ? 'PIN' : 'fingerprint'} or password opens the app again.` : 'You need your password to log in again.', confirm: 'Log Out' })) return;
    busy($id('logoutBtn'), async () => { await logoutUser({ quick: true }); mhjWatchBell(); go('login', null, { replace: true }); openEntry(); });
  });
  for (const d of $$('dialog[id^=edit-]')) {
    wireSheet(d, () => closeEdit(d));
    d.querySelector('[data-close]').addEventListener('click', () => closeEdit(d));
    d.querySelector('form').addEventListener('submit', e => { e.preventDefault(); closeEdit(d); });
    d.addEventListener('change', e => { if (e.target.id !== 'editEmail') saveDetails(d); });
    let pause;
    for (const box of $$('textarea', d)) box.addEventListener('input', () => { clearTimeout(pause); pause = setTimeout(() => saveDetails(d), 900); });
  }
  $id('editGender').addEventListener('click', () => setTimeout(() => saveDetails($id('edit-personal'))));
  $id('editEmail').addEventListener('input', drawEmailStates);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-verify], [data-edit], [data-new-email], [data-info]');
    if (!b) return;
    if (b.closest('summary')) e.preventDefault();
    if (b.dataset.info) showInfo(b.dataset.info);
    else if (b.dataset.verify) onVerifySign(b.dataset.verify);
    else if (b.dataset.edit) openEdit(b.dataset.edit);
    else changePrimaryEmail(b);
  });
  $id('editRelation').addEventListener('change', () => { showOtherRelation(); if (val('editRelation') === 'Other') $id('editRelationOther').focus(); });
  $id('fingerSwitch').addEventListener('click', e => busy(e.currentTarget, async () => {
    const uid = APP.user.uid;
    if (hasFinger(uid)) { removeFinger(uid); sendEmailTemplate('FINGERPRINT_OFF'); showToast('Fingerprint is off.'); }
    else if (await ask({ title: 'Open with Fingerprint', text: 'Enter your password once. Then your phone asks for your fingerprint.', confirm: 'Continue', html: passwordField('askPassword', 'Your Password'), onConfirm: async v => { if (!v.askPassword) throw Error('Please enter your password.'); await confirmPassword(v.askPassword); await addFinger(); } })) { sendEmailTemplate('FINGERPRINT_ON'); showToast('Your fingerprint now opens the app.', 'success'); }
    renderers.security();
  }));
  $id('copyId').addEventListener('click', () => copyText(APP.user.uid, 'User ID copied.'));
  $id('pinSwitch').addEventListener('click', async () => {
    if (!hasPin(APP.user.uid)) return setPin(false);
    if (!await ask({ title: 'Turn Off the PIN?', text: 'After 1 hour the app will ask for your password.', confirm: 'Turn Off' })) return;
    localStorage.removeItem(pinKey(APP.user.uid));
    localStorage.setItem('mhj:hadPin:' + APP.user.uid, '1');
    sendEmailTemplate('PIN_DISABLED_TOGGLE_TURNED_OFF');
    renderers.security();
  });
  $id('changePinBtn').addEventListener('click', () => setPin(true));
  $id('passwordForm').addEventListener('submit', e => {
    e.preventDefault();
    const old = $id('oldPassword').value, next = $id('secPassword').value;
    if (!checkFields([['oldPassword', old ? '' : 'Please enter your current password.'], ['secPassword', passwordError(next) || (old === next ? 'Please choose a different password.' : '')]])) return;
    busy(e.submitter, async () => { const code = keptCode() ? await openCode(old).catch(() => null) : null; await changePassword(old, next); if (code) await keepCode(code, next).catch(console.error); e.target.reset(); drawChecklist('secPassword', 'secChecklist'); mhjKeys.hide(); $id('passwordBox').open = false; showToast('Your password is changed.', 'success'); }, 'oldPassword');
  });
  $id('makeCodeBtn').addEventListener('click', makeBackupCode);
  $id('viewCodeBtn').addEventListener('click', viewBackupCode);
  $id('saveCodeBtn').addEventListener('click', saveBackupCode);
}

/* ================================================================== */
/* Emails, backup, records, activity                                   */
/* ================================================================== */

const EMAIL_SETTINGS = { readingReminder: false, dailySummary: true, weeklySummary: false, fortnightlySummary: false, monthlySummary: false };
renderers.emails = () => { for (const [key, standard] of Object.entries(EMAIL_SETTINGS)) setSwitch(key, APP.settings[key] ?? standard); };

/* Google's sign-in script loads only when a page needs it. */
let googleScript;
function loadGoogle() {
  return googleScript ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = resolve;
    s.onerror = () => { googleScript = null; reject(Error('Google could not load. Check your internet and try again.')); };
    document.head.append(s);
  });
}

function drawDrive() {
  const connected = isDriveConnected(), last = APP.settings.lastAutoBackup;
  $id('driveState').innerHTML = (connected ? `<span class="pill tone-good">Connected</span><span>${esc(APP.googleConnectedEmail || '')}</span>` : '<span class="pill tone-none">Not Connected</span>') + (last ? `<span>Last Backup: ${fmtWhen(last)}</span>` : '');
  $id('driveBtn').textContent = connected ? 'Disconnect Google Drive' : 'Connect Google Drive';
  $id('backupNowBtn').hidden = !connected;
  setSwitch('autoBackup', APP.settings.autoBackup);
  $id('autoBackupHelp').textContent = APP.settings.autoBackup && !connected ? 'Connect Google Drive again: Google ends the connection after 1 hour.' : 'Runs while the app is open and Google Drive is connected.';
  $id('backupEvery').hidden = !APP.settings.autoBackup;
  const every = String(backupDays(APP.settings.autoBackupInterval)), select = $id('autoBackupInterval'), listed = [...select.options].some(o => o.value === every);
  select.value = listed ? every : 'custom';
  if (!listed) $id('customDays').value = every;
  $id('customDaysBox').hidden = listed;
  setError('customDays');
}
renderers.backup = () => { drawDrive(); loadGoogle().catch(() => {}); };

async function connectDrive() {
  await loadGoogle();
  const before = localStorage.getItem('mhj:driveEmail:' + APP.user.uid);
  if (!await signInToGoogle()) return false;
  const email = APP.googleConnectedEmail || '';
  // Google asks again every hour. Only a new connection is worth an email.
  if (email !== before) { localStorage.setItem('mhj:driveEmail:' + APP.user.uid, email); sendEmailTemplate(before ? 'GOOGLE_DRIVE_ACCOUNT_CHANGED' : 'GOOGLE_DRIVE_CONNECTED', null, { driveEmail: email, oldEmail: before || '' }); }
  return true;
}

async function runExport(kind, rows, from, to) {
  if (!rows.length) throw Error('There are no readings in these dates.');
  if (kind === 'csv') return exportCSV(rows);
  if (kind === 'backup') return exportBackup(rows);
  if (!window.mhjBuildReport) await new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `report.js?v=${APP_VERSION}`; s.onload = resolve; s.onerror = () => reject(Error('The report could not load. Check your internet and try again.'));
    document.head.append(s);
  });
  const savedTo = await downloadFile(await mhjBuildReport(rows, from, to), 'application/pdf', 'REPORT', 'pdf');
  sendEmailTemplate('PDF_READY', null, { exportType: 'PDF Report', savedTo });
}

const EXPORT_TITLES = { pdf: 'PDF Report', csv: 'CSV File', backup: 'Backup File' };
function askExport(kind) {
  if (!APP.readings.length) return showToast('Record a reading first.', 'warning');
  if (kind === 'backup') return busy(document.querySelector('[data-export=backup]'), () => runExport('backup', APP.readings));
  let choice = '30';
  const today = isoDay(new Date()), first = isoDay(new Date([...APP.readings].sort(byNewest).at(-1).timestamp));
  ask({
    title: EXPORT_TITLES[kind], confirm: 'Make File',
    html: `<fieldset class="chips" id="exRange"><legend>Which Dates?</legend>${[['7', '7 Days'], ['30', '30 Days'], ['90', '90 Days'], ['all', 'Everything'], ['custom', 'Custom Dates']].map(([v, t]) => `<button type="button" class="chip" data-value="${v}" aria-pressed="${v === choice}">${t}</button>`).join('')}</fieldset>
      <div class="two" id="exCustom" hidden><div class="field"><label for="exFrom">From</label><input id="exFrom" type="date" max="${today}" value="${isoDay(daysAgo(29))}"></div><div class="field"><label for="exTo">To</label><input id="exTo" type="date" max="${today}" value="${today}"></div></div>`,
    setup: d => d.querySelector('#exRange').addEventListener('click', e => {
      if (!e.target.dataset.value) return;
      choice = e.target.dataset.value;
      setPressed('exRange', [choice]);
      $id('exCustom').hidden = choice !== 'custom';
    }),
    onConfirm: v => {
      const from = choice === 'all' ? first : choice === 'custom' ? v.exFrom : isoDay(daysAgo(Number(choice) - 1)), to = choice === 'custom' ? v.exTo : today;
      if (!from || !to || from > to) throw Error('Please check the two dates.');
      return runExport(kind, getReadingsInRange(from, to), from, to);
    }
  });
}

function setupBackup() {
  for (const key of Object.keys(EMAIL_SETTINGS)) $id(key).addEventListener('click', () => {
    APP.settings[key] = !(APP.settings[key] ?? EMAIL_SETTINGS[key]);
    setSwitch(key, APP.settings[key]);
    saveData();
  });
  $id('view-backup').addEventListener('click', e => { const b = e.target.closest('[data-export]'); if (b) askExport(b.dataset.export); });
  $id('importBtn').addEventListener('click', () => $id('importFile').click());
  $id('importFile').addEventListener('change', e => {
    const file = e.target.files[0];
    if (file) busy($id('importBtn'), async () => {
      const backup = await readBackupFile(file);
      if (!backup.readings.length) throw Error('This backup has no readings.');
      if (!await ask({ title: 'Import This Backup?', text: `It has ${plural(backup.readings.length, 'reading')}. Your current readings stay.`, confirm: 'Import' })) return;
      showToast(`${plural(importReadings(backup), 'new reading')} added.`, 'success');
    }).finally(() => { e.target.value = ''; });
  });
  $id('driveBtn').addEventListener('click', e => busy(e.currentTarget, async () => { isDriveConnected() ? (sendEmailTemplate('GOOGLE_DRIVE_DISCONNECTED', null, { driveEmail: APP.googleConnectedEmail || localStorage.getItem('mhj:driveEmail:' + APP.user.uid) || '' }), localStorage.removeItem('mhj:driveEmail:' + APP.user.uid), disconnectGoogle(), showToast('Google Drive is disconnected.')) : await connectDrive(); drawDrive(); }));
  $id('backupNowBtn').addEventListener('click', e => busy(e.currentTarget, async () => { await backupToDrive(); drawDrive(); }));
  const everyText = () => { const n = backupDays(APP.settings.autoBackupInterval); return n === 1 ? 'Every day' : `Every ${n} days`; };
  $id('autoBackup').addEventListener('click', e => busy(e.currentTarget, async () => {
    if (APP.settings.autoBackup) { APP.settings.autoBackup = false; sendEmailTemplate('AUTO_BACKUP_DISABLED'); }
    else {
      if (!isDriveConnected() && !await connectDrive()) return;
      APP.settings.autoBackup = true;
      drawDrive();
      sendEmailTemplate('AUTO_BACKUP_ENABLED', null, { backupInterval: everyText() });
      checkAutoBackup().then(drawDrive);
    }
    saveData();
    drawDrive();
  }));
  const saveEvery = days => {
    const oldInterval = everyText();
    APP.settings.autoBackupInterval = days;
    if (everyText() === oldInterval) return;
    saveData();
    sendEmailTemplate('AUTO_BACKUP_SCHEDULE_CHANGED', null, { oldInterval, newInterval: everyText() });
    showToast(`Backup runs ${everyText().toLowerCase()}.`, 'success');
  };
  $id('autoBackupInterval').addEventListener('change', e => {
    const custom = e.target.value === 'custom';
    $id('customDaysBox').hidden = !custom;
    setError('customDays');
    if (custom) { $id('customDays').value = backupDays(APP.settings.autoBackupInterval); $id('customDays').select(); }
    else saveEvery(Number(e.target.value));
  });
  let wait;
  const useDays = n => {
    if (!setError('customDays', Number.isInteger(n) && n >= 1 && n <= 3650 ? '' : 'Please enter a whole number from 1 to 3650.')) return;
    $id('customDays').value = n;
    clearTimeout(wait); wait = setTimeout(() => saveEvery(n), 900);
  };
  $id('daysLess').addEventListener('click', () => useDays(Math.max(1, Number(val('customDays')) - 1)));
  $id('daysMore').addEventListener('click', () => useDays(Math.min(3650, Number(val('customDays')) + 1)));
  $id('customDays').addEventListener('change', () => useDays(Number(val('customDays'))));
}

/* ---------- Medical records ---------- */

const recordsRef = () => userDoc(APP.user.uid).collection('medicalRecords');
async function loadMedicalRecords() {
  try { APP.medicalRecords = (await recordsRef().orderBy('uploadedAt', 'desc').get()).docs.map(d => ({ id: d.id, ...d.data() })); }
  catch (e) { console.error('Medical records:', e); }
  if (APP.currentScreen === 'records') drawRecords();
}
function drawRecords() {
  const list = APP.medicalRecords;
  $id('recordsList').innerHTML = !list.length ? emptyState('file', 'No Medical Records added yet', 'Add a prescription or a test report as a PDF file.')
    : `<div class="card">${list.map(r => `<div class="item"><span class="row-icon">${icon('file')}</span><div><b>${esc(r.title || r.fileName)}</b><small>${fmtDate(r.uploadedAt)} · ${Math.max(1, Math.round((r.size || 0) / 1024))} KB</small></div>${r.userFileId || r.driveFileId ? `<a class="btn quiet compact" href="https://drive.google.com/file/d/${esc(r.userFileId || r.driveFileId)}/view" target="_blank" rel="noopener">Open</a>` : ''}<button type="button" class="icon-btn" data-remove="${esc(r.id)}" aria-label="Remove ${esc(r.title || r.fileName)}">${icon('trash')}</button></div>`).join('')}</div>`;
}
renderers.records = () => { drawRecords(); loadGoogle().catch(() => {}); };

function setupRecords() {
  $id('addRecordBtn').addEventListener('click', e => busy(e.currentTarget, async () => { if (isDriveConnected() || await connectDrive()) $id('recordFile').click(); }));
  $id('recordFile').addEventListener('change', e => {
    const file = e.target.files[0];
    if (file) busy($id('addRecordBtn'), async () => {
      if (file.type !== 'application/pdf') throw Error('Please choose a PDF file.');
      if (file.size > 10 * 1024 * 1024) throw Error('This file is larger than 10 MB.');
      showToast('Uploading…');
      const result = await uploadMedicalRecord(file, file.name);
      const record = { title: file.name.replace(/\.pdf$/i, ''), fileName: file.name, size: file.size, mimeType: file.type, driveFileId: result.userFileId || result.adminFileId || null, adminFileId: result.adminFileId || null, userFileId: result.userFileId || null, uploadedAt: new Date().toISOString() };
      const ref = await recordsRef().add(record);
      APP.medicalRecords.unshift({ id: ref.id, ...record });
      drawRecords();
      showToast('Medical record added.', 'success');
      sendEmailTemplate(APP.medicalRecords.length === 1 ? 'FIRST_MEDICAL_RECORD_ADDED' : 'MEDICAL_RECORD_ADDED', null, { recordTitle: file.name, recordSize: `${Math.max(1, Math.round(file.size / 1024))} KB`, recordUploadedAt: record.uploadedAt, savedTo: result.userDrive ? 'your Google Drive' : 'the Administrator\u2019s Google Drive' });
    }).finally(() => { e.target.value = ''; });
  });
  $id('recordsList').addEventListener('click', e => {
    const id = e.target.closest('[data-remove]')?.dataset.remove;
    if (!id) return;
    const { id: _, ...record } = APP.medicalRecords.find(r => r.id === id), ref = recordsRef().doc(id);
    APP.medicalRecords = APP.medicalRecords.filter(r => r.id !== id);
    drawRecords();
    ref.delete().catch(err => showToast(plainError(err), 'error'));
    undoable('Removed from the list. The file stays in Google Drive.',
      () => { ref.set(record).then(loadMedicalRecords); },
      () => sendEmailTemplate('MEDICAL_RECORD_REMOVED', null, { recordTitle: record.title, recordRemovedAt: new Date().toISOString() }));
  });
}

/* ---------- Activity ---------- */

renderers.activity = () => {
  const list = APP.emailLogs.slice(0, 50);
  $id('retryUploads').hidden = !failedExports.size;
  $id('activityList').innerHTML = !list.length ? emptyState('list', 'Nothing Here Yet', 'Every email we send for your account is listed here.')
    : `<div class="card">${list.map(l => `<div class="item"><div><b>${esc(EMAIL_TEMPLATES[l.template] || l.template)}</b><small>${fmtWhen(l.timestamp)}</small></div><span class="pill tone-${l.success ? 'good' : 'high'}">${l.success ? 'Sent' : 'Not Sent'}</span></div>`).join('')}</div>`;
};

/* ---------- Delete ---------- */

const saveFirst = `<label class="check-line"><input type="checkbox" id="askBackup" checked>First save a backup file on this phone</label>`;
async function backupFirst(wanted) {
  if (!wanted || !APP.readings.length) return 'No backup';
  localDownload(JSON.stringify(buildBackupData(), null, 2), fileName('DATA', 'json'), 'application/json');
  return 'Saved a backup file first';
}

function setupDanger() {
  $id('clearDeviceBtn').addEventListener('click', async () => {
    if (await ask({ title: 'Remove from This Phone?', text: 'Your readings stay safe in your account. You are logged out here.', confirm: 'Remove', onConfirm: clearThisDevice })) {
      mhjWatchBell(); $id('loginEmail').value = ''; openEntry(); showToast('Your data was removed from this phone.', 'success');
    }
  });
  $id('clearJournalBtn').addEventListener('click', async () => {
    if (await ask({
      title: 'Delete All Readings?', text: `${plural(APP.readings.length, 'reading')} will be deleted for good.`, danger: true, confirm: 'Delete Readings', cancel: 'Keep Readings',
      html: saveFirst + '<div class="field"><label for="askWord">Type DELETE to Confirm</label><input id="askWord" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>',
      onConfirm: async v => { if (v.askWord.toUpperCase() !== 'DELETE') throw Error('Please type DELETE.'); await clearJournal(await backupFirst(v.askBackup)); }
    })) { go('home'); showToast('All readings were deleted.', 'success'); }
  });
  $id('deleteAccountBtn').addEventListener('click', async () => {
    if (await ask({
      title: 'Delete Your Account?', text: 'Your profile and all readings are deleted for good. Files in Google Drive stay.', danger: true, confirm: 'Delete Account', cancel: 'Keep Account',
      html: saveFirst + passwordField('askPassword', 'Your Password'),
      onConfirm: async v => { if (!v.askPassword) throw Error('Please enter your password.'); await deleteAccount(v.askPassword, await backupFirst(v.askBackup)); }
    })) { mhjWatchBell(); $id('loginEmail').value = ''; openEntry(); showToast('Your account was deleted.', 'success'); }
  });
}

/* ================================================================== */
/* About, ranges, email list                                           */
/* ================================================================== */

renderers.notifications = () => mhjOpenFeed();
renderers.about = async () => {
  $id('aboutVersion').textContent = APP_VERSION;
  $id('aboutYear').textContent = new Date().getFullYear();
  await loadText('about');
  for (const box of $$('[data-ranges]:empty', $id('view-about'))) box.innerHTML = rangesHTML();
};

renderers.ranges = () => { $id('rangesBody').innerHTML ||= rangesHTML(); };

function rangesHTML() {
  const { TABLES, SOURCES } = MHJHealth;
  // "100 to < 126" reads as "100 to 125", and "5.56 to < 7.00" as "5.6 to 6.9".
  const plain = rows => rows.map(([label, tone, ...cells]) => [label, tone, ...cells.map((c, i) => c
    .replace(/< (\d[\d.]*)/, (_, n) => (i ? (n - 0.1).toFixed(1) : n - 1))
    .replace(/\d+\.\d\d/g, n => (+n).toFixed(1)))]);
  // One look for all: a thin colour line, the name, the numbers.
  const table = (rows, head) => `<table class="range-table"><thead><tr><th>Range</th>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(([label, tone, ...cells]) => `<tr><th scope="row" style="--c:${BAR_COLOR[tone]}">${label.replace(' (', '<small>(').replace(')', ')</small>')}</th>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const sources = (list, more = '') => `<details class="sources"><summary>Sources${icon('down')}</summary><div>${more}${list.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}</div></details>`;
  const units = ['mg/dL', 'mmol/L'];
  const timings = { fasting: ['8 hours or more without food', '70 to 99'], pre_meal: ['Just before eating', '80 to 130'], post_meal: ['1 to 2 hours after eating', '70 to 139'], bedtime: ['Before sleep', '70 to 139'], random: ['At any other time', '70 to 139'] };
  return `<section class="card"><h2 class="card-title">${icon('cuff')}Blood Pressure (BP)</h2><p class="hint">The force of your blood against the walls of your arteries. Systolic, the first number, is when the heart beats. Diastolic, the second number, is between beats.</p>${table(TABLES.bp, ['Systolic', 'Diastolic'])}<p class="hint">In mmHg. If the two numbers are in different ranges, the higher range counts.</p>${sources(SOURCES.bp, '<p>120/80 counts as Normal in this app. The American Heart Association is one point stricter: it calls BP normal below 120/80.</p>')}</section>
    <section class="card"><h2 class="card-title">${icon('drop')}Blood Glucose</h2><p class="hint">The sugar in your blood, which gives your body energy. It changes with food, so each timing has its own range and they are never mixed.</p><div class="timings">${GLUCOSE_CATEGORIES.map(c => `<details><summary><span class="row-text"><b>${GLUCOSE_LABELS[c]}</b><small>${timings[c][0]}</small></span><span class="target"><small>${['pre_meal', 'bedtime'].includes(c) ? 'Target' : 'Normal'}</small>${timings[c][1]}</span>${icon('down')}</summary>${table(plain(TABLES[c]), units)}</details>`).join('')}</div><p class="hint">Normal and target numbers are in mg/dL. mg/dL ÷ 18 = mmol/L.</p>${sources(SOURCES.glucose)}</section>
    <section class="card"><h2 class="card-title">${icon('beat')}Pulse</h2><p class="hint">How many times your heart beats in one minute (BPM), measured at rest.</p>${table(TABLES.pulse, ['BPM'])}${sources(SOURCES.pulse)}</section>
    <p class="hint">These ranges are for most adults who are not pregnant. Your doctor may give you other targets.</p>`;
}

function drawEmailList() {
  const query = val('emailSearch').toLowerCase();
  const match = c => !query || `${EMAIL_TEMPLATES[c]} ${EMAIL_TRIGGERS[c].trigger} ${EMAIL_TRIGGERS[c].type}`.toLowerCase().includes(query);
  let count = 0;
  const html = EMAIL_GROUPS.map(([title, codes], i) => {
    const found = codes.filter(match);
    count += found.length;
    return found.length ? `<details class="email-group"${query ? ' open' : ''}><summary><span class="letter">${String.fromCharCode(65 + i)}</span><span>${esc(title)}</span><span class="light">${found.length}</span>${icon('down')}</summary><div>${found.map(c => `<details class="email-item" data-code="${c}"><summary><span>${esc(EMAIL_TEMPLATES[c])}<small>${esc(EMAIL_TRIGGERS[c].trigger)}</small></span>${icon('down')}</summary><div class="email-body"></div></details>`).join('')}</div></details>` : '';
  }).join('');
  $id('emailCount').textContent = query ? `${plural(count, 'Email')} Found` : `${count} Emails in ${EMAIL_GROUPS.length} Groups`;
  $id('emailList').innerHTML = html || emptyState('search', 'No Email Found', 'Try another word.');
}
renderers.emaillist = () => { if (!$id('emailList').innerHTML) drawEmailList(); };

function openEmailItem(item) {
  const code = item.dataset.code, box = item.querySelector('.email-body');
  if (box.innerHTML) return;
  const mail = renderEmailTemplate(code, { name: APP.user?.name || 'Sample Person', email: APP.user?.email || 'sample@example.com' }, mhjSampleData(code));
  const unused = EMAIL_NOT_IN_USE.includes(code);
  box.innerHTML = `<dl><div><dt>Subject</dt><dd>${esc(mail.subject)}</dd></div><div><dt>In the Bell</dt><dd>${esc(mail.summary)}</dd></div><div><dt>Type</dt><dd>${EMAIL_TRIGGERS[code].type}${unused ? ', not in use yet' : ''}</dd></div></dl>`;
  const frame = document.createElement('iframe');
  frame.title = 'Example of this email';
  frame.setAttribute('sandbox', 'allow-same-origin'); // no scripts; needed only to measure the height
  frame.srcdoc = mail.htmlBody;
  frame.onload = () => { try { frame.contentDocument.querySelectorAll('a').forEach(a => { a.target = '_blank'; a.removeAttribute('href'); }); frame.style.height = Math.min(900, frame.contentDocument.documentElement.scrollHeight + 4) + 'px'; } catch { /* keeps the standard height */ } };
  box.append(frame);
  if (APP.isLoggedIn) box.insertAdjacentHTML('beforeend', `<button type="button" class="btn secondary compact" data-test="${code}">${icon('send')}Send Me a Test</button>`);
}

function setupEmailList() {
  $id('emailSearch').addEventListener('input', drawEmailList);
  $id('emailFind').addEventListener('click', () => {
    const box = $id('emailSearch'), open = box.hidden;
    box.hidden = !open;
    $id('emailFind').setAttribute('aria-expanded', open);
    if (open) box.focus(); else if (box.value) { box.value = ''; drawEmailList(); }
  });
  $id('emailList').addEventListener('toggle', e => { if (e.target.open && e.target.dataset?.code) openEmailItem(e.target); }, true);
  $id('emailList').addEventListener('click', e => {
    const button = e.target.closest('[data-test]');
    if (button) busy(button, async () => {
      const result = await mhjApi('event', { templateName: button.dataset.test, test: true, user: { name: APP.user.name, email: APP.user.email }, data: { ...mhjSampleData(button.dataset.test), tz: timeZone() } });
      if (!result?.success) throw Error('The test email could not be sent. Please try again.');
      showToast('Test sent. Check your email and the bell.', 'success');
    });
  });
}

async function loadText(name) {
  const box = $id('view-' + name).querySelector('[data-file]');
  if (box.innerHTML) return;
  try {
    const res = await fetch(box.dataset.file);
    if (!res.ok) throw Error(res.status);
    box.innerHTML = await res.text();
  } catch { box.innerHTML = '<p>This page could not load. Check your internet and open it again.</p>'; setTimeout(() => { box.dataset.retry = '1'; }, 0); }
}
renderers.privacy = () => loadText('privacy');
renderers.terms = () => loadText('terms');

/* ================================================================== */
/* Start                                                               */
/* ================================================================== */

function drawChecklist(inputId, listId) {
  const v = $id(inputId).value, rules = { length: v.length >= 8, mix: /\p{L}/u.test(v) && /\d/.test(v) };
  for (const li of $$('li', $id(listId))) li.classList.toggle('ok', rules[li.dataset.rule]);
}

function setupEverywhere() {
  document.addEventListener('click', e => {
    const jump = e.target.closest('[data-jump]');
    if (jump) return $id(jump.dataset.jump)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const t = e.target.closest('[data-go], [data-tab], [data-record], [data-trend], [data-act], [data-reveal]');
    if (!t) {
      const chip = e.target.closest('.chips > button');
      if (chip && !chip.closest('#exRange')) {
        const box = chip.closest('.chips'), on = chip.getAttribute('aria-pressed') === 'true';
        if (!box.dataset.multi) for (const c of $$('button', box)) c.setAttribute('aria-pressed', 'false');
        chip.setAttribute('aria-pressed', String(box.matches('.gender') || !on));
        if (box.id === 'regGender') setError('regGender');
      }
      return;
    }
    if (t.matches('.metric') && e.target.closest('.info, details')) return;
    const { go: page, tab, record, trend, act, reveal } = t.dataset;
    if (page) go(page);
    else if (tab) { if (tab !== APP.currentScreen) { startAtToday(); go(tab); } else scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (record) go('record', { metric: record });
    else if (trend) { startAtToday(); go('trends', { metric: trend }); }
    else if (reveal) {
      const input = $id(reveal), show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      t.innerHTML = icon(show ? 'eyeoff' : 'eye');
      t.setAttribute('aria-pressed', show);
    } else if (act === 'set-pin') setPin(false);
    else if (act === 'hide-pin-hint') { localStorage.setItem('mhj:noPinHint:' + APP.user.uid, '1'); renderers.home(); }
    else if (act === 'edit-reading') go('record', { edit: pageParam });
    else if (act === 'delete-reading') { const r = findReading(pageParam); if (r) deleteReadings([r]).then(done => { if (done && APP.currentScreen === 'detail') goBack(); }); }
  });
  $id('backBtn').addEventListener('click', () => { if (APP.currentScreen === 'register' && regStep > 1) showRegStep(regStep - 1); else goBack(); });
  $id('bellBtn').addEventListener('click', () => go('notifications'));
  $id('topFace').addEventListener('click', () => go('profile'));
  addEventListener('popstate', e => {
    const s = e.state;
    if (!s?.name || APP.locked) return;
    depth = s.depth || 0;
    if (APP.isLoggedIn ? OPEN_PAGES.includes(s.name) && !['privacy', 'terms'].includes(s.name) : !OPEN_PAGES.includes(s.name)) return go(APP.isLoggedIn ? 'home' : 'entry', null, { replace: true });
    showPage(s.name, s.param, true);
  });
  addEventListener('scroll', () => $id('topbar').classList.toggle('scrolled', scrollY > 4), { passive: true });
  let width = innerWidth;
  addEventListener('resize', () => {
    movePill();
    for (const s of $$('.segmented')) moveThumb(s);
    if (innerWidth !== width) { width = innerWidth; window.mhjRefresh(); }
  });
  for (const [input, list] of [['regPassword', 'regChecklist'], ['newPassword', 'newChecklist'], ['secPassword', 'secChecklist']]) $id(input).addEventListener('input', () => drawChecklist(input, list));
  for (const input of $$('input.digits')) input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, '').slice(0, 5); });
  for (const input of $$('input[type=tel]')) input.addEventListener('input', () => {
    if (input.value.startsWith('+')) return;
    const d = input.value.replace(/\D/g, '').slice(0, 11);
    input.value = d.length > 4 ? d.slice(0, 4) + '-' + d.slice(4) : d;
  });
  for (const input of $$('main input[type=email], #loginEmail, #editRecoveryEmail')) input.addEventListener('blur', () => { if (input.value.trim()) setError(input.id, emailError(input.value.trim())); });
  for (const id of ['regName', 'editName']) $id(id).addEventListener('blur', e => { if (e.target.value === e.target.value.toLowerCase()) e.target.value = e.target.value.trim().replace(/(^|\s)\p{L}/gu, c => c.toUpperCase()); });
  document.addEventListener('input', e => { if (e.target.id && e.target.getAttribute('aria-invalid') && !e.target.closest('#recordForm')) setError(e.target.id); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { for (const end of [...waitingEnds]) end(); return; }
    scheduleLock();
    if (!APP.locked) { checkAutoBackup(); if (APP.isLoggedIn) flushSync(); }
  });
  addEventListener('online', () => { if (APP.isLoggedIn) flushSync(); });
  // Another open tab may have unlocked, or logged out.
  addEventListener('storage', e => { if (e.key?.startsWith('mhj:unlockedAt:') && APP.isLoggedIn && APP.locked && sessionLeft(APP.user.uid)) { hideLock(); scheduleLock(); window.mhjRefresh(); }
    else if (e.key?.startsWith('mhj:unlockedAt:') && !e.newValue && APP.isLoggedIn && e.key.endsWith(APP.user.uid)) { clearState(); mhjWatchBell(); go('login', null, { replace: true }); openEntry(); } });
  setInterval(() => { checkAutoBackup(); sendDailyCopy(); }, 5 * 60000);
}

/* One day in the journal: the sun rises and sets, the moon follows, a heartbeat writes the line, and the three readings are ticked off. */
const scene = id => `<svg viewBox="0 0 360 230"><defs><radialGradient id="sun-${id}" cx=".38" cy=".34" r=".75"><stop stop-color="#FFE794"/><stop offset="1" stop-color="#FFBE1A"/></radialGradient><clipPath id="sky-${id}"><path d="M0-20H360V155H0z"/></clipPath></defs>
  <g clip-path="url(#sky-${id})">
    <g class="sc-stars">${[[92, 62, 5], [262, 44, 6], [236, 92, 4], [122, 104, 4], [288, 96, 4]].map(([x, y, r], n) => `<path style="--n:${n}" d="M${x} ${y - r}q${r * .18} ${r * .82} ${r} ${r}q${-r * .82} ${r * .18} ${-r} ${r}q${-r * .18} ${-r * .82} ${-r} ${-r}q${r * .82} ${-r * .18} ${r} ${-r}z"/>`).join('')}</g>
    <g class="sc-sun"><g class="sc-rays">${Array.from({ length: 12 }, (_, i) => `<path d="M180 ${i % 2 ? 24 : 20}V29" transform="rotate(${i * 30} 180 56)"/>`).join('')}</g><circle cx="180" cy="56" r="20" fill="url(#sun-${id})"/></g>
    <g class="sc-moon"><path d="M187 34a23 23 0 1 0 15 33a19 19 0 0 1-15-33z"/></g>
  </g>
  <path class="sc-base" d="M12 156H348"/>
  <path class="sc-line" pathLength="1" d="M12 156H40l7-12 8 21 9-33 7 30 6-6H154l7-12 8 21 9-33 7 30 6-6H268l7-12 8 21 9-33 7 30 6-6H348"/>
  ${[[66, 'cuff', '#FF8308', 'Blood Pressure'], [180, 'drop', '#2F74E0', 'Blood Glucose'], [294, 'beat', '#D9485F', 'Pulse']].map(([x, i, c, t]) => `<g class="sc-chip" style="color:${c}"><circle class="sc-disc" cx="${x}" cy="190" r="20"/><svg x="${x - 11}" y="179" width="22" height="22" class="icon"><use href="#i-${i}"/></svg><text x="${x}" y="227">${t}</text><g class="sc-tick"><circle cx="${x + 16}" cy="176" r="8"/><path d="m${x + 12.5} 176 2.5 2.5 4.5-5"/></g></g>`).join('')}</svg>`;

function endSplash() {
  $id('app').hidden = false;
  $id('splash').classList.add('done');
  setTimeout(() => $id('splash').remove(), 250);
}

async function start() {
  for (const box of $$('[data-scene]')) box.innerHTML = scene(box.closest('dialog') ? 'lock' : 'login');
  mhjKeys.prepare();
  setupEverywhere(); setupLock(); setupAuthForms(); setupHistory(); setupRecord(); setupProfile(); setupBackup(); setupRecords(); setupDanger(); setupEntry(); setupHome(); setupEmailList();
  $id('trendMetric').addEventListener('click', e => { if (e.target.dataset.value) { setPressed('trendMetric', [e.target.dataset.value]); renderers.trends(); } });
  $id('view-trends').addEventListener('click', e => { if (e.target.closest('#trendTiming') && e.target.dataset.value) { trendTiming = e.target.dataset.value; renderers.trends(); } });
  setupRange('trend', () => renderers.trends());
  $id('retryUploads').addEventListener('click', e => busy(e.currentTarget, async () => { await retryExports(); renderers.activity(); showToast('Saved to Google Drive.', 'success'); }));
  $id('logAll').addEventListener('click', e => busy(e.currentTarget, () => downloadLog('LOGS')));
  $id('logEmail').addEventListener('click', e => busy(e.currentTarget, () => downloadLog('EMAIL')));
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('Offline support:', e.message));
  if (!window.firebase) {
    $id('splash').querySelector('.turning').outerHTML = '<p>No internet connection.</p><button type="button" class="btn primary" onclick="location.reload()">Try Again</button>';
    return;
  }
  if (!firebase.apps.length) firebase.initializeApp(MHJ_FIREBASE);
  mhjInitPush();
  const shown = new Promise(r => setTimeout(r, Math.max(0, 1100 - performance.now()))); // counted from the first moment; the heartbeat runs through the logo once
  const current = await new Promise(resolve => { const stop = firebase.auth().onAuthStateChanged(u => { stop(); resolve(u); }); });
  try {
    if (current && sessionLeft(current.uid)) {
      await hydrateUser(current);
      await shown;
      $id('app').hidden = false;
      scheduleLock();
      enterApp();
    } else {
      await shown;
      $id('app').hidden = false;
      openEntry();
    }
  } catch (e) {
    console.error('Start:', e);
    $id('app').hidden = false;
    current ? showLock() : go('login');
    showToast(plainError(e), 'error');
  }
  endSplash();
  // The account was closed or the password changed on another device.
  firebase.auth().onAuthStateChanged(u => { if (!u && APP.isLoggedIn) { clearState(); hideLock(); mhjWatchBell(); go('login', null, { replace: true }); } });
}

start();
