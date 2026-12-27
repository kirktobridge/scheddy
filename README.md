# Scheddy

A personal PWA that answers "when am I free?" from your (and your spouse's shared) Google Calendars, and tracks monthly metrics like date nights and unbooked evenings.

Everything runs in your browser — no backend, no database. Your OAuth token and settings live in `localStorage` on your phone.

## Features

- **Free** — your next N open morning/afternoon/evening slots over the coming 60 days, with relative day labels ("tomorrow", "next Thursday"), the bookings around partly-open slots, warnings when a free evening precedes an all-day event or pre-noon start, and notes for nearby holidays
- **Check** — "am I free this weekend / in July / June 20–25?" via quick chips, a month dropdown, and custom date pickers, with a free-slots view plus what's already booked
- **Metrics** — per-month counts for configurable keyword rules (e.g. events titled with "date" = date nights), plus unbooked evenings and free weekend days remaining
- **Settings** — pick which calendars block your time (all-day events like bill due dates never block), pick holiday calendars for proximity notes, light/dark mode, time windows, thresholds, and metric keywords

## One-time Google Cloud setup

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and create a project (e.g. "scheddy").
2. **APIs & Services → Library** → enable **Google Calendar API**.
3. **APIs & Services → OAuth consent screen** → External → fill in the app name and your email. Leave it in **Testing** mode and add your own Gmail address as a test user. No verification needed.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID** → type **Web application**. Add authorized JavaScript origins:
   - `http://localhost:5173` (development)
   - `https://kirktobridge.github.io` (the live site)
5. Copy the client ID (`xxxxx.apps.googleusercontent.com`). Either paste it into the app's Settings page, or bake it in at build time via `.env`:

   ```
   VITE_GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
   ```

Your wife's calendars are already shared with your account, so only your Google login is needed. Access tokens last ~1 hour; the app refreshes silently and may occasionally pop a one-tap Google prompt.

## Development

```bash
npm install
npm run icons     # regenerate PWA icons (committed in public/)
npm run dev       # http://localhost:5173
npm test          # vitest unit tests for the availability + metrics engines
npm run typecheck
npm run build     # production build in dist/
```

### Start / stop the dev server

On WSL, put the nvm Node first on `PATH` (plain `npm` resolves to the Windows binary):

```bash
export PATH="$HOME/.nvm/versions/node/v24.16.0/bin:$PATH"
```

Start it in the foreground (stop with **Ctrl+C**):

```bash
npm run dev
```

Or start it in the background and stop it later:

```bash
nohup npm run dev > /tmp/scheddy-dev.log 2>&1 &   # start; log in /tmp/scheddy-dev.log
kill $(lsof -ti :5173)                             # stop whatever is serving port 5173
```

Then open:

- <http://localhost:5173/?mock=1> — bundled demo data, no Google sign-in needed
- <http://localhost:5173/?mock=0> — your real calendars (mock mode is remembered until you pass `?mock=0`)

## Deploy

Every merge to `main` is published to <https://kirktobridge.github.io/scheddy/> by [live-site.yml](.github/workflows/live-site.yml). Google sign-in there needs `https://kirktobridge.github.io` in the OAuth client's authorized JavaScript origins.

Any other static host works too, as long as it uses HTTPS and its address is added the same way.

On your phone, open the deployed URL and **Add to Home Screen** — it installs as a standalone app.

## How "free" is computed

- Only calendars you check in Settings block time.
- All-day events (`start.date`), events marked Free (`transparency: transparent`), and cancelled events never block.
- A morning/afternoon/evening window counts as free when its longest contiguous open stretch is at least the configured threshold (default 75%) of the window. Partially open windows show as e.g. "6–10pm · partly booked".
