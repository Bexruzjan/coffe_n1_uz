# Ember & Root: coffee shop site with Telegram orders

One Node.js app: Express serves the static site (`public/`) and the API (`/api/menu`, `/api/order`).
Prices live in `menu.json`; the server recalculates every total, so the browser can't change a price.

## 1. Create the Telegram bot (2 minutes)
1. In Telegram, open **@BotFather**, send `/newbot`, follow the prompts, copy the **token**.
2. Open your new bot and press **Start** (or add it to your channel/group as an admin).
3. Get the chat ID: send any message to the bot, then open
   `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy `chat.id`
   (channels and groups start with `-100`).

## 2. Run locally
```bash
npm install
cp .env.example .env     # then paste your token and chat ID into .env
npm start                # http://localhost:3000
```
Add items, fill in the form, and the order arrives in Telegram.

## 3. Deploy free: single app on Render (recommended)
1. Push this folder to a GitHub repo (`.env` is git-ignored).
2. On render.com: **New → Web Service** → pick the repo. Runtime Node, build `npm install`, start `npm start`, plan **Free**. (Or use **Blueprint** with the included `render.yaml`.)
3. Under **Environment**, add `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`.
4. Deploy. Your site is live at `https://<name>.onrender.com`.

Free tier note: Render sleeps idle apps, so the first visit after a pause takes ~30 to 60 seconds. A free uptime pinger hitting `/healthz` every 10 minutes keeps it awake.
Railway works the same way (set the same two variables, start command `npm start`).

## 4. Optional: frontend on Vercel/Netlify, backend on Render
1. Deploy the backend to Render as above and add `ALLOWED_ORIGIN=https://your-site.vercel.app`.
2. In `public/index.html`, set `data-api="https://<name>.onrender.com"` on the `app.js` script tag.
3. Deploy the `public/` folder as a static site (no build step). Note the CSP header comes from the Node server, so a separately hosted frontend should add its own headers.

## Security summary
- Server validates, trims and length-caps every field; ignores client prices; whitelists pickup options and item IDs.
- All user text is HTML-escaped before it goes to Telegram; the frontend never uses `innerHTML`.
- Rate limits: 60 requests/min on the API, 5 orders per 15 minutes per IP. Hidden honeypot field traps bots.
- `helmet` sets security headers and a Content-Security-Policy; JSON body limited to 10 KB.
- Secrets live only in `.env` / hosting environment variables.

## Customize
Edit `menu.json` for items and prices, brand colors in the `:root` block of `index.html`, copy in the HTML. Raise the order limit in `server.js` if your shop needs it.

## Orders panel
Set `ADMIN_PASSWORD` (long, unique) and open `/admin.html`. Orders are stored in `data/orders.json`; on Render free this file is lost on restart or redeploy. Serve the panel from the Node app itself.
