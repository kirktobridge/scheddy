# Plan 19: Time off in hours

**Backlog items:** B-49 (after B-47's renames, [Plan 18](plan-18-settings-polish.md))
**Track:** feature change (from the 2026-12-27 playtest of B-42, issue #40)

## Goal

In the user's words:

- "Let's have leave balance be renamed to Time Off and have the balance be stored
  as hours rather than days." (The rename is B-47.)
- "'carried over days expire on' should be a calendar picker, like 'a payday it
  accrues on'."

## Approach

1. **Hours everywhere in the Time off section.** Balance today, carried over,
   accrual amount, and the carry limit are entered and stored in hours.
   New setting **Hours in a workday** (default 8): one leave day on a trip costs
   that many hours. The leave engine (B-41) still decides *which* days are leave;
   only the balance math becomes hours.
2. **Getaway shows hours.** The card's balance change reads in hours (e.g.
   `68 h → 44 h`), and "Short by" too. The trip's own cost can still say
   "3 leave days" next to it, since that is how the trip is planned; B-44's
   hover math shows the conversion ("3 days × 8 h = 24 h").
3. **Migration.** Saved settings from B-42 are in days: on load, multiply balance,
   carried over, accrual and carry limit by 8 once (settings version bump), so
   nobody's numbers shrink. Export/import carries the new fields; an older export
   is migrated the same way.
4. **Carryover expiration date** becomes `<input type="date">`, like Pay date. The
   ledger only needs the month and day (it repeats every year), so it keeps using
   month and day of the picked date; the explainer says "repeats every year".
   An old `MM-DD` value is migrated to that date in the current year.
5. **Mock data:** the made-up balance becomes hours (e.g. 80 h, 10 h a month).

## Testing

- `tests/leaveBalance.test.ts`: costs use hours per workday; a 6-hour workday
  setting changes the cost; migration turns 10 days into 80 hours.
- Expiry from a full date behaves like the old `MM-DD` (same ledger results).
- Mock test: cards show hours.

## Out of scope

- Half days or partial-day time off (still a whole day per matching event).
- Different hours per weekday.
