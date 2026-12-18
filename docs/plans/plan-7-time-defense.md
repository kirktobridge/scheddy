# Plan 7 — Time defense: budgets & booking velocity

**Backlog items:** B-15 (time budgets), B-16 (booking velocity)
**Track:** vision

> **Shell update (2026-07-18):** the Budgets surface targets
> [Plan 14](plan-14-shell.md)'s defense rail (B-25) — status rows in words
> with per-row actions — not a `MetricsStats`-pattern card. Engines unchanged;
> land after B-25 so the row pattern exists.

## Vision

Scheddy currently *reports* free time after the calendar has already eaten it.
The inversion: the user declares floors — "≥ 2 free evenings per week", "one
fully clear weekend per month" — and the app plays defense: it warns while
there is still time to act, and can place a protective hold using the existing
POST-only write path.

## Approach

### B-15: budgets

> **Shipped 2026-12-17.** As built:
> - **Model**: `budgets: Budget[]` in settings, shape as planned (`window` is a
>   window key, `'weekend-day'` or `'clear-weekend'`). Settings v2: the v1 → v2
>   migration adds an empty list, and malformed entries are dropped on load and
>   import. Exported with the rest of the settings (B-04).
> - **Engine**: [src/lib/budgets.ts](../../src/lib/budgets.ts), pure and
>   JSON-friendly. Per period it reports `need`, `kept` (free days already
>   passed), `left`, `have`, `deficit`, a state (met / ok / tight / short /
>   pending; pending means the period runs past the horizon and isn't judged yet)
>   and `candidates`, the best remaining days to protect, ranked best first by
>   `rankFreeDays` with the top-picks options, each with ISO hold times. A clear
>   weekend is filed under its Saturday's week or month and protects as two holds.
>   Weeks start on Sunday, as the week picks do.
> - **Elapsed days**: the Free view only fetches from today, so a weekly budget
>   would turn red late in a week whose early evenings were free.
>   [useBudgets](../../src/hooks/useBudgets.ts) makes one extra fetch from the
>   start of this week or month (whichever is earlier) to today, and counts those
>   days as kept. It is idle when there are no budgets.
> - **Surface**: one defense-rail row per budget (not a MetricsStats card), leading
>   with its most urgent period in the viewed month: the soonest short or tight
  period that still has a day to protect, else the soonest short one, else the
  current one ("1 · of 1 clear weekend ·
>   Weekend off · this week · no slack"), green/amber/red accent and a have/need
>   meter. A "🛡️ Days to protect" layer rings the at-risk candidates.
> - **Protect**: on amber/red rows. The first click arms it and selects the day;
>   the row then names the hold, title and calendar, and only **Confirm hold**
>   writes (POST-only `createEvent`, B-07 hold settings). Selecting another day
>   disarms it.
> - **Settings → Budgets** panel (name, what it counts, per week/month, floor
>   slider clamped to what a period can hold). A budget on a deleted window is
>   flagged there and left out of the rail.
> - **What-if** (added 2026-12-18): `WhatIfContext.budgets` (the list plus the
>   elapsed-days slots from `useBudgets`) adds a `budgets` section to the diff.
>   It lists periods the event leaves tight or short, as before/after `have` and
>   state with a period label, and reads e.g. "Weekend off (1 clear weekend)
>   falls short this week: 1 → 0 of 1". Losses that leave slack stay quiet, so
>   it reports floors, not every unit. A Sunday event also checks the clear
>   weekend filed under the Saturday before it.

1. **Model** (`src/store/settings.ts`): `budgets: Budget[]` where
   `Budget = { id, name, window: WindowKey | 'weekend-day' | 'clear-weekend',
   min: number, per: 'week' | 'month' }`. Ships empty; UI in a new
   Settings → Budgets panel (reuse the card-grid + `SliderField` patterns).
2. **Evaluation** (`src/lib/budgets.ts`, pure): given the free-slot map that
   FreePage already computes (`byDate`) plus blocked dates, return per-period
   status: `{ budgetId, period, have, need, deficit, candidates }`.
   `candidates` = best remaining days that would satisfy the budget, ranked by
   the existing `rankFreeDays` options.
3. **Surface**: a "Budgets" card in the right-hand metrics rail
   ([src/components/MetricsStats.tsx](../../src/components/MetricsStats.tsx)
   pattern): green/amber/red per budget for the selected month, with the
   deficit spelled out ("this week: 1 of 2 free evenings left").
4. **Defense action**: on a red budget, offer "Protect Thursday evening" —
   `createEvent` with a configurable hold title on a configurable calendar
   (share the `holdTargetCalendarId` setting from Plan 5 / B-07 if that landed;
   otherwise introduce it here). Always explicit, never automatic writes.

### B-16: booking velocity

> **Shipped 2026-12-17.** As built:
> - **Snapshot shape** — per-day, not totals: `DailySnapshot.free` is one digit
>   per day for the next `maxHorizonDays` days (free windows that day), plus a
>   settings fingerprint `sig`. Totals alone can't separate "booked" from "a day
>   passed" or "the horizon moved"; per-day digits let velocity compare only
>   days both snapshots cover that are still ahead. ~100 bytes/day, 730 kept.
>   Snapshots with different `sig` (windows, threshold, calendars, rules) are
>   never compared, so a settings change doesn't read as a booking spree.
> - **Writer** — `useDailySnapshots`: one events fetch per day on open
>   (same blocking-busy logic as the metrics).
> - **Math** — [src/lib/velocity.ts](../../src/lib/velocity.ts): the recent
>   window is the latest snapshot vs. the one nearest 7 days back; the
>   baseline is the usual rate (slots booked per future day per day) from the
>   history before that window — "faster than usual" rather than the plan's
>   "than June did", which would need a year of same-lead-time data. A month
>   warns at ≥ 2× usual with ≥ 3 slots booked, after ≥ 14 days of history;
>   free-weekend depletion is projected to a "gone by" date.
> - **Surface** — a defense-rail row (B-15's Budgets card doesn't exist yet):
>   "12 · January filling fast · slots booked this week · ~3× the usual pace",
>   with a View verb that jumps the canvas to that month. Mock mode seeds four
>   weeks of history behind today's real snapshot so the warning demos.

1. **Snapshot store** (built by B-21: `DailySnapshot` type in `src/lib/snapshots.ts`,
   `getSnapshotStore().put('daily', …)` from `src/api/snapshotStore.ts`): once per
   day on app open, persist `{ date, freeSlotsInHorizon, freeWeekendDays }` to
   IndexedDB. A few bytes/day; cap at ~2 years.
2. **Velocity math** (pure): compare free-slot counts for a fixed future month
   across snapshots → fill rate. Phrase relative to the previous month's
   trajectory: "July is filling ~3× faster than June did; at this pace the
   weekends are gone by Jul 15."
3. **Surface**: one line in the Budgets card (or the month header) when fill
   rate is anomalous; silent otherwise. This is a warning system, not a chart —
   charts belong to Plan 11.

## Files

- New: `src/lib/budgets.ts`, `src/lib/snapshots.ts`,
  `src/pages/settings/BudgetsPanel.tsx`, `src/components/BudgetsCard.tsx`
- Touch: `src/store/settings.ts`, `src/pages/FreePage.tsx`,
  `src/pages/SettingsPage.tsx`
- Tests: `tests/budgets.test.ts`, `tests/snapshots.test.ts`,
  `tests/budgets.mock.test.tsx`

## Testing

- Pure-function unit tests dominate: budget evaluation across week/month
  boundaries, deficit candidates, velocity from synthetic snapshot series.
- Mock test: a budget over the mock dataset renders the correct status and the
  protect action calls `mockCreateEvent`.

## Risks / notes

- Week/month period boundaries need the same `startOfWeek` conventions as the
  week-picks logic — reuse, don't re-derive.
- Velocity needs ≥ ~2 weeks of snapshots before it says anything; the feature
  must degrade to silence gracefully.
- Depends on nothing, but lands nicer after Plan 1 (cache) so budget evaluation
  isn't recomputed against slow fetches.
