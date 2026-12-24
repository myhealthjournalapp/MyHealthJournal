/* =================================================================
   My Health Journal: the app's own keys.
   PIN fields get a number pad. Password fields on a phone get numbers, letters and signs.
   The field keeps the focus, so a real keyboard and pasting still work.
   ================================================================= */
'use strict';

const mhjKeys = (() => {
  const canShow = 'showPopover' in HTMLElement.prototype;
  const onPhone = () => matchMedia('(pointer: coarse)').matches;
  const sign = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const LETTERS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const SIGNS = ['1234567890', '@#$%&*-+()', '!"\':;/?_=~', '[]{}<>\\|'];
  let box, field = null, page = 'letters', upper = false, repeat = null, ownTap = false;

  const kindOf = input => input.dataset.keys;
  const safe = c => c.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const key = c => `<button type="button" tabindex="-1" data-key="${safe(c)}">${safe(c)}</button>`;
  const act = (name, label, inner, cls = '') => `<button type="button" tabindex="-1" class="k-act ${cls}" data-do="${name}" aria-label="${label}">${inner}</button>`;

  /* Marks every password and PIN field inside root, before it gets the focus. */
  function prepare(root = document) {
    if (!canShow) return;
    for (const input of root.querySelectorAll('input[type=password]')) {
      const pin = input.maxLength === 5;
      if (!pin && !onPhone()) continue;
      input.dataset.keys = pin ? 'pin' : 'text';
      input.setAttribute('inputmode', 'none');
    }
  }

  function draw() {
    const pin = kindOf(field) === 'pin';
    box.className = 'keys ' + (pin ? 'keys-pin' : 'keys-text');
    if (pin) {
      const finger = field.id === 'lockPin' && document.getElementById('lockFinger').dataset.ready;
      box.innerHTML = `<div class="k-pad">${[...'123456789'].map(key).join('')}${finger ? act('finger', 'Fingerprint', sign('finger')) : '<span></span>'}${key('0')}${act('back', 'Delete', sign('erase'))}</div>`;
      return;
    }
    const rows = (page === 'signs' ? SIGNS : LETTERS).map(r => [...(upper && page !== 'signs' ? r.toUpperCase() : r)]);
    const swap = page === 'signs' ? act('letters', 'Letters', 'ABC', 'wide') : act('signs', 'Signs', '#+=', 'wide');
    box.innerHTML = `<div class="k-top"><button type="button" tabindex="-1" data-do="phone">Use Phone Keyboard</button>${act('hide', 'Hide the keys', sign('down'))}</div>
      ${rows.slice(0, 3).map(r => `<div class="k-row">${r.map(key).join('')}</div>`).join('')}
      <div class="k-row">${page === 'signs' ? '' : act('shift', 'Capital letters', sign('shift'), 'mid' + (upper ? ' on' : ''))}${rows[3].map(key).join('')}${act('back', 'Delete', sign('erase'), 'mid')}</div>
      <div class="k-row">${swap}${page === 'signs' ? key(',') + key('^') : key('@')}<button type="button" tabindex="-1" class="k-space" data-key=" " aria-label="Space">Space</button>${page === 'signs' ? key('`') : ''}${key('.')}${act('enter', 'Continue', sign('check'), 'wide go-key')}</div>`;
  }

  function place() {
    const root = field.closest('dialog') || document.body;
    if (!box) {
      box = document.createElement('div');
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', 'Keys');
      box.setAttribute('popover', 'manual');
      // Pressing a key must not take the focus from the field.
      box.addEventListener('pointerdown', e => { e.preventDefault(); ownTap = true; press(e); });
      box.addEventListener('mousedown', e => e.preventDefault());
      box.addEventListener('click', e => { if (!e.detail) press(e); }); // screen readers
      for (const end of ['pointerup', 'pointercancel', 'pointerleave']) box.addEventListener(end, () => clearInterval(repeat));
    }
    if (box.parentNode !== root) { if (box.matches(':popover-open')) box.hidePopover(); root.append(box); }
    draw();
    const fresh = !box.matches(':popover-open');
    if (fresh) { box.showPopover(); box.classList.add('k-in'); }
    document.documentElement.style.setProperty('--kb', box.offsetHeight + 'px');
    field.scrollIntoView({ block: 'center', behavior: root === document.body ? 'smooth' : 'auto' });
  }

  function hide() {
    field = null;
    clearInterval(repeat);
    if (box?.isConnected && box.matches(':popover-open')) box.hidePopover();
    document.documentElement.style.removeProperty('--kb');
  }

  function changed() { field.dispatchEvent(new Event('input', { bubbles: true })); }

  function put(text) {
    const limit = field.maxLength > 0 ? field.maxLength : 200, a = field.selectionStart, b = field.selectionEnd;
    if (field.value.length - (b - a) >= limit) return;
    field.setRangeText(text, a, b, 'end');
    changed();
    if (field && kindOf(field) === 'pin' && field.value.length === limit) {
      const all = [...(field.form?.querySelectorAll('input[data-keys=pin]') || [])], next = all[all.indexOf(field) + 1];
      if (next && !next.value && next.offsetParent) next.focus();
    }
  }

  function erase() {
    if (!field) return clearInterval(repeat);
    const a = field.selectionStart, b = field.selectionEnd;
    if (a === b && !a) return;
    field.setRangeText('', a === b ? a - 1 : a, b, 'end');
    changed();
  }

  function press(e) {
    const b = e.target.closest('button');
    if (!b || !field) return;
    navigator.vibrate?.(8);
    if (b.dataset.key) {
      put(b.dataset.key);
      if (upper && field && page === 'letters') { upper = false; draw(); }
      return;
    }
    switch (b.dataset.do) {
      case 'back': erase(); clearInterval(repeat); if (e.type === 'pointerdown') { let n = 0; repeat = setInterval(() => { if (++n > 4) erase(); }, 90); } break;
      case 'shift': upper = !upper; draw(); break;
      case 'signs': case 'letters': page = b.dataset.do; draw(); break;
      case 'hide': field.blur(); break;
      case 'finger': document.getElementById('lockFinger').click(); break;
      case 'enter': field.form?.requestSubmit(field.form.querySelector('button:not([type=button])') || undefined); break;
      case 'phone': { // only for this field, until it loses the focus
        const input = field;
        input.dataset.phone = '1';
        input.setAttribute('inputmode', 'text');
        hide();
        input.blur();
        input.focus();
      }
    }
  }

  document.addEventListener('focusin', e => {
    const input = e.target;
    if (!input.dataset?.keys || input.dataset.phone || input.readOnly) return;
    field = input; page = 'letters'; upper = false;
    place();
  });
  // While a finger or the mouse is still down, the keys stay, so the button under it does not move away.
  let down = false;
  document.addEventListener('pointerdown', () => { down = true; ownTap = false; }, true);
  // When a key closes the keys, the end of that same tap must not press what lies underneath.
  document.addEventListener('click', e => {
    if (ownTap && e.detail && !box.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); }
    ownTap = false;
  }, true);
  for (const end of ['pointerup', 'pointercancel']) document.addEventListener(end, () => { down = false; }, true);
  const whenUp = task => { if (!down) return setTimeout(task, 0); setTimeout(() => whenUp(task), 60); };

  document.addEventListener('focusout', e => {
    const input = e.target;
    whenUp(() => {
      if (document.activeElement === input) return;
      if (input.dataset?.phone) { delete input.dataset.phone; input.setAttribute('inputmode', 'none'); }
      if (field && document.activeElement !== field) hide();
    });
  });
  return { prepare, hide };
})();
