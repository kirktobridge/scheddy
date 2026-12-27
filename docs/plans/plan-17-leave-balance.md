# Plan 17: Leave balance and planning

**Backlog items:** B-42 (after B-41, [Plan 16](plan-16-leave-count.md))
**Track:** feature (from the 2026-12-27 playtest, issue #21)

## Goal

In the user's words: "Track my balance and plan with it."

- "Settings: today's balance, accrual amount and how often, carry-over limit
  or cap, and when unused days expire."
- "Subtract leave already planned, by matching a word like 'PTO' on future
  calendar events."
- "On each trip, show my projected balance before and after it."
- "If a trip or its knock-on effect on later planned leave takes the balance
  below zero, list it last and mark it, like 'short by 1.5 days'."
- "Balances stay in my browser. Use made-up numbers in the demo."

## Decisions from the user (2026-12-27)

- **A leave event means "I'm off then", not "this many days are spent".** It covers
  PTO and trips alike. Assume the best home/office arrangement, so the cost is
  the fewest leave days that make the time off possible. A single day off can
  cost nothing if it can be a home day.
- **Two different rules at New Year:** up to a set number of days carries over
  (the rest is lost), and what carried over expires on a later date. There is no
  separate limit on how much can be held during the year.
- **Overlaps count once.** If a trip overlaps time off already planned, only the
  extra days cost anything.
- US bank holidays are always days off (`bankHolidaysOff`, B-41).

## Approach

1. **Settings** (new "Leave" section, localStorage only, in export/import):
   - balance today (days, decimals allowed) and the date it was entered;
   - how much of that balance was carried over from last year (optional, shown
     only before the expiry date);
   - accrual: amount + period (per month, every two weeks with a first date);
   - days that can carry into a new year (optional, blank = no limit);
   - month and day when carried-over days expire (optional, for example March 31);
   - words that mark time off, default `PTO, OOO, vacation, trip`, same comma
     syntax as metric rules. Only the user's own and joint calendars count, never
     the partner's.
2. **Time off to days** (pure): merge every matching future event into one set of
   dates, so overlapping events count once. Cost the **whole set together** with
   B-41's rules, because two events in the same week share that week's home days.
   A candidate trip costs the difference between the set with it and without it.
3. **Ledger** (pure, `src/lib/leaveBalance.ts`): walk forward day by day from the
   balance date, with two pots, carried-over and this year's.
   - Accruals add to this year's pot. Leave is taken from the carried-over pot
     first, since that one expires.
   - On January 1, what's left moves to the carried-over pot, up to the limit.
   - After the expiry date, the carried-over pot is emptied.
   - Report the total just before and just after a candidate trip, and the lowest
     total from then on (the knock-on effect on later time off).
4. **Trip results**: each card shows "Balance 8.5 → 5.5 days". Trips whose lowest
   balance goes below zero sort after all others and carry a mark like "Short by
   1.5 days". Mention days that would otherwise expire only if it takes one short
   line, such as "Uses 2 days that expire Mar 31".
5. **Mock mode**: made-up settings (e.g. 10 days, 1.25 a month) and one or two
   future "PTO" events in the mock data. Never real numbers.

## Testing

- `tests/leaveBalance.test.ts`: accrual on each period; the New Year limit; carried
  days used first, then expiring; leave taken on the expiry date itself still
  uses them; before/after for a trip; knock-on shortfall from later time off.
- Overlaps: a trip fully inside planned time off costs nothing more; a partial
  overlap costs only the extra days; two events in one week share its home days.
- Mock test: cards show before/after balances; a trip that overdraws sorts
  last with "Short by N days".

## Shipped (2026-12-27)

All five parts shipped. `src/lib/leave.ts` gained `leaveDatesFor`, which costs
any set of days off together (the home-day DP now lives in `pickHome`, shared
with `leaveBreakdown`). `src/lib/leaveBalance.ts` has the two-pot `ledger`,
`tripBalance` (before, after, extra cost, shortfall through the last planned
day off), `plannedLeaveDates`, the word matcher and `balanceConfig`. Settings
sit in a new **Leave balance** section of Settings → Availability.

Deviations:
- Settings are flat fields (`leaveBalance`, `leaveBalanceDate`, …) rather
  than one object, so the lenient settings loader and export/import handle
  them with no new sanitizer. The carry limit is stored as typed text (blank
  = no limit) and the expiry as `MM-DD` text.
- The balance date is set to today whenever the balance is edited; clearing
  the balance turns tracking off. No separate date field.
- Accrual "per month" lands on the 1st of each month.
- Planned leave has its own event fetch (`leaveScanRange`): own + joint +
  holiday calendars from the balance date through a year past the search
  horizon, only while Getaway is open and a balance is entered. The first
  version read the search-window streams, so leave taken since the balance
  date dropped out once it was past, and leave after the horizon was never
  seen (PR #39 review). Holiday-calendar dates from that scan also cost no
  leave on planned days off past the window.
- Planned time off in the mock: the existing "Trip to Tokyo" matches the
  default "trip" word; "Summer vacation" at today+200 sits past every
  horizon, so the far-out knock-on is exercised without moving the existing
  Getaway fixtures.
- The "Uses 2 days that expire Mar 31" line was optional and is not shown.
- Visual check: the dev server couldn't be started in the unattended run, so
  the PR's screenshot check is the visual review. It now also takes
  `getaway-short` (cards marked short) and a full-page Availability shot.

Remaining: nothing planned. Possible follow-ups from feedback: the
expiring-days line, half days.

## Out of scope

- Half-day time off: a matching event covers its days in full. Revisit if
  feedback asks for it.
- Syncing balances anywhere; no backend, no new OAuth scope.
