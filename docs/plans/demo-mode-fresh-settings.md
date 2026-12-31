# Demo mode keeps up with real mode

## Goal

The user's words: "the site under mock=0 seems to have updates that the mock=1 site does
not, e.g. some colored layers icons like unbooked evenings." Opening `?mock=1` must show
what the shipped app shows today, with the same layer icons and colours (violet Unbooked
evenings, amber Free weekend days, gold Top picks, red Days to protect) as `?mock=0`.

## What the code says (2026-12-31)

- A fresh switch into demo mode already works: `tests/defenseRail.mock.test.tsx` checks the
  violet evening shade, and `markerColor` (`src/lib/markerColors.ts`) falls back to the
  built-in colours when `settings.metricColors` has no entry.
- But `initMockMode` (`src/api/mock.ts`) only writes the demo settings on the *first* switch
  into demo mode. If the browser is already in demo mode, it keeps the saved demo settings
  and only fixes the partner name (B-77). So demo settings saved weeks ago (old appearance
  tokens, a `metricColors` entry set while playing in demo, old metric rules) stay forever,
  while real mode has moved on. That is the likely reason the two differ.

## Approach

1. Reproduce first: in a test, save old-style demo settings (for example a gray
   `metricColors.evenings`, or settings from an older version) with the demo flag on, load
   with `?mock=1`, and check the Unbooked evenings legend icon and shade colour. If the
   cause turns out to be something else (say a stale service worker), fix that cause
   instead and note it in the journal.
2. Fix: whenever the URL says `?mock=1` explicitly, rebuild the demo settings from
   `DEFAULT_SETTINGS` + `mockSettings()`, even when already in demo mode. Keep the real
   settings backup untouched (don't overwrite it with the demo settings).
3. Then take `mock` out of the address bar: right after `initMockMode` applies the param
   (`?mock=1` or `?mock=0`), call `history.replaceState` with the same path and hash but
   without `mock`, keeping any other query params. Today nothing removes it (`src/main.tsx`
   doesn't, and `src/hooks/useHashRoute.ts` keeps `location.search` when it changes the
   hash), so without this every reload or bookmark of a `?mock=1` page would wipe what the
   user just changed in demo mode. The saved flag (`scheddy.mock`) already keeps demo mode
   on once the param is gone, and a load without the param keeps the saved demo settings.
4. Tests: a mock test that starts from stale demo settings and shows the coloured icons
   after `?mock=1`; a test that after `?mock=1` the URL no longer has `mock` (the hash and
   other params stay), and that a second load without the param keeps a changed demo
   setting; the existing mock-mode on/off backup tests (`tests/settingsLoad.test.ts`) still
   pass.

## Out of scope

- New demo data or fixtures.
- Changing real-mode settings or the backup/restore behaviour of `?mock=0`.
