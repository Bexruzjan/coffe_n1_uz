'use strict';
// Ember & Root frontend: menu, cart, checkout. No innerHTML anywhere, so no XSS via data.
const API = document.currentScript.dataset.api || '';
const $ = (s) => document.querySelector(s);
const money = (c) => '$' + (c / 100).toFixed(2);
const cart = new Map(); // item id -> qty
let menu = { categories: [], items: [] };
let active = 'espresso';

// Tiny DOM helper: safe text, optional classes
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

const TAB_ON = 'bg-[var(--roast)] text-[var(--paper)]';
const TAB_OFF = 'border border-[var(--line)] bg-[var(--foam)] hover:border-[var(--caramel)]';

function renderTabs() {
  $('#tabs').replaceChildren(...menu.categories.map((c) => {
    const b = el('button', `head rounded-full px-5 py-2 font-semibold transition ${c.id === active ? TAB_ON : TAB_OFF}`, t(c.label));
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', c.id === active);
    b.onclick = () => { active = c.id; renderTabs(); renderGrid(); };
    return b;
  }));
}

function renderGrid() {
  $('#grid').replaceChildren(...menu.items.filter((i) => i.cat === active).map((i) => {
    const card = el('article', 'group flex flex-col justify-between rounded-2xl border border-[var(--line)] bg-[var(--foam)] p-6 transition hover:-translate-y-1 hover:border-[var(--caramel)]');
    const top = el('div');
    top.append(el('h3', 'head text-2xl font-bold', i.name), el('p', 'mt-2 text-[var(--bean)]', desc(i)));
    const row = el('div', 'mt-6 flex items-center justify-between');
    const add = el('button', 'head rounded-full border border-[var(--caramel)] px-5 py-2 font-semibold text-[var(--caramel)] transition hover:bg-[var(--caramel)] hover:text-white active:scale-95', t('Add'));
    add.setAttribute('aria-label', `${t('Add')}: ${i.name}`);
    add.onclick = () => { change(i.id, 1); add.textContent = t('Added'); setTimeout(() => (add.textContent = t('Add')), 900); };
    row.append(el('span', 'head text-xl font-bold', money(i.price)), add);
    card.append(top, row);
    return card;
  }));
}

function change(id, d) {
  const q = (cart.get(id) || 0) + d;
  q > 0 ? cart.set(id, Math.min(q, 20)) : cart.delete(id);
  renderCart();
  if (d > 0) { const c = $('#count'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
}

function renderCart() {
  let total = 0, n = 0;
  const rows = [...cart].map(([id, q]) => {
    const it = menu.items.find((i) => i.id === id);
    total += it.price * q; n += q;
    const li = el('li', 'flex items-center justify-between gap-3 py-4');
    li.append(el('span', 'head font-semibold', it.name));
    const ctl = el('span', 'flex items-center gap-3');
    const minus = el('button', 'h-9 w-9 rounded-full border border-[var(--line)] hover:border-[var(--caramel)]', '−');
    const plus = el('button', 'h-9 w-9 rounded-full border border-[var(--line)] hover:border-[var(--caramel)]', '+');
    minus.setAttribute('aria-label', `Remove one ${it.name}`); plus.setAttribute('aria-label', `Add one ${it.name}`);
    minus.onclick = () => change(id, -1); plus.onclick = () => change(id, 1);
    ctl.append(minus, el('span', 'w-5 text-center', q), plus, el('span', 'head w-20 text-right', money(it.price * q)));
    li.append(ctl);
    return li;
  });
  $('#cart').replaceChildren(...rows);
  $('#empty').hidden = cart.size > 0;
  $('#total').textContent = money(total);
  $('#count').textContent = n;
}

// Client-side validation mirrors the server (the server is still the real gatekeeper)
function validate(d) {
  if (!cart.size) return 'Add at least one item to your order.';
  if (d.name.trim().length < 2) return 'Please enter your name.';
  if (!/^\+?[0-9 ()-]{7,20}$/.test(d.phone.trim()) || d.phone.replace(/\D/g, '').length < 7) return 'Please enter a valid phone number.';
  return '';
}

$('#form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, msg = $('#msg'), btn = $('#send');
  const data = Object.fromEntries(new FormData(f));
  const err = validate(data);
  msg.className = 'min-h-[1.5rem] text-[var(--caramel)]';
  if (err) { msg.textContent = t(err); return; }

  btn.disabled = true; btn.textContent = t('Sending…'); msg.textContent = '';
  try {
    const res = await fetch(`${API}/api/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, items: [...cart].map(([id, qty]) => ({ id, qty })) }),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.error || 'Something went wrong. Please try again.');
    cart.clear(); renderCart(); f.reset();
    msg.className = 'min-h-[1.5rem] font-semibold text-[var(--roast)]';
    msg.textContent = `${t('Order received')}: ${out.id || ''}`;
  } catch (ex) {
    msg.textContent = t(ex.message);
  } finally {
    btn.disabled = false; btn.textContent = t('Place order');
  }
});

const pick = el('select', 'rounded-lg border border-[var(--line)] bg-[var(--foam)] px-1 py-1');
pick.setAttribute('aria-label', 'Language');
pick.append(new Option('RU', 'ru'), new Option('UZ', 'uz'), new Option('EN', 'en'));
pick.value = lang;
$('nav>div').prepend(pick);
pick.onchange = () => {
  lang = pick.value;
  try { localStorage.setItem('lang', lang); } catch {}
  translatePage();
  if (menu.categories.length) { renderTabs(); renderGrid(); renderCart(); }
};
translatePage();

(async function init() {
  try {
    const res = await fetch(`${API}/api/menu`);
    if (!res.ok) throw new Error('menu');
    menu = await res.json();
    active = menu.categories[0].id;
    renderTabs(); renderGrid(); renderCart();
  } catch {
    $('#grid').textContent = t('The menu could not be loaded. Please refresh the page.');
  }
})();
