'use strict';
// Ember & Root: Express server. Serves the static site and handles orders.
require('dotenv').config();
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const menu = require('./menu.json');

const { TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: CHAT, ALLOWED_ORIGIN } = process.env;
const PORT = process.env.PORT || 3000;
if (!TOKEN || !CHAT) console.warn('WARNING: TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not set. Orders will fail.');

const app = express();
app.set('trust proxy', 1); // Render/Railway sit behind a proxy; needed for correct client IPs

// Security headers + Content Security Policy (allows only what the site loads)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://cdn.tailwindcss.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'], // Tailwind CDN injects styles
      fontSrc: ['https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
    },
  },
}));
app.use(express.json({ limit: '10kb' })); // small body limit blocks oversized payloads

// Optional CORS, only when the frontend lives on another domain
if (ALLOWED_ORIGIN) {
  app.use('/api', (req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET,POST',
    });
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
}

// Rate limits: general API, and a much stricter one for placing orders
app.use('/api', rateLimit({ windowMs: 60e3, limit: 60, standardHeaders: true, legacyHeaders: false }));
const orderLimiter = rateLimit({
  windowMs: 15 * 60e3, limit: 5, skipFailedRequests: true, // typos don't use up the limit
  standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many orders from this connection. Please try again in a few minutes.' },
});

// ---- Helpers ----
// Strip control chars and angle brackets, collapse whitespace, cap length
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
// Telegram HTML parse mode only needs these three escaped
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const money = (cents) => '$' + (cents / 100).toFixed(2);
const catalog = new Map(menu.items.map((i) => [i.id, i]));
const PICKUP = { asap: 'As soon as possible', 15: 'In 15 minutes', 30: 'In 30 minutes', 60: 'In 1 hour' };

// ---- Order storage (JSON file) ----
const FILE = path.join(__dirname, 'data', 'orders.json');
let orders = [];
try { orders = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
function save() {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE + '.tmp', JSON.stringify(orders));
  fs.renameSync(FILE + '.tmp', FILE);
}

// ---- Admin ----
const hash = (s) => crypto.createHash('sha256').update(String(s)).digest();
const adminLimiter = rateLimit({ windowMs: 15 * 60e3, limit: 10, skipSuccessfulRequests: true, message: { error: 'Слишком много попыток. Подождите 15 минут.' } });
app.use('/api/admin', adminLimiter, (req, res, next) => {
  const pass = process.env.ADMIN_PASSWORD;
  if (!pass) return res.status(503).json({ error: 'На сервере не задан ADMIN_PASSWORD.' });
  if (!crypto.timingSafeEqual(hash(req.get('X-Admin')), hash(encodeURIComponent(pass)))) return res.status(401).json({ error: 'Неверный пароль.' });
  res.set('Cache-Control', 'no-store');
  next();
});
app.get('/api/admin/orders', (req, res) => res.json(orders));
app.post('/api/admin/orders/:id', (req, res) => {
  const o = orders.find((x) => x.id === req.params.id);
  if (!o) return res.sendStatus(404);
  o.done = Boolean(req.body?.done);
  save();
  res.json({ ok: true });
});

// ---- Routes ----
app.get('/healthz', (req, res) => res.send('ok'));
app.get('/api/menu', (req, res) => res.json(menu));

app.post('/api/order', orderLimiter, async (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({ ok: true }); // honeypot: bots fill hidden fields; pretend success

  const name = clean(b.name, 60);
  const phone = clean(b.phone, 20);
  const note = clean(b.note, 300);
  const pickup = Object.hasOwn(PICKUP, b.pickup) ? b.pickup : null;

  if (name.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
  if (!/^\+?[0-9 ()-]{7,20}$/.test(phone) || phone.replace(/\D/g, '').length < 7) return res.status(400).json({ error: 'Please enter a valid phone number.' });
  if (!pickup) return res.status(400).json({ error: 'Please choose a pickup time.' });
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 20) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }

  // Prices come from OUR menu, never from the client, so they can't be tampered with
  let total = 0;
  const lines = [];
  for (const row of b.items) {
    const item = catalog.get(row?.id);
    const qty = Number.parseInt(row?.qty, 10);
    if (!item || !(qty >= 1 && qty <= 20)) return res.status(400).json({ error: 'Your cart contains an invalid item.' });
    total += item.price * qty;
    lines.push(`• ${qty}× ${item.name}: ${money(item.price * qty)}`);
  }

  const id = Date.now().toString(36).slice(-6).toUpperCase();
  try {
    orders.unshift({ id, time: Date.now(), lines, total: money(total), name, phone, pickup: PICKUP[pickup], note, done: false });
    orders.length = Math.min(orders.length, 500);
    save();
  } catch (err) {
    orders.shift();
    console.error('Order save failed:', err.message);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
  const text = [
    `☕ <b>New order #${id}</b>`, '',
    ...lines.map(esc), '',
    `<b>Total:</b> ${money(total)}`,
    `<b>Name:</b> ${esc(name)}`,
    `<b>Phone:</b> ${esc(phone)}`,
    `<b>Pickup:</b> ${PICKUP[pickup]}`,
    note ? `<b>Note:</b> ${esc(note)}` : null,
  ].filter((l) => l !== null).join('\n');

  try {
    const r = await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: CHAT, text, parse_mode: 'HTML' }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error(`Telegram responded ${r.status}`);
    res.json({ ok: true, id });
  } catch (err) {
    console.error('Order delivery failed:', err.message); // never log the token
    res.json({ ok: true, id }); // the order is already saved and visible in the admin panel
  }
});

app.use(express.static(path.join(__dirname, 'public')));
// Broken or oversized JSON: short answer instead of a stack trace
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  res.status(err.status || 500).json({ error: 'Invalid request.' });
});
app.listen(PORT, () => console.log(`Ember & Root running on http://localhost:${PORT}`));
