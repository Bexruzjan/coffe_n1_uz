'use strict';
const $ = (s) => document.querySelector(s);
const PICKUP = { 'As soon as possible': ['как можно скорее', 0], 'In 15 minutes': ['через 15 минут', 15], 'In 30 minutes': ['через 30 минут', 30], 'In 1 hour': ['через 1 час', 60] };
let pw = sessionStorage.getItem('pw') || '', orders = [], view = 'new', known, timer, audio;
const api = (url, opt = {}) => fetch(url, { ...opt, headers: { 'Content-Type': 'application/json', 'X-Admin': encodeURIComponent(pw) } });
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const clock = (ms) => new Date(ms).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

function beep() {
  if (!audio || audio.state !== 'running') return;
  const o = audio.createOscillator();
  o.frequency.value = 880; o.connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.4);
}
// browsers allow sound only after a tap
document.addEventListener('click', () => { audio ||= new AudioContext(); audio.resume(); });

function card(o) {
  const [label, min] = PICKUP[o.pickup] || [o.pickup, 0];
  const due = o.time + min * 60000;
  const a = el('article', null, !o.done && Date.now() > due + 10 * 60000 ? 'late' : '');
  const list = el('ul'); list.append(...o.lines.map((l) => el('li', l.replace(/^• /, ''))));
  const phone = el('a', o.phone); phone.href = 'tel:' + o.phone.replace(/[^+\d]/g, '');
  const who = el('p', o.name + ' · '); who.append(phone);
  const b = el('button', o.done ? 'Вернуть в новые' : '✓ Готово', o.done ? '' : 'main');
  b.onclick = async () => {
    b.disabled = true;
    try {
      const r = await api(`/api/admin/orders/${o.id}`, { method: 'POST', body: JSON.stringify({ done: !o.done }) });
      if (!r.ok) throw new Error();
      load();
    } catch { b.disabled = false; $('#info').textContent = 'Не удалось сохранить, попробуйте ещё раз.'; }
  };
  a.append(el('h2', `№${o.id}`), el('p', `Забрать к ${clock(due)} (${label})`), list, el('h3', o.total), who);
  if (o.note) a.append(el('p', o.note, 'note'));
  a.append(el('p', `Принят ${new Date(o.time).toLocaleDateString('ru-RU')} в ${clock(o.time)}`), b);
  return a;
}

function render() {
  const q = $('#q').value.trim().toLowerCase();
  document.querySelectorAll('[data-v]').forEach((b) => {
    b.className = b.dataset.v === view ? 'on' : '';
    b.querySelector('b').textContent = orders.filter((o) => o.done === (b.dataset.v === 'done')).length;
  });
  const shown = orders.filter((o) => (q ? `${o.id} ${o.name} ${o.phone}`.toLowerCase().includes(q) : o.done === (view === 'done')));
  if (view === 'new') shown.reverse(); // oldest first: make it first
  $('#list').replaceChildren(...(shown.length ? shown.map(card) : [el('p', 'Здесь пока пусто.')]));
}

function logout(message) {
  clearTimeout(timer); pw = ''; orders = []; known = undefined;
  sessionStorage.removeItem('pw'); $('#pw').value = '';
  $('#login').hidden = false; $('#panel').hidden = true; $('#list').replaceChildren();
  $('#info').textContent = message; document.title = 'Заказы';
}

async function load() {
  clearTimeout(timer);
  if (!pw) return;
  try {
    const r = await api('/api/admin/orders');
    if ([401, 429, 503].includes(r.status)) return logout((await r.json()).error);
    if (!r.ok) throw new Error();
    orders = await r.json();
    if (!pw) return;
    if (known && orders.some((o) => !known.has(o.id))) beep();
    known = new Set(orders.map((o) => o.id));
    sessionStorage.setItem('pw', pw);
    $('#login').hidden = true; $('#panel').hidden = false; $('#info').textContent = '';
    const n = orders.filter((o) => !o.done).length;
    document.title = n ? `(${n}) Заказы` : 'Заказы';
    render();
  } catch { $('#info').textContent = 'Нет связи с сервером, пробую снова…'; }
  clearTimeout(timer);
  timer = setTimeout(load, 10000);
}

$('#login').onsubmit = (e) => { e.preventDefault(); pw = $('#pw').value; load(); };
$('#eye').onclick = () => { const p = $('#pw'); p.type = p.type === 'password' ? 'text' : 'password'; $('#eye').textContent = p.type === 'password' ? 'Показать' : 'Скрыть'; };
$('#out').onclick = () => logout('');
document.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { view = b.dataset.v; $('#q').value = ''; render(); }));
$('#q').oninput = render;
load();
