# Plan 20: US bank holidays as a built-in calendar

**Backlog items:** B-50
**Track:** feature change (from the 2026-12-27 playtest of B-42, issue #40)

## Goal

In the user's words: "On the panel called LEAVE, we are managing whether or not
US Bank holidays are days off. But I think we should just use/extend the existing
calendar and blocking machinery to have a preloaded US Bank Holidays calendar that
can be set as 'day off'-blocking in the Calendar config matrix."

## Today

- Settings → Availability → Leave has a **US bank holidays are days off** checkbox
  (`bankHolidaysOff`, B-41). When on, the bank-holiday dates worked out by
  `bankHolidays()` in `src/lib/leave.ts` replace the holiday calendars for the
  leave count.
- In Settings → Calendars, the **Holiday** column marks Google calendars whose
  events give notes ("2 days before Memorial Day") and, when the checkbox is off,
  also count as days off for leave and for B-31's weekend/holiday shift rule.

## Approach

1. **Built-in calendar.** A local, read-only calendar "US bank holidays" (id like
   `builtin:us-bank-holidays`) whose all-day events come from `bankHolidays()`
   (same rules as today: Sunday moves to Monday, Saturday gives none). It is never
   fetched from or written to Google. It appears as a row in the Calendars matrix
   whether or not the user has any Google calendars, and in mock mode.
2. **New "Day off" column** in the "You" part of the matrix: an all-day event on a
   Day off calendar makes that weekday cost no leave on a trip, and counts as a
   holiday for B-31 (work shifts on that day block it). Help text: "its all-day
   events are days you don't work; Getaway doesn't count them as leave."
3. **Holiday column keeps notes only.** Holiday no longer implies day off; that is
   now the Day off column. A calendar can have both (notes and day off).
4. **Remove the checkbox** from the Work location section (renamed in B-47).
5. **Migration (settings version bump), so nothing changes for anyone:**
   - each calendar in `holidayCalendarIds` is also marked Day off, unless
     `bankHolidaysOff` was on;
   - if `bankHolidaysOff` was on, the built-in calendar is marked Day off;
   - new installs: the built-in calendar starts marked Day off; Holiday (notes) is
     off for it.
   Export/import carries the new list.
6. The built-in calendar may also be ticked for **Holiday** notes. Other columns
   (Blocks time, Horizon, …) are disabled on its row, since its events are never
   busy time.

## Testing

- Calendars mock test: the built-in row is present, Day off toggles, other
  columns on it are disabled.
- Leave tests: Day off on the built-in calendar gives Mon Jul 5, 2027 off and no
  Friday for Dec 25, 2027 (same as today's B-41 tests); a Holiday-only calendar
  adds notes but costs leave.
- Migration: `bankHolidaysOff: true` → built-in marked Day off; off → each holiday
  calendar marked Day off.

## Out of scope

- Other countries or state holiday lists.
- Editing the built-in calendar's dates.
