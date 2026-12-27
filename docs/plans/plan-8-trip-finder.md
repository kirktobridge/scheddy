# Plan 8 — Trip finder: multi-day gap search

**Backlog items:** B-17
**Track:** vision

> **Shell update (2026-07-18):** the "Getaway" surface is a query-layer mode
> on the unified canvas ([Plan 14](plan-14-shell.md) / B-24), not a
> Check-page third mode. Run cards render in the left rail; runs highlight as
> date *spans* on the calendar (needs a range-capable `OverlayLayer` style).
> The `trips.ts` engine is unaffected.

## Vision

The availability engine thinks in morning/afternoon/evening windows within a
single day. The highest-stakes couple question is multi-day: "when can we get
away for 3 days?" Answering it today means manually paging through months of
calendar. A consecutive-day mode turns that into one query.

## Approach

1. **Engine** (`src/lib/trips.ts`, pure, mirroring
   [src/lib/availability.ts](../../src/lib/availability.ts) conventions):
   `findFreeRuns(busy, from, to, opts)` → runs of ≥ N consecutive days where
   each day's blocking load is under a "day is expendable" threshold.
   - A day counts as free for trip purposes when its busy time within waking
     hours is below a configurable ceiling (default: zero timed events;
     optional lenient mode ignores events under ~1 h — dentist ≠ trip blocker).
   - Relationship mode: run against `mergeIntervals([...myBusy, ...partnerBusy,
     ...jointBusy])` — mutual runs only. The busy inputs already exist
     (Plan 5's `useBusy` extraction is the natural provider).
2. **Ranking**: prefer runs containing a weekend (fewer leave days — compute
   `leaveDaysNeeded` per run), then isolation from adjacent commitments
   (reuse `dayIsolation`), then earliest.
3. **Surface — Check page third mode**: alongside presets/month/custom, a
   "Getaway" mode: length stepper (2–14 days), search horizon (defaults to
   `maxHorizonDays`), optional "Both of us" (shares Plan 5 / B-06's toggle if
   present). Results as run cards: date span, leave days needed, what borders
   the run ("back-to-back with Labor Day weekend"), holiday notes via the
   existing `holidayNote`.
4. **Actions per run**: select-in-calendar (jump the Free view to that month),
   and — once Plan 9 lands — "share these dates".

## Files

- New: `src/lib/trips.ts`, `src/components/TripRunCard.tsx`
- Touch: `src/pages/CheckPage.tsx`
- Tests: `tests/trips.test.ts` (heavy), `tests/tripFinder.mock.test.tsx`

## Testing

- Unit: run detection across busy patterns (weekend-bridging, run split by one
  midday event in strict vs lenient mode, holiday adjacency, partner merge
  shrinking runs), leave-day math for runs crossing weekends.
- Mock test: Getaway mode over the mock dataset returns deterministic runs.

## Risks / notes

- All-day events need care: `blockAllDayEvents=false` (default) means an
  all-day "trip already booked" entry wouldn't block a suggested trip — trip
  search should probably always treat all-day events as blocking, independent
  of the slot-level setting. Decide in implementation, document in UI copy.
- Fetch horizon: trip search wants the full `maxHorizonDays` span even when the
  Free view horizon is shorter; reuse `useEvents` with its own range (cache
  from Plan 1 absorbs the extra fetch).
- Prerequisite: none hard; Plan 5 Stage 1 (`useBusy`) avoids duplicating busy
  assembly, so land it first if possible.

## Shipped (2026-12-27, B-17)

- **Engine** `src/lib/trips.ts`: `findFreeRuns` returns maximal clear runs of
  at least N days, each scored by its best N-day window (`leaveDaysNeeded`
  = weekdays that aren't holidays). Ranked by fewest leave days, then slack
  (clear days on the tighter side of the window inside the run), then soonest.
  `isTripDay` checks waking hours (08:00–22:00). Strict mode: any event blocks.
  Lenient mode: blocks under 1 h are ignored. `allDayDates` turns all-day
  events into blocked dates.
- **Surface**: a 🧳 Getaway chip in the canvas query bar (Plan 14's shell),
  with a 2–14 day stepper and an "Ignore short events" toggle. "Both of us"
  is shared with the other query modes. Run cards fill the left rail
  (`src/components/TripResults.tsx`, top 8, with holiday notes). Clicking a card
  jumps the calendar to that window and selects its first day. The best
  window of each listed run is ringed on the canvas with the existing `ring`
  layer style. URL: `#/?trip=N&lenient=1`.
- **Decisions on the open risks**: all-day events always block trip search,
  whatever `blockAllDayEvents` says and whichever calendar they're on. They
  block even when marked Free, because Google marks new all-day events Free by
  default. The only way to unblock one is a keyword rule with all-day set to
  "free". Holiday calendars are the exception: their dates count as days off,
  whatever their transparency (`holidayDates`). Observances such as Valentine's
  Day don't count. The UI copy says so.
- **Slack at the search edges (known gap).** A run that touches tomorrow or the
  horizon end gets low slack, as if a busy day sat just past the edge. The
  ranking leans a little away from the soonest and furthest windows.

### Deviations

- **Timed work events don't block.** Taking leave is what clears them, and the
  leave-day count already prices that in. The plan's "blocking load" would have
  ruled out every weekday for anyone with a work calendar. On the partner's
  side, calendars in `partnerWorkCalendarIds` are dropped from timed busy the
  same way. Where a partner calendar is both blocking and work (as in the mock),
  only its all-day events count.
- **Horizon:** the search covers the canvas horizon (tomorrow → lookahead), not
  `maxHorizonDays` with its own fetch, so it always runs on data already loaded.
- **No range-capable overlay style.** Runs are ringed day by day with the
  existing `ring` style, not drawn as spans.
- **No "back-to-back with X weekend" border text.** Cards show the whole clear
  run ("Clear Jan 15 – Feb 19") and a holiday note instead.
- **No `isolation`-based ranking.** Inside a maximal run the edges are always
  busy, so the in-run slack replaces `dayIsolation`.

### Still open

- "Share these dates" from a run card. B-18's composer is slot-based, so it
  needs an all-day/range share item first.

### Follow-ups from review (2026-12-27)

- **B-29** ([Plan 15](plan-15-trip-blockers.md)): recurring all-day reminders
  ("Trash day", "Pay rent") block every trip; empty results should say what
  got in the way.
- **B-30**: in "Both of us", all-day events on the partner's work calendars
  (a conference) are dropped, because `partnerWork` is fetched separately and
  never reaches `allDayDates`. Fold its all-day events in; keep dropping its
  timed events.
  **Shipped 2026-12-27:** a pure `tripAllDayEvents` helper in
  `src/lib/trips.ts` gathers the all-day sources (mine, joint, and in
  "Both of us" the partner's blocking and work calendars), drops holiday
  calendars, and dedupes by calendar + id because one calendar can hold both
  partner roles (as in the mock). FreePage uses it; timed partner work is still
  dropped. Covered in `tests/trips.test.ts`. No deviations.
- **B-31**: timed work events never block, on the reasoning that leave clears
  them. That's wrong on days that cost no leave: a work shift on a weekend or
  holiday should block the day (both people's work calendars). "Holiday"
  means only dates from the configured holiday calendars (`holidayDates`); a
  shift on a holiday that isn't configured is a normal workday and keeps not
  blocking.
  **Shipped 2026-12-27:** a pure `workOnDaysOff` helper in
  `src/lib/trips.ts` takes timed events from work calendars (mine, plus the
  partner's in "Both of us"), applies keyword rules, and keeps only the parts
  that fall on a weekend or a `holidayDates` date. A Friday night shift that
  runs past midnight only blocks the Saturday part. FreePage folds the result
  into trip busy. All-day work events stay with `allDayDates`. Lenient mode
  forgives short ones as usual. In the mock, the weekday standup on the
  "Public holiday" now blocks that day. Covered in `tests/trips.test.ts` and
  `tests/tripFinder.mock.test.tsx`. No deviations.
- **B-32** (a change of behaviour, not a bug that already exists): `eventsToBusy` in
  [src/lib/availability.ts](../../src/lib/availability.ts) skips Free
  (`transparent`) events before it checks the all-day setting. Google marks
  new all-day events Free by default, so the "All-day events block time"
  toggle does almost nothing. Decisions:
  - When all-day blocking is on for an event, through the global setting
    **or** the per-calendar "All-day" opt-in (same rule for both), the event
    blocks whether it's Busy or Free. Free still exempts timed events.
  - A keyword rule with all-day "free" still exempts the event.
    `applyRuleOverrides` (src/lib/metrics.ts) does this today by setting
    `transparency: 'transparent'`, and the new check would ignore that. So mark
    rule-freed events some other way, for example by dropping them before
    `eventsToBusy`.
  - This is the slot-level setting only, and it stays off by default. B-29's
    "recurring reminders don't block" rule is for trip search
    (`allDayDates`) and doesn't apply here. A user who turns the setting on
    has asked for all-day events to block, recurring or not, and can free
    single ones with keyword rules.
  - Update the Settings copy under the toggle
    ([AvailabilityPanel.tsx](../../src/pages/settings/AvailabilityPanel.tsx))
    to say that Free all-day events count too.
  - Tests: `tests/availability.test.ts` covers Free all-day blocking with the
    global setting and with the per-calendar opt-in. An all-day "free" rule
    still exempts the event, and a Free timed event still doesn't block.
  - **Shipped 2026-12-27.** `eventsToBusy` now applies the Free check to timed
    events only. Deviation from the suggested approach: instead of dropping
    rule-freed events before `eventsToBusy`, `applyRuleOverrides` tags them
    with an app-set `ruleFreed: true` (new optional field on `GEvent`, never
    from Google) and `eventsToBusy` skips those. Dropping them would also have
    removed them from FreePage's event streams, which feed the "next day: …
    (all day)" slot note. Tests in `tests/availability.test.ts` and
    `tests/metrics.test.ts` (end to end through `buildBusy`).
