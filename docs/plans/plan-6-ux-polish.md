# Plan 6 — UX polish

**Backlog items:** B-11 (loading skeleton), B-12 (first-run onboarding),
B-14 (mock-mode badge)

> **Reworked 2026-12-06** against the shipped shell (Plan 14). Changes from the
> original draft: CheckPage and tab nav are gone (B-24, B-27), so the Settings
> entry point is App's `onSettings` toggle behind `CornerControls`; Plan 2
> shipped `authRequired` but **not** a discriminated error kind, so the setup
> state is still a bare string; the "mobile nav" the badge had to clear no
> longer exists.

> **Status:** complete — B-11, B-12 and B-14 ✅ 2026-12-06, built as written
> below. One deviation in B-11: the skeleton draws the month's real week count
> (5 or 6 rows) rather than a fixed 5×7, and copies QueryModeBar's two-row
> height, so the canvas lands without shifting (checked by screenshot).

## Problem

Three small friction points:

- A cold load shows a `Loading…` text `<Spinner />`
  ([src/pages/FreePage.tsx:820](../../src/pages/FreePage.tsx#L820)) where the
  canvas will be, even though the calendar's layout is known ahead of data.
- A brand-new user's first screen is "Pick your calendars in Settings first."
  rendered as an `ErrorBanner`
  ([src/hooks/useEvents.ts:20](../../src/hooks/useEvents.ts#L20),
  [FreePage.tsx:819](../../src/pages/FreePage.tsx#L819)). The canvas is
  suppressed because `error` is set, so the first impression is a red banner on
  an empty page with no button — the user has to discover the ⚙ corner icon.
- `?mock=1` demo data looks identical to real data.

## Approach

### B-12: first-run onboarding ✅

**Detect the state structurally, not by string.**

- In `useEvents`, add a `needsSetup: boolean` field to `EventsState`
  (alongside `authRequired`, same pattern). `fromCache` sets it `true` in the
  `required && !calendarKey` branch and leaves `error: null`, so the setup
  state stops being an error. Every other branch sets it `false`.
- Don't introduce a general error-`kind` union for this one case; if a third
  flag appears later, fold `authRequired`/`needsSetup` into a `kind` then.

**Give FreePage a way into Settings.**

- New optional prop on FreePage: `onOpenSettings?: () => void`. App passes
  `() => setTab('settings')` (not the toggle — the button only ever opens).
- If B-03 (Plan 3) lands first, this becomes `navigate('settings')` and the
  prop goes away; the card doesn't care which.

**Render a welcome card instead of the canvas.**

- New `src/components/WelcomeCard.tsx`, rendered by FreePage when
  `needsSetup`. It replaces the canvas rather than sitting over an empty
  calendar: with no blocking calendars every day would paint as free, which is
  a false answer, not a neutral one.
- Content: one-line description ("See when you're free — and when you're both
  free — from your Google Calendars"), the two steps (1. Sign in with Google,
  2. Pick which calendars block your time), and a primary **Open Settings**
  button wired to `onOpenSettings`.
- Variant by auth state, read once at render via `hasEverSignedIn()`
  ([src/auth/google.ts:85](../../src/auth/google.ts#L85)) — the same signal
  SettingsPage uses for its `signedIn` state: signed in → "Almost there —
  pick the calendars that block your time", step 1 shown as done.
- Layout-agnostic (one centered card, `max-w-lg`), so the frozen mobile path
  gets it for free; no `isDesktop` branch.
- `onStatus` should report `loading: false, stale: false` in this state so the
  corner refresh icon doesn't glow (it already does — just assert it).

### B-11: calendar skeleton ✅

- New `src/components/CalendarSkeleton.tsx`: month header, weekday row, and a
  grid of `animate-pulse` cells, one row per week of the month, sized to match `FreeCalendar`'s desktop
  single-month layout, so nothing shifts when data lands. Desktop only; the
  frozen mobile path keeps `<Spinner />`.
- FreePage renders it in place of `<Spinner />` only on cold load
  (`loading && events === null`). With B-01's cache, warm loads never hit this.
- Leave the rail column empty during the skeleton (no fake rail rows).

### B-14: mock badge ✅

- When `isMockMode()` ([src/api/mock.ts:43](../../src/api/mock.ts#L43)),
  render a small amber "demo data" chip inside `CornerControls`, left of the
  ↻ icon, with a `title` explaining `?mock=0` turns it off. The corner cluster
  is the only chrome, so the chip belongs there rather than in a `fixed`
  overlay. Visible on Settings too.
- Read once at render; mock mode is decided before first render in
  `main.tsx`.

## Files

- `src/hooks/useEvents.ts` (`needsSetup`), `src/pages/FreePage.tsx`,
  `src/App.tsx` (`onOpenSettings`), `src/components/CornerControls.tsx` (badge)
- New: `src/components/WelcomeCard.tsx`, `src/components/CalendarSkeleton.tsx`
- Tests: new `tests/onboarding.mock.test.tsx`; extend
  `tests/freeView.mock.test.tsx` (badge, skeleton)

## Testing

- `renderMock(<App />, { blockingCalendarIds: [] })` shows the welcome card,
  no `ErrorBanner`, no calendar grid; clicking **Open Settings** renders
  SettingsPage. Stub `hasEverSignedIn` (`vi.mock('../src/auth/google', …)`) to
  cover both variants.
- `useEvents` unit case: empty selection → `needsSetup: true, error: null`;
  explicit `[]` → `needsSetup: false` (the joint-calendar idle path).
- Mock render shows the "demo data" chip; it's absent when the mock flag is
  off (`tests/mockBadge.mock.test.tsx`).
- Cold load renders the skeleton before the fixtures resolve.
- Screenshot pass via the **visual-check** skill for the welcome card and the
  skeleton's layout-shift check, both themes.

## Risks / notes

- All three items are independent; land in any order, individually.
- `needsSetup` must not fire for the joint-calendar `useEvents` call that
  passes `[]` when off (FreePage comment at line 148) — that's why it keys on
  `required`, same as today's error.
