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
const fmtTime = d => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const fmtDate = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
function fmtDay(d) {
  if (dayKey(d) === dayKey(new Date())) return 'Today';
  if (dayKey(d) === dayKey(daysAgo(1))) return 'Yesterday';
  const date = new Date(d), sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) });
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

const emptyState = (name, title, text, action = '') =>
  `<div class="empty"><span class="row-icon">${icon(name)}</span><h2>${esc(title)}</h2><p>${esc(text)}</p>${action}</div>`;

function adviceBox(status) {
  if (!status.advice) return '';
  const urgent = status.tone === 'severe';
  return `<div class="advice tone-${status.tone}"${urgent ? ' role="alert"' : ''}>${icon(urgent ? 'alert' : 'info')}<div>${esc(status.advice)}${urgent ? `<br><a href="tel:${EMERGENCY_NUMBER}">Call ${EMERGENCY_NUMBER}</a>` : ''}</div></div>`;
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

/* Resolves with the field values, or null when closed. onConfirm may throw: the message then shows in the window. */
function ask({ title, text = '', html = '', confirm = 'OK', cancel = 'Cancel', danger = false, setup, onConfirm }) {
  return new Promise(resolve => {
    const d = document.createElement('dialog');
    d.className = 'sheet';
    d.setAttribute('aria-labelledby', 'sheetTitle');
    d.innerHTML = `<form novalidate><button type="button" class="icon-btn sheet-x" data-cancel aria-label="Close">${icon('close')}</button><div class="sheet-head"><h2 id="sheetTitle">${esc(title)}</h2>${text ? `<p class="lead">${esc(text)}</p>` : ''}</div>${html}<p class="error" id="sheetError" role="alert"></p>
      <div class="actions${cancel && confirm ? '' : ' single'}"${cancel || confirm ? '' : ' hidden'}>${cancel ? `<button type="button" class="btn secondary" data-cancel>${esc(cancel)}</button>` : ''}${confirm ? `<button class="btn ${danger ? 'danger' : 'primary'}">${esc(confirm)}</button>` : ''}</div></form>`;
    document.body.append(d);
    let result = null;
    const end = () => { if (d.open) d.close(); d.remove(); resolve(result); };
    d.finish = value => {
      if (d.classList.contains('closing')) return;
      result = value;
      d.classList.add('closing');
      setTimeout(end, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 140);
    };
    d.addEventListener('close', end);
    d.addEventListener('cancel', e => { if (e.target === d) { e.preventDefault(); d.finish(null); } });
    d.addEventListener('pointerdown', e => {
      const b = d.getBoundingClientRect();
      if (e.target === d && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) d.finish(null);
    });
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
const OPEN_PAGES = ['welcome', 'login', 'register', 'otp', 'forgot', 'newsecret', 'privacy', 'terms'];
const NO_BELL = [...OPEN_PAGES, 'ready'];
const renderers = {};
let pageParam = null, depth = 0;

function go(name, param = null, { replace = false } = {}) {
  if (name === 'entry') return openEntry();
  if (!OPEN_PAGES.includes(name) && !APP.isLoggedIn) return openEntry();
  const root = $id('view-' + name).hasAttribute('data-root') || name === 'welcome';
  if (replace || !APP.currentScreen) history.replaceState({ name, param, depth }, '');
  else history.pushState({ name, param, depth: root ? (depth = 0) : ++depth }, '');
  showPage(name, param);
}

function goBack() {
  const target = $id('view-' + APP.currentScreen)?.dataset.back || 'home';
  if (target === 'entry' || !depth) return go(target === 'profile' && !APP.isLoggedIn ? 'welcome' : target, null, { replace: true });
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
  $id('backBtn').hidden = isRoot || !page.dataset.back;
  $id('topLogo').hidden = name !== 'home';
  $id('topbar').hidden = bare && !page.dataset.back;
  $id('bellBtn').hidden = NO_BELL.includes(name) || name === 'notifications';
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
  for (const box of $$('.chip-scroll', page)) {
    const on = box.querySelector('[aria-pressed=true]');
    if (on) box.scrollLeft = on.offsetLeft - box.offsetLeft - (box.clientWidth - on.offsetWidth) / 2;
  }
  if (before && before !== name) $id('main').focus({ preventScroll: true });
}

function movePill() {
  const nav = $id('nav'), on = nav.querySelector('[aria-current]'), sign = nav.querySelector('.nav-pill');
  sign.style.opacity = on ? 1 : 0;
  if (on && on.offsetWidth) sign.style.transform = `translateX(${on.offsetLeft + (on.offsetWidth - 56) / 2}px)`;
}

/* The first screen for someone who is not signed in, or whose hour is over. */
function openEntry() {
  if (firebase.auth().currentUser && !APP.recovery?.signedIn) return showLock();
  go(readStore('mhj:accounts', []).length ? 'login' : 'welcome', null, { replace: true });
}

window.mhjRefresh = kind => {
  if (APP.locked || !APP.isLoggedIn) return;
  const live = { profile: ['profile', 'home', 'security'], activity: ['activity'] }[kind] || ['home', 'history', 'trends'];
  if (live.includes(APP.currentScreen)) renderers[APP.currentScreen]?.(pageParam);
};

/* After password, PIN, sign-up or recovery. */
function enterApp() {
  hideLock();
  mhjWatchBell();
  loadMedicalRecords();
  const action = new URLSearchParams(location.search).get('action');
  if (action) history.replaceState(history.state, '', location.pathname);
  go(['record', 'history', 'notifications'].includes(action) ? action : 'home', null, { replace: true });
  setTimeout(checkAutoBackup, 3000);
}

/* ================================================================== */
/* Lock                                                                */
/* ================================================================== */

function showLock() {
  const current = firebase.auth().currentUser;
  if (!current) return openEntry();
  APP.locked = true;
  document.body.classList.add('locked');
  const name = (APP.user?.name || loadData(current.email)?.user?.name || '').split(' ')[0];
  $id('lockTitle').textContent = name ? `Welcome back, ${name}` : 'Welcome back';
  lockMode(hasPin(current.uid) && !pinBlocked(current.uid));
  if (!$id('lock').open) $id('lock').showModal();
  if (!$id('lockPasswordForm').hidden) $id('lockPassword').focus();
}
window.mhjShowLock = showLock;

function hideLock() {
  APP.locked = false;
  document.body.classList.remove('locked');
  if ($id('lock').open) $id('lock').close();
}

function lockMode(pin) {
  const current = firebase.auth().currentUser;
  $id('pinForm').hidden = !pin;
  $id('lockPasswordForm').hidden = pin;
  $id('lockUsePin').hidden = !hasPin(current.uid) || pinBlocked(current.uid);
  $id('lockText').textContent = pin ? 'Enter your PIN' : `Enter the password for ${current.email}`;
  $id('lockPin').value = $id('lockPassword').value = '';
  $id('lockPinError').textContent = '';
  setError('lockPassword');
  drawDots();
  (pin ? $id('lockPin') : $id('lockPassword')).focus();
}

function drawDots() { $$('.dots i').forEach((d, i) => d.classList.toggle('on', i < $id('lockPin').value.length)); }

async function afterUnlock() {
  if (APP.isLoggedIn) { hideLock(); window.mhjRefresh(); checkAutoBackup(); return; }
  await hydrateUser(firebase.auth().currentUser);
  scheduleLock();
  enterApp();
}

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
    const dots = document.querySelector('.dots');
    dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake');
    if (uid && pinBlocked(uid)) { lockMode(false); setError('lockPassword', plainError(e)); }
    else { $id('lockPin').value = ''; drawDots(); $id('lockPinError').textContent = plainError(e); }
  } finally { pinBusy = false; }
}

function setupLock() {
  const lock = $id('lock'), input = $id('lockPin');
  lock.addEventListener('cancel', e => e.preventDefault());
  lock.addEventListener('close', () => { if (APP.locked) lock.showModal(); });
  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').slice(0, 5);
    drawDots();
    $id('lockPinError').textContent = '';
    if (input.value.length === 5) setTimeout(tryPin, 120);
  });
  document.querySelector('.keypad').addEventListener('click', e => {
    const key = e.target.closest('button')?.dataset.key;
    if (!key || pinBusy) return;
    input.value = key === 'back' ? input.value.slice(0, -1) : (input.value + key).slice(0, 5);
    input.dispatchEvent(new Event('input'));
  });
  $id('pinForm').addEventListener('submit', e => { e.preventDefault(); if (input.value.length === 5) tryPin(); });
  $id('lockPasswordForm').addEventListener('submit', e => {
    e.preventDefault();
    if (!setError('lockPassword', $id('lockPassword').value ? '' : 'Please enter your password.')) return;
    busy(e.submitter, async () => { await unlockWithPassword($id('lockPassword').value); await afterUnlock(); }, 'lockPassword');
  });
  $id('lockUsePassword').addEventListener('click', () => lockMode(false));
  $id('lockUsePin').addEventListener('click', () => lockMode(true));
  $id('lockForgotPin').addEventListener('click', () => leaveLockFor('pin'));
  $id('lockForgotPassword').addEventListener('click', () => leaveLockFor('password'));
  $id('lockLogout').addEventListener('click', e => busy(e.currentTarget, async () => {
    await logoutUser(); hideLock(); mhjWatchBell(); go('login', null, { replace: true });
  }));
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
  const accounts = readStore('mhj:accounts', []), last = localStorage.getItem('mhj:lastActive') || accounts.at(-1) || '';
  if (!$id('loginEmail').value) $id('loginEmail').value = last;
  $id('loginIntro').textContent = last ? 'Good to see you again.' : 'Use your email and password.';
  const box = $id('loginAccounts');
  box.hidden = accounts.length < 2;
  box.innerHTML = accounts.map(a => `<button type="button" class="chip" data-email="${esc(a)}">${esc(a)}</button>`).join('');
};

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
    button.textContent = left > 0 ? `Send a new code in ${left} s` : 'Send a new code';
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
  $id('regNext').textContent = step === 3 ? 'Create account' : 'Next';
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
      ['regRecoveryEmail', emailError(rec, true) || (rec && rec === val('regEmail').toLowerCase() ? 'Please use a different email than your primary email.' : '')]];
  }
};

function submitRegister(button) {
  if (!checkFields(REG_CHECKS[regStep]())) return;
  if (regStep < 3) return showRegStep(regStep + 1);
  const data = {
    name: val('regName'), email: val('regEmail').toLowerCase(), recoveryEmail: val('regRecoveryEmail').toLowerCase(), phone: val('regPhone'),
    dob: val('regDob'), gender: pressedValues('regGender')[0], password: $id('regPassword').value, pin: val('regPin')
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
  else if (!firebase.auth().currentUser) forgotKind = 'password';
  const isPin = forgotKind === 'pin';
  $id('pageTitle').textContent = isPin ? 'Reset PIN' : 'Reset password';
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
  $id('pageTitle').textContent = isPin ? 'New PIN' : 'New password';
  $id('secretPin').hidden = !isPin;
  $id('secretPassword').hidden = isPin;
  $id('secretSave').textContent = isPin ? 'Save new PIN' : 'Save new password';
  $id(isPin ? 'newPin' : 'newPassword').focus();
};

function setupAuthForms() {
  $id('loginForm').addEventListener('submit', e => {
    e.preventDefault();
    const email = val('loginEmail'), password = $id('loginPassword').value;
    if (!checkFields([['loginEmail', emailError(email)], ['loginPassword', password ? '' : 'Please enter your password.']])) return;
    busy(e.submitter, async () => { await loginUser(email, password); $id('loginPassword').value = ''; enterApp(); }, 'loginPassword');
  });
  $id('loginAccounts').addEventListener('click', e => {
    const email = e.target.closest('[data-email]')?.dataset.email;
    if (email) { $id('loginEmail').value = email; $id('loginPassword').focus(); }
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

renderers.home = () => {
  const hour = new Date().getHours();
  $id('homeGreeting').textContent = hour >= 4 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 17 ? 'Good afternoon' : 'Good evening';
  $id('homeName').textContent = APP.user.name || '';
  $id('homeDate').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const parts = [];
  if (!hasPin(APP.user.uid) && !localStorage.getItem('mhj:noPinHint:' + APP.user.uid)) {
    parts.push(`<div class="notice"><p>Set a PIN to open the app faster on this phone.</p><button type="button" class="btn quiet compact" data-act="set-pin">Set PIN</button><button type="button" class="icon-btn" data-act="hide-pin-hint" aria-label="Hide this">${icon('close')}</button></div>`);
  }
  if (!APP.readings.length) {
    $id('homeBody').innerHTML = parts.join('') + `<div class="card">${emptyState('pulse', 'No readings yet', 'Your latest numbers and your chart appear here after your first reading.', '<button type="button" class="btn primary" data-go="record">Record first reading</button>')}</div>`;
    return;
  }
  const bp = latest(hasBP), pulse = latest(hasPulse), glucose = latest(hasGlucose);
  const recent = r => Date.now() - new Date(r.timestamp) < 86400000;
  const today = APP.readings.filter(r => dayKey(r.timestamp) === dayKey(new Date())).sort(byNewest);
  // Blood pressure and blood glucose have the same card. Pulse has a smaller one.
  const main = (metric, title, r, value, unit, about, status, line) => r
    ? `<section class="card big-reading hero-card hero-${metric}"><header><span class="row-icon kind-${metric}">${icon({ bp: 'gauge', glucose: 'drop' }[metric])}</span><h2>${title}</h2><button type="button" class="icon-btn" data-trend="${metric}" aria-label="See ${title.toLowerCase()} trends">${icon('next')}</button></header>
      <p class="big"><span>${esc(value)}</span><small>${esc(unit)}</small></p>${pill(status)}<small>${esc(about)} · ${fmtWhen(r.timestamp)}</small>${recent(r) ? adviceBox(status) : ''}<svg class="ecg" viewBox="0 0 360 32" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="${line}"/></svg></section>`
    : `<section class="card big-reading"><header><span class="row-icon kind-${metric}">${icon({ bp: 'gauge', glucose: 'drop' }[metric])}</span><h2>${title}</h2></header><p>No ${title.toLowerCase()} reading yet.</p><button type="button" class="btn secondary" data-record="${metric}">Record ${title.toLowerCase()}</button></section>`;
  parts.push(main('bp', 'Blood pressure', bp, bp && `${bp.sys}/${bp.dia}`, 'mmHg', 'Systolic/Diastolic', bp && bpOf(bp), 'M0 18h70l8-6 8 6h16l7-14 10 26 8-18 5 6h88l8-6 8 6h16l7-14 10 26 8-18 5 6h78'));
  parts.push(main('glucose', 'Blood glucose', glucose, glucose?.glucoseValue, glucose?.glucoseUnit || 'mg/dL', GLUCOSE_LABELS[glucose?.glucoseCategory], glucose && glucoseOf(glucose), 'M0 22c30 0 34-14 60-14s32 14 60 14 34-16 62-16 32 16 60 16 32-12 58-12 30 12 60 12'));
  parts.push(`<button type="button" class="card pulse-row" data-${pulse ? 'trend' : 'record'}="pulse"><span class="row-icon kind-pulse">${icon('heart')}</span><span class="row-text"><b>Pulse</b><small>${pulse ? fmtWhen(pulse.timestamp) : 'No reading yet'}</small></span>${pulse ? `<span class="value"><b>${pulse.pulse} <small>BPM</small></b>${pill(pulseOf(pulse))}</span>` : '<b>Record</b>'}</button>`);
  parts.push('<button type="button" class="btn primary" data-go="record">' + icon('plus') + 'Record measurement</button>');

  /* Today: how many, average, highest and lowest */
  const line = (name, metric, rows, show) => `<tr><th scope="row"><i class="dot-key kind-${metric}"></i>${name}</th><td><b>${rows.length}</b></td>${rows.length ? show.map(v => `<td>${v}</td>`).join('') : '<td>–</td><td>–</td><td>–</td>'}</tr>`;
  const bpToday = today.filter(hasBP), sys = metricSummary(bpToday.map(r => r.sys)), dia = metricSummary(bpToday.map(r => r.dia)), top = [...bpToday].sort((a, b) => a.sys - b.sys || a.dia - b.dia), pair = r => r && `${r.sys}/${r.dia}`;
  const pulseToday = metricSummary(today.filter(hasPulse).map(r => r.pulse)), unit = glucose?.glucoseUnit || 'mg/dL';
  const sugar = v => (unit === 'mmol/L' ? (v / 18).toFixed(1) : Math.round(v));
  const glucoseLines = GLUCOSE_CATEGORIES.map(c => [c, today.filter(r => hasGlucose(r) && r.glucoseCategory === c)]).filter(([, rows]) => rows.length)
    .map(([c, rows]) => { const mg = rows.map(glucoseMg); return line(GLUCOSE_LABELS[c], 'glucose', rows, [mg.reduce((a, b) => a + b, 0) / mg.length, Math.max(...mg), Math.min(...mg)].map(sugar)); });
  const hourNow = new Date().getHours(), start = { Morning: 6, Afternoon: 12, Evening: 17 };
  const windows = [['Morning', 'sunrise'], ['Afternoon', 'sun'], ['Evening', 'moon']].map(([name, sign]) => {
    const n = today.filter(r => partOfDay(new Date(r.timestamp)) === name).length;
    return `<li class="${n ? 'done' : ''}">${icon(sign)}<span><b>${name}</b><small>${n ? `${n} recorded` : hourNow < start[name] ? 'Later' : 'Pending'}</small></span></li>`;
  }).join('');
  parts.push(`<section class="card today"><h2>Today</h2><ul class="windows">${windows}</ul><table class="num-table"><thead><tr><th></th><th>Count</th><th>Average</th><th>Highest</th><th>Lowest</th></tr></thead><tbody>${line('BP', 'bp', bpToday, [`${sys.average}/${dia.average}`, pair(top.at(-1)), pair(top[0])])}${glucoseLines.join('') || line('Glucose', 'glucose', [])}${line('Pulse', 'pulse', today.filter(hasPulse), [pulseToday.average, pulseToday.highest, pulseToday.lowest])}</tbody></table>${glucoseLines.length ? `<p class="hint">Glucose in ${esc(unit)}, each category on its own line.</p>` : ''}</section>`);
  if (today.length) parts.push(`<section class="day"><h2>Today's readings</h2><div class="card">${today.map(r => readingRow(r, true)).join('')}</div></section>`);

  /* The last 7 days: recordings per day for each metric */
  const days = [6, 5, 4, 3, 2, 1, 0].map(daysAgo), week = getReadingsInRange(isoDay(daysAgo(6)));
  const done = new Set(week.map(r => dayKey(r.timestamp))).size;
  const perDay = (name, metric, test) => {
    const counts = days.map(d => week.filter(r => test(r) && dayKey(r.timestamp) === dayKey(d)).length);
    return `<tr><th scope="row">${name}</th>${counts.map((n, i) => `<td><i class="${n ? 'kind-' + metric : ''}" style="--d:${i}">${n || '·'}</i></td>`).join('')}<td class="sum">${counts.reduce((a, b) => a + b, 0)}</td></tr>`;
  };
  parts.push(`<section class="card week"><h2>Recordings per day</h2><p class="hint">${done} of the last 7 days have a recording.</p><table><thead><tr><th></th>${days.map((d, i) => `<th${i === 6 ? ' class="now"' : ''}>${d.toLocaleDateString('en-GB', { weekday: 'short' }).slice(0, 2)}<small>${d.getDate()}</small></th>`).join('')}<th>Total</th></tr></thead><tbody>${perDay('BP', 'bp', hasBP)}${perDay('Glucose', 'glucose', hasGlucose)}${perDay('Pulse', 'pulse', hasPulse)}</tbody></table></section>`);

  const charts = [['bp', 'Blood pressure', week.filter(hasBP), rows => bpChart(rows)], ['glucose', 'Blood glucose', week.filter(hasGlucose), rows => allGlucoseChart(rows, unit)]].filter(([, , rows]) => rows.length > 1);
  for (const [metric, title, rows, make] of charts) {
    const names = metric === 'glucose' ? make(rows).series.map(s => `<span><i style="--c:${s.color}"></i>${s.name}</span>`).join('') : '';
    parts.push(`<section class="card chart-card"><div class="section-head"><h2>${title}, 7 days</h2><button type="button" class="link" data-trend="${metric}">See trends</button></div>${names ? `<div class="legend">${names}</div>` : ''}<div data-chart="${metric}"></div></section>`);
  }
  const body = $id('homeBody');
  body.innerHTML = parts.join('');
  body.classList.add('stagger');
  [...body.children].forEach((c, i) => c.style.setProperty('--i', i));
  for (const [metric, , rows, make] of charts) drawChart(body.querySelector(`[data-chart=${metric}]`), make(rows), { height: 180 });
};

/* ================================================================== */
/* Charts                                                              */
/* ================================================================== */

const CHART_TOP = '#C2590A', CHART_BOTTOM = '#2A5DB0'; // checked for colour-blind people

const bpChart = rows => ({
  unit: 'mmHg', bands: [[90, 120], [60, 80]],
  series: [{ name: 'Systolic', color: CHART_TOP, points: rows.map(r => [+new Date(r.timestamp), r.sys]) }, { name: 'Diastolic', color: CHART_BOTTOM, points: rows.map(r => [+new Date(r.timestamp), r.dia]) }]
});
const pulseChart = rows => ({ unit: 'BPM', bands: [[60, 100]], series: [{ name: 'Pulse', color: CHART_TOP, points: rows.map(r => [+new Date(r.timestamp), r.pulse]) }] });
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
  const xLabel = t => (oneDay ? fmtTime(t) : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));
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

function rangeOf(prefix) {
  const choice = pressedValues(prefix + 'Range')[0];
  if (choice !== 'custom') return { from: isoDay(daysAgo(Number(choice) - 1)), to: isoDay(new Date()), days: Number(choice) };
  const from = val(prefix + 'From'), to = val(prefix + 'To');
  return from && to && from > to ? { from: to, to: from } : { from, to };
}

function setupRange(prefix, onChange) {
  $id(prefix + 'From').max = $id(prefix + 'To').max = isoDay(new Date());
  $id(prefix + 'Range').addEventListener('click', e => {
    const value = e.target.closest('button')?.dataset.value;
    if (!value) return;
    const before = rangeOf(prefix);
    setPressed(prefix + 'Range', [value]);
    $id(prefix + 'Custom').hidden = value !== 'custom';
    e.target.closest('button').scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    if (value === 'custom' && !val(prefix + 'From')) { $id(prefix + 'From').value = before.from; $id(prefix + 'To').value = before.to; }
    onChange();
  });
  for (const id of ['From', 'To']) $id(prefix + id).addEventListener('change', onChange);
}

/* ================================================================== */
/* History                                                             */
/* ================================================================== */

let historyShown = 30, selecting = false;
const selected = new Set();

function readingRow(r, plain) {
  const choose = selecting && !plain, id = readingKey(r), lines = [], more = [fmtTime(r.timestamp)];
  const row = (kind, value, unit, status) => lines.push(`<span class="line"><i class="mini kind-${kind}">${icon({ bp: 'gauge', glucose: 'drop', pulse: 'heart' }[kind])}</i><b>${esc(value)} <small>${esc(unit)}</small></b>${status ? pill(status) : ''}</span>`);
  if (hasBP(r)) row('bp', `${r.sys}/${r.dia}`, 'mmHg', bpOf(r));
  if (hasGlucose(r)) row('glucose', r.glucoseValue, r.glucoseUnit || 'mg/dL', glucoseOf(r)), more.push(GLUCOSE_LABELS[r.glucoseCategory]);
  if (hasPulse(r)) lines.length ? more.push(`Pulse ${r.pulse} BPM, ${pulseOf(r).label}`) : row('pulse', r.pulse, 'BPM', pulseOf(r));
  return `<button type="button" class="reading" data-id="${esc(id)}"${choose ? ` aria-pressed="${selected.has(id)}"` : ''}>${choose ? `<span class="check">${icon('check')}</span>` : ''}<span>${lines.join('')}<small>${esc(more.join(' · '))}</small></span>${choose ? '<span></span>' : icon('next')}</button>`;
}

renderers.history = () => {
  const { from, to } = rangeOf('history');
  const rows = getReadingsInRange(from, to).sort(byNewest), list = $id('historyList');
  $id('historyCount').textContent = `${plural(rows.length, 'reading')} · BP ${rows.filter(hasBP).length} · Glucose ${rows.filter(hasGlucose).length} · Pulse ${rows.filter(hasPulse).length}`;
  $id('historySelect').hidden = !rows.length;
  $id('historySelect').textContent = selecting ? 'Done' : 'Select';
  if (!rows.length) {
    list.innerHTML = APP.readings.length
      ? emptyState('history', 'Nothing in these dates', 'Choose more days above to see older readings.')
      : emptyState('history', 'No readings yet', 'Every reading you save appears here, day by day.', '<button type="button" class="btn primary" data-go="record">Record first reading</button>');
  } else {
    const days = new Map();
    for (const r of rows.slice(0, historyShown)) { const k = dayKey(r.timestamp); days.set(k, [...(days.get(k) || []), r]); }
    list.className = 'stagger';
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

/* Deletes at once. Undo works for 6 seconds, then the email is sent. */
const waitingEnds = new Set();
function undoable(message, undo, commit) {
  const finish = () => { if (waitingEnds.delete(finish)) commit(); };
  waitingEnds.add(finish);
  showToast(message, 'info', { undo: () => { waitingEnds.delete(finish); undo(); }, onEnd: finish });
}

function deleteReadings(rows) {
  const ids = new Set(rows.map(readingKey));
  APP.readings = APP.readings.filter(r => !ids.has(readingKey(r)));
  saveData();
  window.mhjRefresh();
  undoable(rows.length === 1 ? 'Reading deleted.' : `${rows.length} readings deleted.`,
    () => { APP.readings.push(...rows); saveData(); window.mhjRefresh(); showToast(rows.length === 1 ? 'The reading is back.' : 'The readings are back.', 'success'); },
    () => sendEmailTemplate('READING_DELETED', null, { reading: rows[0], readingsCount: rows.length }));
}

function setupHistory() {
  setupRange('history', () => { historyShown = 30; stopSelecting(); renderers.history(); });
  $id('homeBody').addEventListener('click', e => { const row = e.target.closest('.reading'); if (row) go('detail', row.dataset.id); });
  $id('historyMore').addEventListener('click', () => { historyShown += 30; renderers.history(); });
  $id('historySelect').addEventListener('click', () => { selecting ? stopSelecting() : (selecting = true); renderers.history(); });
  $id('historyList').addEventListener('click', e => {
    const row = e.target.closest('.reading');
    if (!row) return;
    if (!selecting) return go('detail', row.dataset.id);
    selected.has(row.dataset.id) ? selected.delete(row.dataset.id) : selected.add(row.dataset.id);
    row.setAttribute('aria-pressed', selected.has(row.dataset.id));
    drawBulk();
  });
  const chosen = () => APP.readings.filter(r => selected.has(readingKey(r)));
  $id('bulkDelete').addEventListener('click', () => { const rows = chosen(); stopSelecting(); deleteReadings(rows); });
  $id('bulkExport').addEventListener('click', async () => {
    const rows = chosen();
    const values = await ask({
      title: `Export ${plural(rows.length, 'reading')}`, confirm: 'Export',
      html: '<div class="field"><label for="exKind">File type</label><select id="exKind"><option value="pdf">PDF report</option><option value="csv">CSV file</option><option value="backup">Backup file</option></select></div>',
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
  if (hasBP(r)) measures.push(['Blood pressure', `${r.sys}/${r.dia}`, 'mmHg', bpOf(r)]);
  if (hasGlucose(r)) measures.push([`Glucose, ${GLUCOSE_LABELS[r.glucoseCategory].toLowerCase()}`, r.glucoseValue, r.glucoseUnit || 'mg/dL', glucoseOf(r)]);
  if (hasPulse(r)) measures.push(['Pulse', r.pulse, 'BPM', pulseOf(r)]);
  const none = v => !v || ['Not applicable', 'None'].includes(v);
  const facts = [['Time', fmtWhen(r.timestamp)], ['Symptoms', r.symptoms], ['Position', r.position], ['Arm', r.arm], ['Medicine', r.medication], ['Meal', r.meal], ['Activity', r.activity], ['Recent intake', r.intake], ['Note', r.extraNote], ['Changed', r.revisions?.length ? `${plural(r.revisions.length, 'time')}, last on ${fmtDate(r.revisions.at(-1).editedAt)}` : '']].filter(([, v]) => !none(v));
  $id('detailBody').className = 'sections';
  $id('detailBody').innerHTML = measures.map(([name, value, unit, s]) => `<section class="card big-reading"><header><span>${esc(name)}</span>${pill(s)}</header><p class="big"><span>${esc(value)}</span><small>${esc(unit)}</small></p>${adviceBox(s)}</section>`).join('')
    + `<dl class="card facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><div class="actions"><button type="button" class="btn secondary" data-act="edit-reading">${icon('edit')}Edit</button><button type="button" class="btn secondary danger-text" data-act="delete-reading">${icon('trash')}Delete</button></div>`;
};

/* ================================================================== */
/* Trends                                                              */
/* ================================================================== */

let trendTiming = 'all';

/* How often you measure, compared with the expected number per day. */
const EXPECTED = { bp: 3, pulse: 3, fasting: 1, pre_meal: 3, post_meal: 3, bedtime: 1, random: 1 };
const scoreOf = (n, days, what) => Math.min(100, Math.round(n / (days * EXPECTED[what]) * 100));

function chartCard({ title, what, rows, chart, statusOf, stats, columns, cells, days, band }) {
  const counts = new Map();
  for (const r of rows) { const s = statusOf(r); counts.set(s.key, { s, n: (counts.get(s.key)?.n || 0) + 1 }); }
  const barColor = { good: '#15803D', watch: '#CA8A04', raised: '#EA580C', high: '#B91C1C', severe: '#7F1D1D', low: '#2563EB', none: '#7B8798' };
  const order = ['good', 'low', 'watch', 'raised', 'high', 'severe', 'none'];
  const bars = [...counts.values()].sort((a, b) => order.indexOf(a.s.tone) - order.indexOf(b.s.tone));
  const recorded = new Set(rows.map(r => dayKey(r.timestamp))).size, score = what && scoreOf(rows.length, days, what);
  stats = [...stats, ['Readings', rows.length], ['Days recorded', `${recorded} of ${days}`], ...(what ? [['Measurement Score', `${score}%`]] : [])];
  const card = document.createElement('section');
  card.className = 'card chart-card';
  card.innerHTML = `<h2>${esc(title)}</h2><div class="legend">${chart.series.length > 1 ? chart.series.map(s => `<span><i style="--c:${s.color}"></i>${s.name}</span>`).join('') : ''}${band ? `<span><i class="area${chart.low ? ' low' : ''}"></i>${band}</span>` : ''}</div><div data-chart></div>
    ${stats.length ? '<dl class="stats">' : '<dl hidden>'}${stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <div class="bars">${bars.map(({ s, n }) => `<div><span>${esc(s.label)}</span><b>${n} of ${rows.length}</b><i style="--w:${n / rows.length * 100}%;--c:${barColor[s.tone]}"></i></div>`).join('')}</div>
    <details><summary>Show the numbers${icon('down')}</summary><table><thead><tr><th>Date</th>${columns.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${[...rows].sort(byNewest).slice(0, 100).map(r => `<tr><td>${new Date(r.timestamp).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${fmtTime(r.timestamp)}</td>${cells(r).map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>${rows.length > 100 ? '<p class="hint">The newest 100 are shown. Export a CSV file for all.</p>' : ''}</details>`;
  $id('trendBody').append(card);
  drawChart(card.querySelector('[data-chart]'), chart);
}

renderers.trends = param => {
  if (param?.metric) { setPressed('trendMetric', [param.metric]); pageParam = null; history.replaceState({ ...history.state, param: null }, ''); }
  const metric = pressedValues('trendMetric')[0], { from, to } = rangeOf('trend'), rows = getReadingsInRange(from, to);
  const days = measurementDays(rows, from, to), body = $id('trendBody');
  body.innerHTML = '';
  const show = { bp: rows.filter(hasBP), pulse: rows.filter(hasPulse), glucose: rows.filter(hasGlucose) };
  const wants = m => metric === m || metric === 'all';
  if (wants('bp') && show.bp.length) {
    const s = metricSummary(show.bp.map(r => r.sys)), d = metricSummary(show.bp.map(r => r.dia)), byTop = [...show.bp].sort((a, b) => a.sys - b.sys || a.dia - b.dia);
    chartCard({ what: 'bp', title: 'Blood pressure, mmHg', rows: show.bp, chart: bpChart(show.bp), statusOf: bpOf, days, band: 'Normal', stats: [['Average', `${s.average}/${d.average}`], ['Highest', `${byTop.at(-1).sys}/${byTop.at(-1).dia}`], ['Lowest', `${byTop[0].sys}/${byTop[0].dia}`]], columns: ['mmHg', 'Range'], cells: r => [`${r.sys}/${r.dia}`, bpOf(r).label] });
  }
  const timingBox = $id('trendTiming');
  timingBox.hidden = !(wants('glucose') && show.glucose.length);
  if (!timingBox.hidden) {
    const byTiming = new Map(GLUCOSE_CATEGORIES.map(c => [c, show.glucose.filter(r => r.glucoseCategory === c)]));
    timingBox.innerHTML = [['all', 'All Categories', show.glucose.length], ...GLUCOSE_CATEGORIES.map(c => [c, GLUCOSE_LABELS[c], byTiming.get(c).length])]
      .map(([c, name, n]) => `<button type="button" class="chip" data-value="${c}" aria-pressed="${c === trendTiming}">${name} (${n})</button>`).join('');
    const unit = [...show.glucose].sort(byNewest)[0].glucoseUnit || 'mg/dL';
    if (trendTiming === 'all') {
      const values = new Map(show.glucose.map(r => [r, unit === 'mmol/L' ? (glucoseMg(r) / 18).toFixed(1) : Math.round(glucoseMg(r))]));
      chartCard({ title: `Blood glucose, all categories, ${unit}`, rows: show.glucose, chart: allGlucoseChart(show.glucose, unit), statusOf: glucoseOf, days, band: 'Hypoglycemia (Low)', stats: [], columns: [unit, 'Category', 'Range'], cells: r => [values.get(r), GLUCOSE_LABELS[r.glucoseCategory], glucoseOf(r).label] });
    }
    for (const c of trendTiming === 'all' ? GLUCOSE_CATEGORIES : [trendTiming]) {
      const list = byTiming.get(c);
      if (!list.length) {
        if (trendTiming === c) body.insertAdjacentHTML('beforeend', `<div class="card">${emptyState('drop', `No ${GLUCOSE_LABELS[c]} readings in these dates`, 'Choose more days above, or record a reading.', '<button type="button" class="btn primary" data-record="glucose">Record glucose</button>')}</div>`);
        continue;
      }
      const chart = glucoseChart(list, c, unit), values = chart.series[0].points.map(p => p[1]);
      const average = values.reduce((x, y) => x + y, 0) / values.length, value = new Map(list.map((r, n) => [r, values[n]]));
      chartCard({ what: c, title: `${GLUCOSE_LABELS[c]} glucose, ${unit}`, rows: list, chart, statusOf: glucoseOf, days, band: `${['pre_meal', 'bedtime'].includes(c) ? 'Target' : 'Normal'} ${chart.bands[0].join('–')}`, stats: [['Average', unit === 'mmol/L' ? average.toFixed(1) : Math.round(average)], ['Highest', Math.max(...values)], ['Lowest', Math.min(...values)]], columns: [unit, 'Range'], cells: r => [value.get(r), glucoseOf(r).label] });
    }
  }
  if (wants('pulse') && show.pulse.length) {
    const p = metricSummary(show.pulse.map(r => r.pulse));
    chartCard({ what: 'pulse', title: 'Pulse, beats per minute', rows: show.pulse, chart: pulseChart(show.pulse), statusOf: pulseOf, days, band: 'Normal', stats: [['Average', p.average], ['Highest', p.highest], ['Lowest', p.lowest]], columns: ['BPM', 'Range'], cells: r => [r.pulse, pulseOf(r).label] });
  }
  if (!body.children.length) {
    const word = { bp: 'blood pressure', pulse: 'pulse', glucose: 'glucose', all: '' }[metric];
    body.innerHTML = `<div class="card">${emptyState('trends', `No ${word ? word + ' ' : ''}readings in these dates`, 'Choose more days above, or record a reading.', `<button type="button" class="btn primary" data-record="${metric === 'all' ? 'bp' : metric}">Record a reading</button>`)}</div>`;
  }
};

/* ================================================================== */
/* Record and edit                                                     */
/* ================================================================== */

const LIMITS = { sys: [50, 300], dia: [20, 200], pulse: [20, 250], 'mg/dL': [10, 1000], 'mmol/L': [0.5, 55] };
const REC_CHIPS = { symptoms: 'recSymptoms', position: 'recPos', arm: 'recArm', medication: 'recMed', meal: 'recMeal', activity: 'recAct', intake: 'recIntake' };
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
  for (const card of $$('[data-metric]', $id('recordForm'))) card.hidden = !(metric === 'all' || card.dataset.metric.split(' ').includes(metric));
  document.querySelector('[data-optional]').hidden = metric === 'pulse';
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
  if (v.sys !== null || v.dia !== null || metric === 'bp') {
    if (v.sys === null || v.dia === null) bp = 'Please enter systolic and diastolic.';
    else if (bad(v.sys) || !inLimits(v.sys, LIMITS.sys)) bp = 'Systolic should be between 50 and 300.';
    else if (bad(v.dia) || !inLimits(v.dia, LIMITS.dia)) bp = 'Diastolic should be between 20 and 200.';
    else if (v.sys <= v.dia) bp = 'Systolic must be higher than diastolic.';
  }
  if (v.pulse === null ? metric === 'pulse' : bad(v.pulse) || !inLimits(v.pulse, LIMITS.pulse)) pulse = v.pulse === null ? 'Please enter your pulse.' : 'Pulse should be between 20 and 250.';
  if (v.glucoseValue !== null || metric === 'glucose' || (v.glucoseCategory && metric !== 'all')) {
    if (v.glucoseValue === null) glucose = 'Please enter your glucose number.';
    else if (bad(v.glucoseValue) || !inLimits(v.glucoseValue, [min, max])) glucose = `In ${v.glucoseUnit}, this should be between ${min} and ${max}. Check the unit.`;
    else if (!v.glucoseCategory) glucose = 'Please choose when you measured.';
  }
  if (metric === 'all' && !bp && !pulse && !glucose && [v.sys, v.pulse, v.glucoseValue].every(x => x === null)) bp = 'Please enter at least one measurement.';
  return { recBp: bp, recPulse: pulse, recGlucose: glucose };
}

function drawLive() {
  const v = readForm();
  const okBp = v.sys && v.dia && inLimits(v.sys, LIMITS.sys) && inLimits(v.dia, LIMITS.dia) && v.sys > v.dia;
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
  for (const id of [...Object.values(REC_CHIPS), 'recTiming']) setPressed(id, []);
  for (const id of ['recBp', 'recPulse', 'recGlucose', 'recDate']) setError(id);
  const now = new Date();
  $id('recDate').value = $id('recDate').max = isoDay(now);
  $id('recTime').value = now.toTimeString().slice(0, 5);
  $id('recTimeText').textContent = 'Now';
  $id('recTimeText').dataset.changed = '';
  expand($id('recTimeBtn'), false); expand($id('recMoreBtn'), false);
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
    for (const [key, id] of Object.entries(REC_CHIPS)) {
      const values = String(r[key] || '').split(', ').filter(Boolean), known = $$('button', $id(id)).map(b => b.dataset.value);
      setPressed(id, values);
      if (key === 'symptoms') extras.push(...values.filter(v => !known.includes(v)));
    }
    $id('recOtherSymptom').value = extras.join(', ');
    const d = new Date(r.timestamp);
    $id('recDate').value = isoDay(d); $id('recTime').value = d.toTimeString().slice(0, 5);
    $id('recTimeText').textContent = fmtWhen(d); $id('recTimeText').dataset.changed = '';
    $id('pageTitle').textContent = 'Edit reading';
  } else if (editing || !$id('recDate').value || !['recSys', 'recDia', 'recPulse', 'recGlucose', 'recNote'].some(id => val(id))) {
    editing = null;
    resetRecordForm();
  }
  if (param?.metric) setPressed('recMetric', [param.metric]);
  $id('recSave').textContent = editing ? 'Save changes' : 'Save reading';
  showMetric();
  drawLive();
  for (const s of $$('.segmented', $id('recordForm'))) moveThumb(s);
};

const partOfDay = d => { const h = d.getHours(); return h >= 6 && h < 12 ? 'Morning' : h >= 12 && h < 17 ? 'Afternoon' : 'Evening'; };

function saveReading() {
  const values = readForm(), problems = readingProblems(values);
  if (values.glucoseValue === null) values.glucoseCategory = null;
  let when = editing ? new Date(editing.timestamp) : new Date();
  if ($id('recTimeText').dataset.changed) when = new Date(`${val('recDate')}T${val('recTime') || '00:00'}`);
  const timeProblem = isNaN(when) ? 'Please choose a date.' : when > Date.now() + 60000 ? 'This time is in the future.' : '';
  if (timeProblem) expand($id('recTimeBtn'), true);
  for (const [id, message] of Object.entries(problems)) setError(id, message);
  setError('recDate', timeProblem);
  const first = problems.recBp ? (values.sys ? 'recDia' : 'recSys') : problems.recPulse ? 'recPulse' : problems.recGlucose ? 'recGlucose' : timeProblem ? 'recDate' : null;
  if (first) return $id(first).focus();

  const other = val('recOtherSymptom');
  const old = editing || {};
  const keepExtra = (key, id) => { // old free text that has no button stays
    const known = $$('button', $id(id)).map(b => b.dataset.value);
    return key === 'symptoms' ? [] : String(old[key] || '').split(', ').filter(v => v && !known.includes(v));
  };
  const details = Object.fromEntries(Object.entries(REC_CHIPS).map(([key, id]) => [key, [...pressedValues(id), ...keepExtra(key, id), ...(key === 'symptoms' && other ? [other] : [])].join(', ')]));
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
  sendEmailTemplate(editing ? 'READING_UPDATED' : 'READING_CREATED', null, { reading });
  const wasEditing = !!editing;
  editing = null;
  resetRecordForm();
  if (wasEditing) { showToast('Reading changed.', 'success'); return go('detail', readingKey(reading), { replace: true }); }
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
  if (hasBP(r)) saved.push(['Blood pressure', `${r.sys}/${r.dia}`, 'mmHg', bpOf(r), hasBP]);
  if (hasGlucose(r)) saved.push([`Blood glucose, ${GLUCOSE_LABELS[r.glucoseCategory]}`, r.glucoseValue, r.glucoseUnit || 'mg/dL', glucoseOf(r), hasGlucose]);
  if (hasPulse(r)) saved.push(['Pulse', r.pulse, 'BPM', pulseOf(r), hasPulse]);
  const today = APP.readings.filter(x => dayKey(x.timestamp) === dayKey(new Date()));
  const count = [['BP', hasBP], ['Glucose', hasGlucose], ['Pulse', hasPulse]].map(([n, test]) => `${n} ${today.filter(test).length}`).join(' · ');
  $id('resultBody').className = 'sections';
  $id('resultBody').innerHTML = `<div class="card saved"><span class="tick"><svg class="stroke" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7"/></svg></span><h2>Reading saved</h2>
    ${saved.map(([name, value, unit, s], i) => `<div class="saved-one${i && name === 'Pulse' ? ' small' : ''}"><small>${esc(name)}</small><p class="big"><span data-count>${esc(value)}</span><small>${esc(unit)}</small></p>${pill(s)}</div>`).join('')}<small>Recorded today: ${count}</small></div>
    ${saved.map(([, , , s]) => adviceBox(s)).join('')}<div class="stack"><button type="button" class="btn primary" data-go="home">Done</button><button type="button" class="btn quiet" data-go="record">Record another</button></div>`;
  for (const el of $$('[data-count]', $id('resultBody'))) countUp(el);
};

function setupRecord() {
  $id('recordForm').addEventListener('submit', e => { e.preventDefault(); saveReading(); });
  $id('recMetric').addEventListener('click', e => { if (e.target.dataset.value) { setPressed('recMetric', [e.target.dataset.value]); showMetric(); moveThumb($id('recUnit')); drawLive(); } });
  $id('recUnit').addEventListener('click', e => { if (e.target.dataset.value) { setPressed('recUnit', [e.target.dataset.value]); setError('recGlucose'); drawLive(); } });
  $id('recTiming').addEventListener('click', () => { setError('recGlucose'); drawLive(); });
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
  for (const id of ['recTimeBtn', 'recMoreBtn']) $id(id).addEventListener('click', e => expand(e.currentTarget, e.currentTarget.getAttribute('aria-expanded') !== 'true'));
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

// Portraits: Notionists by Zoish (CC0). The saved names av1 to av12 never change.
const MHJ_AVATARS = { av1: '#FFE3C2', av2: '#DCE9F9', av3: '#DDF0E4', av4: '#F6DDE3', av5: '#E6E1F5', av6: '#FCEBC5', av7: '#D9EEF0', av8: '#F4E2D3', av9: '#E1ECD5', av10: '#DCE3F2', av11: '#F3DDEE', av12: '#FFDCCB' };
const MHJ_COLORS = { c1: '#101A31', c2: '#B45309', c3: '#1D4ED8', c4: '#0F766E', c5: '#6D28D9', c6: '#BE123C' };
const face = (text, color) => `<span class="face"${color ? ` style="background:${color}"` : ''}>${esc(text)}</span>`;
const portrait = id => `<span class="face" style="background:${MHJ_AVATARS[id]}"><img src="avatars/${id}.svg" alt="" width="96" height="96"></span>`;
const initials = () => (APP.user.name || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
function avatarHTML() {
  if (APP.avatarType === 'photo' && APP.avatar?.startsWith('data:image')) return `<img src="${esc(APP.avatar)}" alt="">`;
  if (APP.avatarType === 'avatar' && MHJ_AVATARS[APP.avatar]) return portrait(APP.avatar);
  return face(initials(), MHJ_COLORS[APP.avatar]);
}
const verifiedMark = (ok, text = ok ? 'Verified' : 'Waiting to be confirmed') => `<span class="verified${ok ? '' : ' no'}">${icon(ok ? 'verified' : 'mail')}${text}</span>`;

function ageOf(dob) {
  if (!dob) return '';
  const born = new Date(dob + 'T00:00'), now = new Date();
  const months = (now.getFullYear() - born.getFullYear()) * 12 + now.getMonth() - born.getMonth() - (now.getDate() < born.getDate() ? 1 : 0);
  return !(months >= 0) ? '' : months < 24 ? plural(months, 'month') : plural(Math.floor(months / 12), 'year');
}

renderers.profile = () => {
  $id('avatarBtn').innerHTML = avatarHTML() + icon('camera');
  $id('pName').textContent = APP.user.name || '';
  $id('pEmail').textContent = APP.user.email;
  $id('pVerified').innerHTML = APP.user.emailVerified ? verifiedMark(true) : '<button type="button" class="link" data-go="details">Confirm this email</button>';
  const u = APP.user, age = ageOf(u.dob);
  const facts = [['Recovery email', u.recoveryEmail], ['Phone', u.phone], ['Date of birth', u.dob && fmtDate(u.dob + 'T00:00')], ['Age', age], ['Gender', u.gender], ['Blood group', u.bloodGroup], ['Address', u.address], ['Emergency contact', [u.relation, u.emergencyContact].filter(Boolean).join(', ')], ['Notes', u.notes]];
  $id('pFacts').innerHTML = facts.map(([k, v]) => `<div><dt>${k}</dt><dd${v ? '' : ' class="unset"'}>${esc(v || 'Not set')}</dd></div>`).join('');
};

async function saveAvatar(avatar, avatarType) {
  Object.assign(APP, { avatar, avatarType });
  saveData();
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
    title: 'Your picture', confirm: '', cancel: '',
    html: `<button type="button" class="btn secondary" data-photo>${icon('camera')}Upload a photo</button><input type="file" id="photoFile" accept="image/*" hidden>
      <h3>Portraits</h3><div class="avatar-grid">${Object.keys(MHJ_AVATARS).map((id, i) => `<button type="button" data-pick="${id}" aria-label="Portrait ${i + 1}" aria-pressed="${APP.avatarType === 'avatar' && APP.avatar === id}">${portrait(id)}</button>`).join('')}</div>
      <h3>Your initials</h3><div class="avatar-grid six">${Object.entries(MHJ_COLORS).map(([id, c], i) => `<button type="button" data-initials="${id}" aria-label="Initials, colour ${i + 1}" aria-pressed="${!['photo', 'avatar'].includes(APP.avatarType) && (MHJ_COLORS[APP.avatar] ? APP.avatar : 'c1') === id}">${face(initials(), c)}</button>`).join('')}</div>`,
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

/* ---------- Personal details ---------- */

const DETAIL_FIELDS = { editName: 'name', editRecoveryEmail: 'recoveryEmail', editPhone: 'phone', editDob: 'dob', editBlood: 'bloodGroup', editAddress: 'address', editRelation: 'relation', editEmerg: 'emergencyContact', editNotes: 'notes' };

function drawEmailStates() {
  const u = APP.user, verify = kind => `<span>We send a 6-digit code to confirm it is yours.</span><button type="button" class="btn secondary compact" data-verify="${kind}">${icon('mail')}Confirm this email</button>`;
  $id('emailState').innerHTML = (u.emailVerified ? verifiedMark(true) : verify('primary')) + (u.pendingEmail ? `<span>Waiting for you to confirm ${esc(u.pendingEmail)}. Open the link we sent there.</span>` : '');
  $id('recoveryState').innerHTML = u.recoveryEmail ? (u.recoveryEmailVerified ? verifiedMark(true) : verify('recovery')) : '';
}

renderers.details = () => {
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
  $id('pUserId').textContent = APP.user.uid;
  drawEmailStates();
};

function showOtherRelation() { $id('otherRelationBox').hidden = $id('editRelation').value !== 'Other'; }

async function saveDetails() {
  const email = val('editEmail').toLowerCase(), recovery = val('editRecoveryEmail').toLowerCase();
  if (!checkFields([['editName', val('editName') ? '' : 'Please enter your name.'], ['editEmail', emailError(email)], ['editRecoveryEmail', emailError(recovery, true) || (recovery && recovery === email ? 'Please use a different email than your primary email.' : '')]])) return;
  const before = { ...APP.user }, changes = {};
  for (const [id, key] of Object.entries(DETAIL_FIELDS)) {
    const value = key === 'recoveryEmail' ? recovery : key === 'relation' && val(id) === 'Other' ? val('editRelationOther') || 'Other' : val(id);
    if (value !== (before[key] || '')) changes[key] = value;
  }
  const gender = pressedValues('editGender')[0] || '';
  if (gender !== (before.gender || '')) changes.gender = gender;
  const newRecovery = 'recoveryEmail' in changes;
  if (newRecovery) changes.recoveryEmailVerified = false;
  const newEmail = email !== before.email.toLowerCase();
  if (!Object.keys(changes).length && !newEmail) return showToast('Nothing was changed.');
  if (newEmail) {
    const done = await ask({
      title: 'Change your primary email', text: `We send a link to ${email}. Your email changes after you open it.`, confirm: 'Send link', html: passwordField('askPassword', 'Your password'),
      onConfirm: async v => {
        const current = await confirmPassword(v.askPassword);
        await current.verifyBeforeUpdateEmail(email);
        await userDoc(current.uid).set({ pendingEmail: email }, { merge: true });
        APP.user.pendingEmail = email;
      }
    });
    if (!done) return;
  }
  if (Object.keys(changes).length) {
    await userDoc(APP.user.uid).set(changes, { merge: true });
    Object.assign(APP.user, changes);
    saveData();
    const { recoveryEmail, recoveryEmailVerified, ...rest } = changes;
    if (Object.keys(rest).length) sendEmailTemplate('PROFILE_UPDATED', null, { oldProfile: before, newProfile: { ...before, ...rest } });
    if (newRecovery) sendEmailTemplate('RECOVERY_EMAIL_CHANGED', null, { oldEmail: before.recoveryEmail || 'None', newEmail: recovery || 'None' });
  }
  renderers.details();
  showToast(newEmail ? `Open the link we sent to ${email}.` : 'Changes saved.', 'success');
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
      go('details', null, { replace: true });
      showToast('Email verified.', 'success');
    }
  }));
}

/* ---------- Security ---------- */

renderers.security = () => {
  const on = hasPin(APP.user.uid);
  setSwitch('pinSwitch', on);
  $id('pinSwitchHelp').textContent = on ? 'On for this phone.' : 'Off. After 1 hour the app asks for your password.';
  $id('changePinBtn').hidden = !on;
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
  box.className = 'code-state';
  box.textContent = 'Checking…';
  $id('codeActions').hidden = true;
  $id('makeCodeBtn').hidden = true;
  try { backupInfo = (await userDoc(uid).collection('backupCodes').doc('current').get()).data() || null; }
  catch { box.textContent = 'This could not load. Check your internet and open this page again.'; return; }
  if (APP.user?.uid !== uid) return;
  const c = backupInfo, ready = c && !c.used, here = ready && keptCode()?.hash === c.hash;
  box.className = 'code-state ' + (ready ? 'ready' : c ? 'used' : 'missing');
  box.innerHTML = `${icon(ready ? 'verified' : 'key')}<div><b>${ready ? 'Your backup code is ready' : c ? 'Your backup code was used' : 'You have no backup code yet'}</b><small>${ready ? `${c.createdAt ? `Made on ${fmtDate(c.createdAt)}. ` : ''}${here ? 'It works once.' : 'It cannot be shown on this phone, because it was made on another phone or in an older version. Your saved copy still works.'}` : 'Make a new one, so you can always get back in.'}</small></div>`;
  $id('codeActions').hidden = !here;
  $id('makeCodeBtn').hidden = false;
  $id('makeCodeBtn').className = 'btn ' + (ready ? 'secondary' : 'primary');
  $id('makeCodeBtn').textContent = ready ? 'Make a new code' : 'Make a backup code';
}

const downloadCode = code => localDownload(`My Health Journal backup code\n${code}\nAccount: ${APP.user.email}\nMade: ${fmtDate(backupInfo?.createdAt || new Date())}\nIt works once. Keep it private.`, 'MHJ_backup_code.txt', 'text/plain');

async function askForCode(title, text, confirm, task) {
  let code = null;
  await ask({ title, text, confirm, html: passwordField('askPassword', 'Your password'), onConfirm: async v => {
    if (!v.askPassword) throw Error('Please enter your password.');
    await confirmPassword(v.askPassword);
    code = await task(v.askPassword);
  } });
  return code;
}

const showCode = (code, isNew) => ask({
  title: isNew ? 'Your new backup code' : 'Your backup code', text: isNew ? 'Save it somewhere outside this phone too, such as on paper.' : 'It works once. Keep it private.', confirm: 'Done', cancel: '',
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
    html: passwordField('askPassword', 'Your password') + pinField('askPin', 'New PIN') + pinField('askPin2', 'New PIN again'),
    onConfirm: async v => {
      if (pinError(v.askPin)) throw Error(pinError(v.askPin));
      if (v.askPin !== v.askPin2) throw Error('The two PINs are not the same.');
      const current = await confirmPassword(v.askPassword);
      await storePin(current.uid, v.askPin);
      markUnlocked(current.uid);
    }
  });
  if (!done) return;
  sendEmailTemplate(isChange ? 'PIN_CHANGE_CONFIRMATION' : 'PIN_ENABLED_TOGGLE_TURNED_ON');
  showToast(isChange ? 'Your new PIN is saved.' : 'Your PIN is on.', 'success');
  renderers[APP.currentScreen]?.(pageParam);
}

async function makeBackupCode() {
  const replacing = backupInfo && !backupInfo.used;
  const code = await askForCode(replacing ? 'Make a new code?' : 'Make a backup code', replacing ? 'Your old backup code stops working.' : 'It opens your account if you cannot get emails.', 'Make code', async password => {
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
  const code = await askForCode('View your backup code', 'Enter your password to see it.', 'Show code', openCode);
  if (code) await showCode(code, false);
}
async function saveBackupCode() {
  const code = await askForCode('Download your backup code', 'Enter your password to save it as a file.', 'Download', openCode);
  if (code) { downloadCode(code); showToast('Backup code downloaded.', 'success'); }
}

function setupProfile() {
  $id('avatarBtn').addEventListener('click', chooseAvatar);
  $id('logoutBtn').addEventListener('click', async () => {
    const waiting = pendingReadings.size && !navigator.onLine;
    if (!await ask({ title: 'Log out?', text: waiting ? 'You are offline. Some readings are only on this phone and sync after your next login here.' : 'You need your password to log in again.', confirm: 'Log out' })) return;
    busy($id('logoutBtn'), async () => { await logoutUser(); mhjWatchBell(); go('login', null, { replace: true }); });
  });
  $id('detailsForm').addEventListener('submit', e => { e.preventDefault(); busy(e.submitter, saveDetails); });
  $id('view-details').addEventListener('click', e => { const b = e.target.closest('[data-verify]'); if (b) verifyEmail(b.dataset.verify, b); });
  $id('editRelation').addEventListener('change', () => { showOtherRelation(); if (val('editRelation') === 'Other') $id('editRelationOther').focus(); });
  $id('copyId').addEventListener('click', () => copyText(APP.user.uid, 'User ID copied.'));
  $id('pinSwitch').addEventListener('click', async () => {
    if (!hasPin(APP.user.uid)) return setPin(false);
    if (!await ask({ title: 'Turn off the PIN?', text: 'After 1 hour the app will ask for your password.', confirm: 'Turn off' })) return;
    localStorage.removeItem(pinKey(APP.user.uid));
    sendEmailTemplate('PIN_DISABLED_TOGGLE_TURNED_OFF');
    renderers.security();
  });
  $id('changePinBtn').addEventListener('click', () => setPin(true));
  $id('passwordForm').addEventListener('submit', e => {
    e.preventDefault();
    const old = $id('oldPassword').value, next = $id('secPassword').value;
    if (!checkFields([['oldPassword', old ? '' : 'Please enter your current password.'], ['secPassword', passwordError(next) || (old === next ? 'Please choose a different password.' : '')]])) return;
    busy(e.submitter, async () => { const code = keptCode() ? await openCode(old).catch(() => null) : null; await changePassword(old, next); if (code) await keepCode(code, next).catch(console.error); e.target.reset(); drawChecklist('secPassword', 'secChecklist'); showToast('Your password is changed.', 'success'); }, 'oldPassword');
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
  $id('driveState').innerHTML = (connected ? verifiedMark(true, 'Connected') + `<span>${esc(APP.googleConnectedEmail || '')}</span>` : 'Not connected.') + (last ? `<span>Last backup: ${fmtWhen(last)}</span>` : '');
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
  if (email !== before) { localStorage.setItem('mhj:driveEmail:' + APP.user.uid, email); sendEmailTemplate('GOOGLE_DRIVE_CONNECTED', null, { driveEmail: email }); }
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
  sendEmailTemplate('DATA_EXPORT_READY', null, { exportType: 'PDF Report', savedTo });
}

const EXPORT_TITLES = { pdf: 'PDF report', csv: 'CSV file', backup: 'Backup file' };
function askExport(kind) {
  if (!APP.readings.length) return showToast('Record a reading first.', 'warning');
  if (kind === 'backup') return busy(document.querySelector('[data-export=backup]'), () => runExport('backup', APP.readings));
  let choice = '30';
  const today = isoDay(new Date()), first = isoDay(new Date([...APP.readings].sort(byNewest).at(-1).timestamp));
  ask({
    title: EXPORT_TITLES[kind], confirm: 'Make file',
    html: `<fieldset class="chips" id="exRange"><legend>Which dates?</legend>${[['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['all', 'Everything'], ['custom', 'Custom']].map(([v, t]) => `<button type="button" class="chip" data-value="${v}" aria-pressed="${v === choice}">${t}</button>`).join('')}</fieldset>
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
      if (!await ask({ title: 'Import this backup?', text: `It has ${plural(backup.readings.length, 'reading')}. Your current readings stay.`, confirm: 'Import' })) return;
      showToast(`${plural(importReadings(backup), 'new reading')} added.`, 'success');
    }).finally(() => { e.target.value = ''; });
  });
  $id('driveBtn').addEventListener('click', e => busy(e.currentTarget, async () => { isDriveConnected() ? (disconnectGoogle(), showToast('Google Drive is disconnected.')) : await connectDrive(); drawDrive(); }));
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
  $id('customDaysSave').addEventListener('click', () => {
    const n = Number(val('customDays'));
    if (setError('customDays', Number.isInteger(n) && n >= 1 && n <= 3650 ? '' : 'Please enter a whole number from 1 to 3650.')) saveEvery(n);
  });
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
  $id('recordsList').innerHTML = !list.length ? emptyState('file', 'No records yet', 'Add a prescription or a test report as a PDF file.')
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
      sendEmailTemplate('MEDICAL_RECORD_ADDED', null, { recordTitle: file.name, recordSize: `${Math.max(1, Math.round(file.size / 1024))} KB`, recordUploadedAt: record.uploadedAt, savedTo: result.userDrive ? 'your Google Drive' : 'the Administrator\u2019s Google Drive' });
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
  $id('activityList').innerHTML = !list.length ? emptyState('list', 'Nothing here yet', 'Every email we send for your account is listed here.')
    : `<div class="card">${list.map(l => `<div class="item"><div><b>${esc(EMAIL_TEMPLATES[l.template] || l.template)}</b><small>${fmtWhen(l.timestamp)}</small></div><span class="pill tone-${l.success ? 'good' : 'high'}">${l.success ? 'Sent' : 'Not sent'}</span></div>`).join('')}</div>`;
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
    if (await ask({ title: 'Remove from this phone?', text: 'Your readings stay safe in your account. You are logged out here.', confirm: 'Remove', onConfirm: clearThisDevice })) {
      mhjWatchBell(); $id('loginEmail').value = ''; openEntry(); showToast('Your data was removed from this phone.', 'success');
    }
  });
  $id('clearJournalBtn').addEventListener('click', async () => {
    if (await ask({
      title: 'Delete all readings?', text: `${plural(APP.readings.length, 'reading')} will be deleted for good.`, danger: true, confirm: 'Delete readings', cancel: 'Keep readings',
      html: saveFirst + '<div class="field"><label for="askWord">Type DELETE to confirm</label><input id="askWord" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>',
      onConfirm: async v => { if (v.askWord.toUpperCase() !== 'DELETE') throw Error('Please type DELETE.'); await clearJournal(await backupFirst(v.askBackup)); }
    })) { go('home'); showToast('All readings were deleted.', 'success'); }
  });
  $id('deleteAccountBtn').addEventListener('click', async () => {
    if (await ask({
      title: 'Delete your account?', text: 'Your profile and all readings are deleted for good. Files in Google Drive stay.', danger: true, confirm: 'Delete account', cancel: 'Keep account',
      html: saveFirst + passwordField('askPassword', 'Your password'),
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
  const table = (rows, head) => `<table class="range-table"><thead><tr><th>Range</th>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(([label, tone, ...cells]) => `<tr><td><span class="pill tone-${tone}">${label}</span></td>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const sources = list => `<p class="source">${list.map(([t, u]) => `<a class="link" href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}</p>`;
  const units = ['mg/dL', 'mmol/L'];
  const titles = { fasting: 'Fasting (8+ h without food)', pre_meal: 'Pre Meal (just before eating)', post_meal: 'Post Meal (1–2 h after eating)', bedtime: 'Bedtime (before sleep)', random: 'Random (any time)' };
  return `<section class="card"><h2>Blood pressure (BP)</h2><p class="hint">In mmHg. If systolic and diastolic are in different categories, the higher one counts.</p>${table(TABLES.bp, ['Systolic', 'Diastolic'])}<p class="hint">120/80 counts as Normal in this app. The American Heart Association is one point stricter: it calls BP normal below 120/80, a systolic of 120 Elevated, and a diastolic of 80 Stage 1.</p>${sources(SOURCES.bp)}</section>
    <section class="card"><h2>Blood glucose</h2><p class="hint">These are the ranges this app uses. Each category has its own, and they are never mixed.</p>${GLUCOSE_CATEGORIES.map((c, i) => `<details${i ? '' : ' open'}><summary><span><i class="dot-key" style="--c:${GLUCOSE_COLORS[c]}"></i>${titles[c]}</span>${icon('down')}</summary>${table(TABLES[c], units)}</details>`).join('')}<p class="hint">mg/dL ÷ 18 = mmol/L. To read more:</p>${sources(SOURCES.glucose)}</section>
    <section class="card"><h2>Pulse</h2><p class="hint">Beats per minute, at rest.</p>${table(TABLES.pulse, ['BPM'])}${sources(SOURCES.pulse)}</section>
    <p class="hint">These ranges are for most adults who are not pregnant. Your doctor may give you other targets.</p>`;
}

function drawEmailList() {
  const query = val('emailSearch').toLowerCase();
  const match = c => !query || `${EMAIL_TEMPLATES[c]} ${EMAIL_TRIGGERS[c].trigger} ${EMAIL_TRIGGERS[c].type}`.toLowerCase().includes(query);
  let count = 0;
  const html = EMAIL_GROUPS.map(([title, codes]) => {
    const found = codes.filter(match);
    count += found.length;
    return found.length ? `<section class="card"><h2>${esc(title)}</h2>${found.map(c => `<details class="email-item" data-code="${c}"><summary><span>${esc(EMAIL_TEMPLATES[c])}<small>${esc(EMAIL_TRIGGERS[c].trigger)}</small></span>${icon('down')}</summary><div class="email-body"></div></details>`).join('')}</section>` : '';
  }).join('');
  $id('emailCount').textContent = query ? `${plural(count, 'email')} found` : '';
  $id('emailList').innerHTML = html || emptyState('search', 'No email found', 'Try another word.');
}
renderers.emaillist = () => { if (!$id('emailList').innerHTML) drawEmailList(); };

function openEmailItem(item) {
  const code = item.dataset.code, box = item.querySelector('.email-body');
  if (box.innerHTML) return;
  const mail = renderEmailTemplate(code, { name: APP.user?.name || 'Sample Person', email: APP.user?.email || 'sample@example.com' }, mhjSampleData(code));
  const unused = EMAIL_NOT_IN_USE.includes(code);
  box.innerHTML = `<dl><div><dt>Subject</dt><dd>${esc(mail.subject)}</dd></div><div><dt>In the bell</dt><dd>${esc(mail.summary)}</dd></div><div><dt>Type</dt><dd>${EMAIL_TRIGGERS[code].type}${unused ? ', not in use yet' : ''}</dd></div></dl>`;
  const frame = document.createElement('iframe');
  frame.title = 'Example of this email';
  frame.setAttribute('sandbox', 'allow-same-origin'); // no scripts; needed only to measure the height
  frame.srcdoc = mail.htmlBody;
  frame.onload = () => { try { frame.contentDocument.querySelectorAll('a').forEach(a => { a.target = '_blank'; a.removeAttribute('href'); }); frame.style.height = Math.min(900, frame.contentDocument.documentElement.scrollHeight + 4) + 'px'; } catch { /* keeps the standard height */ } };
  box.append(frame);
  if (APP.isLoggedIn) box.insertAdjacentHTML('beforeend', `<button type="button" class="btn secondary compact" data-test="${code}">${icon('send')}Send me a test</button>`);
}

function setupEmailList() {
  $id('emailSearch').addEventListener('input', drawEmailList);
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
      const chip = e.target.closest('.chips .chip');
      if (chip && !chip.closest('#exRange')) {
        const box = chip.closest('.chips'), on = chip.getAttribute('aria-pressed') === 'true';
        if (!box.dataset.multi) for (const c of $$('.chip', box)) c.setAttribute('aria-pressed', 'false');
        chip.setAttribute('aria-pressed', String(!on));
        if (box.id === 'recTiming') { setError('recGlucose'); drawLive(); }
        if (box.id === 'regGender') setError('regGender');
      }
      return;
    }
    const { go: page, tab, record, trend, act, reveal } = t.dataset;
    if (page) go(page);
    else if (tab) { if (tab !== APP.currentScreen) go(tab); else scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (record) go('record', { metric: record });
    else if (trend) go('trends', { metric: trend });
    else if (reveal) {
      const input = $id(reveal), show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      t.innerHTML = icon(show ? 'eyeoff' : 'eye');
      t.setAttribute('aria-pressed', show);
    } else if (act === 'set-pin') setPin(false);
    else if (act === 'hide-pin-hint') { localStorage.setItem('mhj:noPinHint:' + APP.user.uid, '1'); renderers.home(); }
    else if (act === 'edit-reading') go('record', { edit: pageParam });
    else if (act === 'delete-reading') { const r = findReading(pageParam); goBack(); if (r) deleteReadings([r]); }
  });
  $id('backBtn').addEventListener('click', () => { if (APP.currentScreen === 'register' && regStep > 1) showRegStep(regStep - 1); else goBack(); });
  $id('bellBtn').addEventListener('click', () => go('notifications'));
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
  for (const input of $$('main input[type=email]')) input.addEventListener('blur', () => { if (input.value.trim()) setError(input.id, emailError(input.value.trim())); });
  for (const id of ['regName', 'editName']) $id(id).addEventListener('blur', e => { if (e.target.value === e.target.value.toLowerCase()) e.target.value = e.target.value.trim().replace(/(^|\s)\p{L}/gu, c => c.toUpperCase()); });
  document.addEventListener('input', e => { if (e.target.id && e.target.getAttribute('aria-invalid') && !e.target.closest('#recordForm')) setError(e.target.id); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { for (const end of [...waitingEnds]) end(); return; }
    scheduleLock();
    if (!APP.locked) { checkAutoBackup(); if (APP.isLoggedIn) flushSync(); }
  });
  addEventListener('online', () => { if (APP.isLoggedIn) flushSync(); });
  // Another open tab may have unlocked, or logged out.
  addEventListener('storage', e => { if (e.key?.startsWith('mhj:unlockedAt:') && APP.isLoggedIn && APP.locked && sessionLeft(APP.user.uid)) { hideLock(); scheduleLock(); window.mhjRefresh(); } });
  setInterval(() => checkAutoBackup(), 5 * 60000);
}

function endSplash() {
  $id('app').hidden = false;
  $id('splash').classList.add('done');
  setTimeout(() => $id('splash').remove(), 250);
}

async function start() {
  setupEverywhere(); setupLock(); setupAuthForms(); setupHistory(); setupRecord(); setupProfile(); setupBackup(); setupRecords(); setupDanger(); setupEmailList();
  $id('trendMetric').addEventListener('click', e => { if (e.target.dataset.value) { setPressed('trendMetric', [e.target.dataset.value]); renderers.trends(); } });
  $id('trendTiming').addEventListener('click', e => { if (e.target.dataset.value) { trendTiming = e.target.dataset.value; renderers.trends(); } });
  setupRange('trend', () => renderers.trends());
  $id('retryUploads').addEventListener('click', e => busy(e.currentTarget, async () => { await retryExports(); renderers.activity(); showToast('Saved to Google Drive.', 'success'); }));
  $id('logAll').addEventListener('click', e => busy(e.currentTarget, () => downloadLog('LOGS')));
  $id('logEmail').addEventListener('click', e => busy(e.currentTarget, () => downloadLog('EMAIL')));
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('Offline support:', e.message));
  if (!window.firebase) {
    $id('splash').insertAdjacentHTML('beforeend', '<p>No internet connection.</p><button type="button" class="btn primary" onclick="location.reload()">Try again</button>');
    return;
  }
  if (!firebase.apps.length) firebase.initializeApp(MHJ_FIREBASE);
  mhjInitPush();
  const shown = new Promise(r => setTimeout(r, 700)); // the pulse line, once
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
    current ? showLock() : go('welcome');
    showToast(plainError(e), 'error');
  }
  endSplash();
  // The account was closed or the password changed on another device.
  firebase.auth().onAuthStateChanged(u => { if (!u && APP.isLoggedIn) { clearState(); hideLock(); mhjWatchBell(); go('login', null, { replace: true }); } });
}

start();
