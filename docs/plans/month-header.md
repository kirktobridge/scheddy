# Month header: just the title, with the controls in the right corner

## Goal

The user: "I don't like 'Year' and 'Today' buttons sharing the area with the month title. Today should
be a small icon. Year button should be folded into the year shown over the cal." And: "remove the top
picks star from the right hand arrow", "put the left and right hand arrows next to each other, keep
them in the right corner of the calendar panel, which will house them and the today icon."

Mock-ups with demo data: [the header](travel-planner-mockup/closed-and-month-header.png), and
[the year with the mouse on it](travel-planner-mockup/year-hover.png). In the second one only the
year counts: its layout is an older draft.

## Rules

- "JANUARY 2027" is on the left, lined up with the day numbers below it. No buttons beside it.
- The year is grey. Mouse or keyboard focus on it -> its text fills with the accent colour (white in
  the dark theme with the default accent). Click it -> the year in review opens, as the Year button did.
- In the right corner, in this order: the Today icon, ‹, ›. They don't move when the month name gets
  longer or shorter: from May to September 2027, › stays under the mouse.
- The Today icon is a small calendar with today's date in it: on Dec 31 it shows 31, and the number
  doesn't touch the icon's lines. Click it -> this month, with today selected, as the Today button did.
- The Today icon is always there, also when today is already selected.
- First month -> ‹ is greyed out but stays in place. The same goes for › in the last month.
- No star count beside either arrow. The stars on the days stay.
- At 1280px wide "SEPTEMBER 2027" and the three controls fit on one line.

## Not included

- What the year in review shows.
- The old mobile layout.

## Decided without asking

- Hovering shows "Year in review" on the year and "Back to today" on the icon. Both work from the keyboard.

## Approach

- The one-month card in `src/components/FreeCalendar.tsx`: `NavBadge`, `goToday`, `onOpenYear`. Remove
  `NavBadge` if nothing else uses it.

## Shipped (2026-12-31)

- All the rules above. `NavBadge` and the per-month pick counts are removed.
- Deviation: the year button's accessible name is "2026, year in review" (visible text first), so
  screen readers say what it does; the tooltip is "Year in review".
- The Today icon is a 24px calendar drawn inline, with the date as SVG text.
- Nothing remains.
