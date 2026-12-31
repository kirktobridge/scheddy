# Plan: Both gets a Working Hours box and a Social/Other box

## Goal

For someone arranging calendars on Settings → Calendars with relationship mode on. From playtest
feedback on 2026-12-31, in the user's words:

> The "Both" area does not distinguish between Working Hours and Social/Other. While a shared
> working calendar is unlikely, for the sake of consistency with the table columns and to avoid
> confusion, "Both" should have this distinction, two separate slots just like "You" and
> "Partner".

## Approach

Builds on [the grid's plan](settings-calendar-grid.md) and
[its polish](calendar-grid-polish.md); what isn't mentioned here stays as they say.

- The one wide `both` box becomes two boxes, Both × Working Hours and Both × Social/Other, the
  same size and shape as the You and partner boxes, under their columns. Each holds one calendar
  per line, at least two lines, like the other person boxes.
- What each turns on (still no new setting stored):

  | Box | Switches |
  |-----|----------|
  | Both × Social/Other | Blocks time, Joint, [partner] is busy (what Both does today) |
  | Both × Working Hours | those three, plus Work and [partner]'s work |

- Reading a saved calendar: Joint with Work or [partner]'s work on → Both × Working Hours;
  Joint without them → Both × Social/Other. So every calendar in Both today shows up in Both ×
  Social/Other unless it already had a work switch, and opening the page changes nothing.
- Leaving a Both box clears what it set (for Working Hours, also Work and [partner]'s work).
  Moving between the two Both boxes changes only the two work switches.
- The two Both boxes conflict with each other and with every You and partner box, as Both does
  now. The holiday box still goes with any of them.
- Names, like the other boxes: "Both, Working Hours" and "Both, Social/Other" for screen readers
  and toasts (e.g. "Us: Both, Social/Other").
- The calendar pop-up's "Blocks your time" switch shows in either Both box.
- Example: "Us" in Both today → after this it sits in Both × Social/Other; dinner Friday 7 to 9pm
  stays busy for you, Robin and "Both of us", and counts as no one's work. Drag it to Both ×
  Working Hours → the same, plus its Work and Robin's work switches turn on. Getaway doesn't
  change: it still adds every Joint calendar's events to busy time, so in either Both box that
  dinner blocks a trip over Friday, as it does today.

## Tests

- `tests/calendarRoles.test.ts`: reading, placing, moving between and removing from both new
  boxes; a saved Joint calendar with no work switch reads as Both × Social/Other.
- Mock DOM test: with relationship mode on, the Both row shows two drop boxes under the two
  columns, and a drop in each sets the switches above.
- A screenshot of the grid for the reviewer.

## Out of scope

- The holiday box keeps spanning both columns.
- The Getaway search (`src/pages/FreePage.tsx`, `jointBusy` in the trip search) doesn't change.
  A Joint calendar with Work on still blocks trips instead of costing leave. Treating it as each
  person's work there is a separate, bigger item.
- Relationship mode off: no partner or Both rows, as now.

## Shipped (2026-12-31)

Built as planned: `both-work` and `both-other` replace the one `both` box in
`src/lib/calendarRoles.ts`, and the grid shows them under the two columns.

Deviations:

- Moving between the two Both boxes changes only the work switches, but Work turns on only
  when "Blocks your time" is on (Work stays inside Blocks time, as it does everywhere else). With
  it off, only the partner's work turns on, and the calendar still reads as Both × Working Hours.
- The gap between the Time-Blocking and Holiday sections went from 24px to 16px, so the taller
  Both row doesn't make the 14-calendar page scroll at 1280px.

Remaining: nothing for this item. Turning "Blocks your time" back on in Both × Working Hours
doesn't turn Work back on; a later item could fix that if it matters.
