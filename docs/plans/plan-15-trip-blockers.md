# Plan 15 — Getaway: reminders stop blocking trips

**Backlog items:** B-29
**Track:** fix (from review feedback on the trip finder, B-17 / [Plan 8](plan-8-trip-finder.md))

## Goal

In the user's words: "In Getaway, every all-day event blocks a trip, including
reminders like a weekly 'Trash day' or 'Pay rent'. With one of those on the
calendar, long trips never show up. Fix this one first. If nothing is found, it
should also say what got in the way."

Today `allDayDates` in [src/lib/trips.ts](../../src/lib/trips.ts) blocks every
non-cancelled all-day event, ignoring transparency, unless a keyword rule with
all-day "free" matches it. One weekly reminder caps every run at six days.

## Approach

1. **Recurring all-day events don't block trip search by default.** Reminders
   ("Trash day", "Pay rent", birthdays) are recurring; a booked trip or a
   conference is usually a one-off. Google sets `recurringEventId` on expanded
   instances (`singleEvents=true`); add it to `GEvent` in
   [src/api/calendar.ts](../../src/api/calendar.ts) (read-only field, no
   scope change) and the mock data, and skip those instances in
   `allDayDates`. One-off all-day events keep blocking, Free or not, as
   Plan 8 decided.
2. **Keyword rules still win both ways.** An all-day "block" rule makes a
   recurring event block again; an all-day "free" rule still frees a one-off.
3. **Say what got in the way.** When no run is found, the empty state in
   [src/components/TripResults.tsx](../../src/components/TripResults.tsx)
   names the blockers that cut the longest runs short — for example the
   all-day events that fell inside the best near-miss, with their dates — so
   the user can see whether to add a rule. Have `findFreeRuns` (or a sibling
   pure helper) report why each blocked day was blocked (all-day event title,
   or timed busy).
   - Show up to **3** near-miss runs (the longest runs found, even though
     they're shorter than asked), each with the blocked days that ended it.
   - An all-day reason reads `Sat Jan 9: "Family visit" (all-day)`. A timed
     reason reads `Mon Jan 11: busy 9:00–17:00` (the merged busy span on
     that day, no titles, since timed events can be many).
   - Also list the recurring all-day events that step 1 skipped and that fall
     inside the shown runs, with a hint: "Not counted as blockers because they
     repeat. Add an all-day 'block' rule on the Metrics page to count one." That
     way a recurring "Out of office" or yearly family trip that stopped
     blocking is visible, and the user can see how to fix it.
4. Update the UI copy that says all-day events always block.

## Testing

- `tests/trips.test.ts`: a weekly recurring all-day event no longer splits a
  run; a one-off all-day event still does; "block" rule restores a recurring
  one; blocker reasons come back for blocked days.
- Mock test: with a recurring all-day reminder in the fixtures, a long trip is
  found; with nothing found, the empty state shows up to 3 near-miss runs with
  their blockers, and lists skipped recurring events with the 'block' rule hint.

## Out of scope

- Partner work-calendar all-day events (B-30) and weekend work shifts (B-31).
- The slot-level `blockAllDayEvents` setting (B-32).

## Progress

- 2026-12-27 (unattended run 52062161982): started with ~4 minutes before the
  run deadline. Then shipped step 1 core: `recurringEventId` on `GEvent`, recurring
  instances skipped in `allDayDates`, all-day 'block' rules re-block them
  (unit test added). Still open: recurring reminder in mock data, a test
  for the 'block' rule restoring one, steps 3–4 (blocker reasons, near-miss
  empty state, UI copy).
- 2026-12-27 (runs 52062506060 and later): shipped the rest. A weekly "Trash
  day" reminder in the mock data; `allDayBlockers`, `blockReason` and
  `nearMisses` in `src/lib/trips.ts` (findFreeRuns stays as it was, and a sibling
  helper reports the reasons); FreePage computes near misses only when no run is
  found; the TripResults empty state lists up to 3 near misses, their blockers,
  and the skipped repeating events with a hint; the header copy now says
  one-off all-day events count and repeating ones don't. **Shipped; nothing
  open.**

  Deviations: the hint names the real control ("add a keyword rule in Settings
  → Metrics with All-day matches set to 'Always block time'"), not "an all-day
  'block' rule on the Metrics page", because rules live in Settings. The
  "nothing found" case can't be reached with the mock data (Getaway's range is
  fixed and the mock always has a clear 14-day run), so it is covered by a
  jsdom test of `TripResults` (`tests/tripResults.test.tsx`), not a mock test.
  The mock test checks that a 14-day trip is found despite the weekly reminder.

## Follow-ups from the 2026-12-27 playtest (B-37, B-38, B-40)

The user picked these from the reviewer's notes on B-29–B-32 (issue #21) and
dropped the rest. They also decided: **work events on holidays keep blocking
the day** (no "only long shifts block holidays" exception).

- **B-37: show ignored repeating events when trips are found.** In the user's
  words: "When Getaway finds trips, show which repeating all-day events it
  ignored, such as 'Ignored: Trash day'. They should still not block." Today
  the skipped list only appears in the empty state, so a repeating "Out of
  office" silently stops blocking. Show one short line under the results,
  deduplicated by title (e.g. "Ignored: Trash day, Pay rent"), with the same
  keyword-rule hint.
  - **Shipped 2026-12-27 (run 52158275991).** `ignoredInRuns` in
    `src/lib/trips.ts` collects the skipped titles on dates inside any found
    run (all runs, not just the 8 shown cards), deduplicated, in date order;
    TripResults shows "Ignored: Trash day. They repeat, so they don't block a
    trip." plus the shared hint text. Only events inside found runs are
    listed, not every repeat in the search range, since those are the ones
    the results quietly ignored. Also added a `getaway-1600-dark` shot
    (`#/?trip=3`) to `scripts/screenshots.cjs`.
- **B-38: name the blocker exactly.** "When something blocks a trip, say
  exactly what it was and when, including weekend and holiday work shifts. For
  example, 'Work shift, Sat 9-12 and 2-5' instead of 'busy 9-5'." Change
  `blockReason` so timed reasons carry the event title(s) and each separate
  span, not one span merged across gaps. Weekend/holiday work shifts (B-31)
  must show up as the reason in near misses. Group spans by title; if a day has
  many events, show the first few and "+N more".
  - **Shipped 2026-12-27 (run 52161178213).** A busy `BlockReason` now holds
    `groups: { title, spans }[]` instead of one merged `start`/`end`. New
    `titledBusy` (per-event, unmerged, titled intervals, same rules as
    `eventsToBusy`) and `workOnDaysOffTitled` (the unmerged, titled pieces
    behind `workOnDaysOff`) feed `nearMisses` as `labels`; `blockReason`
    clips each label to the blocking spans and groups by title in time order.
    FreePage passes labels from the same streams as `busy` (my non-work
    events, joint, partner off-work, weekend/holiday shifts), only when no run
    is found. Text reads `Sat Jan 9: "Work shift" 9:00–12:00 and 14:00–17:00`;
    up to 3 titles, then `+N more`.
    Deviations: the date stays first, matching the all-day reason, rather
    than "Work shift, Sat 9–12"; times stay 24-hour like the rest of the
    reasons. A span with no title (e.g. a free/busy-only calendar) still
    reads `busy 9:00–17:00`, but gaps are no longer merged across.
- **B-40: tests and screenshots.** Add a mock-mode DOM test that runs a "Both
  of us" Getaway search where a partner work-calendar conference blocks a run,
  so a FreePage regression that drops the partner's work events fails. Take
  screenshots (visual-check skill) of Settings → Availability and of the
  no-trips view; the latter needs a fixture or test hook that forces a
  no-results search, since the mock data always has a clear run.
  - **Shipped 2026-12-27 (run 52163123355).** The mock gains a one-off
    all-day "Robin — conference" (today+33, 3 days) on the partner work
    calendar. `tests/tripFinder.mock.test.tsx` runs a 7-day "Both of us"
    search with `partnerBlockingCalendarIds: []`, so the conference only
    reaches trip search through the partner-work stream, and checks no clear
    span covers it and a run starts the day after; it fails if FreePage
    drops `partnerWork` from `tripAllDayEvents` (checked by doing that).
    Two new shots in `scripts/screenshots.cjs`: `getaway-none-1600-dark`
    and `settings-availability-1600-dark` (a new optional `click` opens a
    Settings section from the side nav).
    Deviation: no fixture or test hook was needed for the no-trips view.
    A 14-day "Both of us" search (`#/?trip=14&both=1`) never fits the demo
    data, because Robin's weekend shifts land in every 14-day window, so the
    shot uses that URL and a mock test checks the view stays empty.

Out of scope (dropped by the user): the `snapshotSig` version marker, the
holiday-standup exception, near misses when every day is blocked, and the
sign-in button contrast note.
