# Plan 16: Leave count with hybrid home days

**Backlog items:** B-41
**Track:** feature (from the 2026-12-27 playtest, issue #21)

## Goal

In the user's words: "Count leave correctly, and show how. Today every weekday
that isn't a holiday costs a day."

- "Add settings for a hybrid schedule: home days per week, and whether home
  days can be back to back. The back-to-back check includes Friday to Monday
  and skips over holidays."
- "Home days cost no leave. Find the cheapest valid pattern for each trip."
- "Let me open a trip and see each day marked as leave, home day, weekend or
  holiday."

Today `leaveDaysNeeded` in [src/lib/trips.ts](../../src/lib/trips.ts) counts
every non-holiday weekday in the window.

## Example

Settings: 2 home days a week, not back to back. A Thu–Tue trip with Monday a
holiday has three workdays: Thu, Fri, Tue. Thu→Fri is back to back, and so is
Fri→Tue (the weekend and the holiday are skipped over). Thu and Tue are not
adjacent, so the cheapest valid pattern is Thu home, Fri leave, Tue home:
**1 leave day** instead of today's 3.

## Approach

1. **Settings** (Availability panel): `homeDaysPerWeek` (0–5, default 0 =
   today's behavior) and `homeDaysBackToBack` (boolean, default true). Stored
   in localStorage with the other settings and included in export/import.
   Also `bankHolidaysOff` (boolean, default false): US bank holidays are always
   days off, worked out by date rather than read from a calendar, so state
   holidays and "observed" days banks stay open for don't count. A holiday on a
   Sunday is taken on Monday. One on a Saturday gives **no** weekday off. When
   this is on, it replaces the holiday calendars for leave, not for the notes.
2. **Engine** (pure, in `src/lib/leave.ts`): given a trip window, the holiday
   set and the settings, list the workdays (weekdays not holidays) in order,
   then pick home days to minimise leave:
   - at most `homeDaysPerWeek` home days per calendar week (Mon–Sun), counted
     only inside the trip;
   - if back to back is off, no two home days may be consecutive in the
     workday sequence (so Fri→Mon is adjacent, and holidays are skipped over).
   Trips are short (≤ a few weeks), so a small DP or brute force over the
   workdays is fine. Return a per-day breakdown:
   `{ date, kind: 'leave' | 'home' | 'weekend' | 'holiday' }[]` plus the leave
   total. `leaveDaysNeeded` becomes a wrapper so ranking uses the new count.
3. **UI**: each trip card in [TripResults](../../src/components/TripResults.tsx)
   can be opened to show the days with their kind (small labelled chips or a
   row of days). The leave-days number the user liked stays on the card.

## Testing

- `tests/leave.test.ts`: 0 home days matches today's count; the per-week cap;
  back-to-back off across Fri→Mon and across a holiday; cheapest pattern on the
  example above.
- Bank holidays: July 4, 2027 (a Sunday) gives Monday July 5 off; December 25,
  2027 (a Saturday) gives no Friday off.
- Mock test: with home days set, a trip card shows fewer leave days and opens
  to a per-day breakdown.

## Shipped (2026-12-27)

All three parts shipped. `src/lib/leave.ts` has `leaveBreakdown` (a DP over
the workdays; state = home days used this week × previous workday home) and
`bankHolidays` / `bankHolidaysBetween` (Federal Reserve list: New Year's,
MLK, Presidents, Memorial, Juneteenth, July 4, Labor, Columbus, Veterans,
Thanksgiving, Christmas). The settings sit in a new **Leave** section of
Settings → Availability.

Deviations:
- The breakdown rides on `TripRun.best.days`, computed once for the chosen
  window, instead of being worked out in the UI.
- Trip cards stay one button (picking jumps the calendar); the breakdown
  opens from a separate "Show days" toggle under each card, as a list of
  days with labelled chips.
- `bankHolidaysOff` swaps the holiday set used for the leave count only.
  Weekend/holiday shift blocking (B-31) and holiday notes keep using the
  holiday calendars.

## Out of scope

- Fixed home days (e.g. "always Wednesday") and part days. If the user wants
  them, they'll say so in feedback on this item.
- The leave balance itself (B-42, [Plan 17](plan-17-leave-balance.md)).
