# Architecture

One-page map for working on scheddy. See [CLAUDE.md](../CLAUDE.md) for
commands/workflow and [BACKLOG.md](BACKLOG.md) for the roadmap.

## Shape

No backend. The browser talks straight to the Google Calendar API with a
GIS-issued OAuth token; everything else (settings, token) is localStorage.
Deployable to any static host; installable as a PWA.

```
Google Calendar API ── src/api/calendar.ts ── src/hooks/useEvents.ts ─┐
        (or src/api/mock.ts when ?mock=1)                            │
                                                                      ▼
   settings (src/store/settings.ts, localStorage) ──▶ pages compose PURE ENGINES:
                                                      src/lib/* (no React, no IO)
                                                                      │
                                                                      ▼
                                              components render the results
```

## Layers

| Layer | Where | Rules |
|-------|-------|-------|
| API | [src/api/calendar.ts](../src/api/calendar.ts), [src/api/mock.ts](../src/api/mock.ts), [src/api/snapshotStore.ts](../src/api/snapshotStore.ts) | Only place that fetches or persists to IndexedDB (event cache; metric history, B-21/B-16 — counts only, never event data). Every entry point short-circuits to mock fixtures when `isMockMode()`. Built-in calendars (`builtin:` ids, B-50 — today just "US bank holidays", [src/lib/builtinCalendars.ts](../src/lib/builtinCalendars.ts)) are answered locally by `listEventsMulti` / `getCachedEventsMulti`, in mock mode too, never fetched or cached; they are rows in the Settings → Calendars list only (B-105; grouping in `calendarGroup`, [src/lib/calendarRoles.ts](../src/lib/calendarRoles.ts)), never in `listCalendars` or a write-target picker, and `createEvent` refuses them. **POST-only write path**: `createEvent` is the sole mutation; no update/delete exists on purpose. |
| Auth | [src/auth/google.ts](../src/auth/google.ts) | GIS token client; scopes `calendar.readonly` + `calendar.events` only. Token in localStorage, ~1 h expiry, silent refresh with one 401 retry in the API layer. When silent refresh fails, `getAccessToken` throws `AuthRequiredError` → `useEvents` sets `authRequired` → the error banner offers gesture-driven re-auth (`useReauth`). |
| Settings | [src/store/settings.ts](../src/store/settings.ts) | Single `Settings` object via `useSyncExternalStore`; `updateSettings(patch)` persists and notifies. Shape changes are versioned (`settingsVersion` + `MIGRATIONS`); `normalize` migrates and leniently merges over defaults on load and on import. `serializeSettings` / `parseSettingsImport` back the export/import in Settings → Account (B-04). |
| Engines | [src/lib/](../src/lib/) | Pure functions, no React, no IO — the part that must stay unit-testable. New scheduling logic goes here first. `whatIf.ts` (B-22) simulates one tentative event by rerunning the other engines and diffing; keep new engines callable from it (pure inputs in, JSON-friendly output). |
| Hooks | [src/hooks/](../src/hooks/) | Bridge: fetching (`useEvents`), derived state (`useBusy` busy-interval sets, `useRelationshipOverlays` mutual-free/date candidates, `useMetrics`, `useHorizon`, `useCountdown` scarcity countdown, `useMonthlyHistory` month-close + backfill, `useDailySnapshots` daily availability snapshots for velocity, `useBudgets` B-15 budget status incl. an elapsed-days fetch, `useRituals` B-20 cadenced-rule rhythms from one shared year-back scan; engine in `lib/rituals.ts`), query lens (`useQueryMode` — range/window state over the canvas), share basket (`useShareBasket` — B-18 composer state; phrasing in `lib/shareText.ts`), environment (`useMediaQuery` — defaults desktop under jsdom). |
| Pages | [src/pages/](../src/pages/) | Free (main calendar + query layer) and Settings (card grid of panels in [src/pages/settings/](../src/pages/settings/)). [src/App.tsx](../src/App.tsx) swaps between them by URL hash (`#/`, `#/settings`, `#/settings/<tab>` for one tab, B-43; B-03, [src/hooks/useHashRoute.ts](../src/hooks/useHashRoute.ts)) and hosts the fixed top bar ([src/components/CornerControls.tsx](../src/components/CornerControls.tsx), B-103: name, DEMO, refresh, light/dark, Appearance, gear; "‹ Calendar" in Settings); there is no tab nav (B-27). The old Check page dissolved into a query lens on the Free canvas (B-24); B-130 removed its free-time search (presets, Pick dates, time-of-day filter, results list — see VISION.md, don't rebuild it), so the only lens left is **Plan Vacation** (was Getaway, then Travel Planner until B-134; code keeps the `TravelPlanner` / `getaway` names; [src/components/TravelPlanner.tsx](../src/components/TravelPlanner.tsx)): a solid button above the day card in the `getaway.window` colour with `onAccentColor` text (B-134) that opens a panel in its place in the left column, closed by ✕ or Esc. Its state round-trips through `#/?trip=N&lenient=1&from=YYYY-MM-DD&to=YYYY-MM-DD&both=1` (`useQueryMode`, B-17; old `preset=`, `month=`, `windows=` and `from=&to=` links without `trip` are ignored and land on the plain calendar; `from`/`to` is the When range, B-131, picked on a small range calendar in the panel — `resolveRange` moves a passed first day to tomorrow, treats a wholly passed range as unpicked (tomorrow to the horizon) and caps it at 365 days; an old `ahead=D` link, B-52, reads as tomorrow to today+D — a range past the horizon widens the canvas and its fetches while the planner is open, the only query that goes past the horizon; engine in `src/lib/trips.ts` — B-141: a clear stretch gives several options (`stretchOptions`: fewest PTO first, then earliest, never overlapping, starts at least a week apart), each identified by `tripKey` (its first day), and `TripResults` lists them all (no cut), as a flat list within one month or for three trips or fewer, else top picks (only over more than three months) and a row per month (`groupTrips`) that opens on click and turns the calendar there; leave counting with hybrid home days in `src/lib/leave.ts`, B-41 — home days apply only when `workLocation` is hybrid, via `leaveRules()` in the settings store, B-60 (code says "leave", the UI says "PTO" everywhere since B-59; settings keys stay `leave*` so saved settings and exports keep working) — days off come from the "Day off" calendars (`dayOffCalendarIds`, B-50), which also make work shifts on them block (B-31), while "Holiday" calendars only give notes; the leave balance ledger and planned time off in `src/lib/leaveBalance.ts`, B-42 — kept in hours since B-49, each leave day taking "Hours in a workday"; planned leave comes from its own fetch spanning the balance date through a year past the horizon, not the search-window streams) ([src/lib/hashRoute.ts](../src/lib/hashRoute.ts)), so ranges are linkable. |
| Components | [src/components/](../src/components/) | Presentational; receive engine outputs as props. |

## Core data flow (Free view)

1. `useEvents` fetches raw `GEvent[]` for [today, horizon] per calendar group
   (blocking, holidays, days off, partner, joint, …).
2. Metric-rule overrides bake in first: `applyRuleOverrides` /
   `buildBusy` ([src/lib/metrics.ts](../src/lib/metrics.ts)) can force-block
   "Free" events or flip all-day handling per keyword rule.
3. Events → merged busy intervals: `eventsToBusy` / `mergeIntervals`
   ([src/lib/availability.ts](../src/lib/availability.ts)). Cancelled events
   and `transparency: transparent` timed events don't block. All-day events
   block only when the global or per-calendar all-day setting is on, and then
   whether Busy or Free; a keyword rule's all-day "free" (`ruleFreed`) still
   exempts them.
4. Busy intervals → free slots: `findFreeSlots` scores each configured window
   (morning/afternoon/evening) per day; a window is free when its longest open
   stretch ≥ `freeThreshold` of the window.
5. Slots → picks: `rankFreeDays` (isolation from other commitments, most free
   time, weekend bias, optional partner-busy tiebreak).
6. Relationship mode adds partner/joint busy and computes overlap sets + date
   candidates ([src/lib/relationship.ts](../src/lib/relationship.ts)).
7. Annotations (relative day labels, holiday notes, "free after work",
   next-day warnings): [src/lib/annotate.ts](../src/lib/annotate.ts).

Work calendars are split out before step 4: work events don't make a slot
"partly booked", they relabel it "free after work" (`adjustForWork`).

## Conventions & invariants

- **Date keys** are `yyyy-MM-dd` strings; convert to `Date` via
  `new Date(dateStr + 'T12:00:00')` (noon avoids DST edges). Times flow as
  epoch ms between hooks so dependency arrays compare by value.
- **Timezone**: engine code must work in any TZ; tests pin
  `TZ=America/New_York`.
- **Mock seam**: mock mode is decided once, pre-render, in
  [src/main.tsx](../src/main.tsx) (`?mock=1` → localStorage flag). An explicit
  `?mock=1` always rebuilds the demo settings fresh (B-128), and `initMockMode`
  then strips `mock` from the URL so reloads keep demo edits. Tests flip
  the same flag via `renderMock`. Any new API entry point must implement the
  mock branch or mock tests will hit the network path.
- **Design tokens**: user-customizable colors resolve through
  [src/lib/designTokens.ts](../src/lib/designTokens.ts) (`getColor(settings,
  key)`), not hard-coded Tailwind classes, wherever the user can retheme.
- **Colours** (B-110, [src/index.css](../src/index.css)): greys are the app's own
  `ash-*` scale (blue-grey slate values in light, zero-chroma neutral in `.dark`)
  and the monochrome accent is `brand-*` (dark grey in light, white in dark;
  `brand-950` is text on a `brand-500` fill). A custom Primary accent sets
  `--color-brand-500`/`950` inline on `:root`. shadcn components use the bridged
  roles (`bg-primary`, `text-muted-foreground`, `border-border`, …), which point at
  those scales. Don't use Tailwind's `slate-*` or `emerald-*`; anything that must
  stay green (good news, Getaway holidays) is `green-*`.
- **Desktop-first**: `xl` (1280px) is the supported minimum; narrow layouts
  are frozen (details in CLAUDE.md).

## Gotchas

- FreePage ([src/pages/FreePage.tsx](../src/pages/FreePage.tsx)) is still the
  largest component (~520 lines) but the busy/overlay engines now live in
  `useBusy` + `useRelationshipOverlays` (B-09). Busy-building lives in those
  hooks so overlays and rankings share one computation — don't duplicate it in
  components. Further extraction (slot ranking, day-card assembly) is unplanned.
- `useEvents` keyed by `calendarIds.join(',')` + range ms; passing a fresh
  array literal of the same ids is fine, but unstable ranges cause refetch
  loops. No caching yet (B-01).
- An **explicitly empty** calendar list to `useEvents` means "no events, idle";
  `undefined` means "use blocking calendars, error if none picked".
- Deleting a default window is legal — `settings.windows` is user-owned and
  never re-merged with defaults on load.
