# Plan 24: PTO follows the office rules

**Backlog items:** B-54
**Track:** fix (from the 2026-12-28 UAT of B-51, issue #57)

## Goal

In the user's words: "Doesn't look like we are calculating how PTO should be used
properly. Here is how the model PTO situation works, we need this to be
configurable in settings. Decide what should be an input, dropdown, slider or
toggle."

1. "I can take N_1 days at home per week. I must always be in the office for the
   other 5 - (N_1) days."
2. "I cannot take consecutive days at home. This includes Fri to Mon."
3. "N_2 hours of PTO must be spent to cover a whole day."
4. "Holidays count as office days."
5. "PTO days count as office days."
6. "Home days don't require PTO to take off."

"For example: If a trip is going to be 5 days, a smart play would be to start the
trip Wednesday and plan to return Sunday, then do Monday in office, Tuesday in
office, Wed "home," Thu PTO, Fri "home". 5 days but only 1 PTO spent."

## What is already right (B-41, B-49)

Checked against [src/lib/leave.ts](../../src/lib/leave.ts) on 2026-12-28:

- Rule 1: `homeDaysPerWeek` caps home days per Mon–Sun week. Days of the week
  outside the trip are office days, so the cap only needs counting inside it.
- Rule 2: `homeDaysBackToBack` off forbids home days on consecutive workdays,
  Fri→Mon included.
- Rule 3: `leaveHoursPerDay` (B-49) is N_2.
- Rule 5: a leave day sits in the workday sequence, so home, PTO, home is allowed
  (the user's Wed/Thu/Fri example). Rule 6: home days cost nothing.
- The finder already slides each trip inside its free run to the start with the
  fewest leave days, so the "smart play" start is picked for you.

## What is wrong

1. **Rule 4, holidays.** Today a holiday is skipped over when checking back to
   back: Fri home, Mon holiday, Tue home is refused as consecutive. The user's
   rule makes the holiday an office day, which breaks the run, so that pattern
   is allowed. Plan 16 said "skips over holidays" (issue #21); this newer, more
   explicit rule replaces it. Example: 2 home days, not back to back, a Fri–Tue
   trip with Monday a holiday costs **0** PTO (Fri home, Tue home), not 1.
   Fix in both `leaveBreakdown` (the holiday stays in the sequence as a
   non-home day) and `leaveDatesFor` (when looking back for the previous
   workday, step over weekends only, not holidays).
2. **The demo hides all of it.** Mock settings leave `homeDaysPerWeek` at 0, so
   every weekday in the demo is PTO and the rules never show. Set the demo to 2
   home days a week, not back to back, so a Wed–Sun window reads home, PTO,
   home. Update mock tests and screenshot checks whose leave numbers change.

## Settings (Availability → Work location / Time off)

Kept as they are, reworded to the user's model:

- **Home days a week**: dropdown 0–5 (B-48 swapped sliders for dropdowns at the
  user's request). Help text adds "the other weekdays you're in the office;
  holidays and PTO days count as office days".
- **Home days can be back to back**: toggle (checkbox), default on. Help text:
  "off: never two home days in a row, Friday to Monday included. A holiday or
  PTO day between them breaks the run."
- **Hours in a workday**: number input (B-49), the PTO cost of one whole day.

## Testing

- `tests/leave.test.ts`: the user's Wed–Sun example costs 1 with Wed/Fri home;
  Fri–Tue over a Monday holiday costs 0; `leaveDatesFor` with a holiday between
  two days off lets both be home days. Update the existing test that expects
  holidays to be skipped over.
- Mock test: with the demo's home days on, a card's day list includes Home day
  chips and its leave count is lower than its weekday count.

## Out of scope

- Showing the office days outside the trip (the user's Mon/Tue) in the day list.
- Fixed home weekdays and part days (still as Plan 16).
- How the built-in bank holiday calendar is chosen (B-50, Plan 20); it feeds the
  same holiday set.

## Shipped (2026-12-28)

All of the above shipped as planned:

- `leaveBreakdown` marks a workday that follows a holiday (inside the trip) as
  not adjacent to the previous workday, so the holiday breaks the run.
  `leaveDatesFor` steps back over weekends only, so a holiday between two days
  off (listed or not) breaks the run.
- Demo settings: `homeDaysPerWeek: 2`, `homeDaysBackToBack: false`. The browser
  check shot `getaway-days-1600-dark` now uses the demo defaults and expects
  "Home day".
- Help text for Home days per week, back to back, and Hours in a workday
  reworded to the office rules.
- Tests: two new `leaveBreakdown` cases (the Wed–Sun example; Fri–Tue over a
  Monday holiday costs 0), the updated `leaveDatesFor` case, and a mock test
  that a 5-day demo card has Home day chips, costs fewer PTO days than
  workdays, and never puts two home days on neighbouring workdays.

**Deviation:** the mock tests about balance math (B-42, B-49) now set
`homeDaysPerWeek: 0`, because their numbers assume every weekday is PTO.

**Remains:** nothing for B-54. The out-of-scope items above are still out.
