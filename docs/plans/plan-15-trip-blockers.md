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
