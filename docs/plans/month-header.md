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

## Follow-up: the year needs a cue

From the B-132 UAT ("Would you have known to click the year without being told?" -> Not right). The
user: "Year looks good but not enough visual cue for the user to know it goes somewhere. Let's add an
arrow that only shows while hovering over the year, and a tooltip on hover that says "Year In Review""

### Rules

- Mouse on the year, or keyboard focus on it -> a small arrow (lucide `ArrowRight`, about as tall as
  the year's digits are wide, so it reads as a hint and not a button) appears right after the year,
  in the same accent colour the year turns. Otherwise the arrow is invisible.
- The arrow's space is kept while it's hidden, so nothing in the title shifts when it appears.
- Mouse on the year, or keyboard focus on it -> a tooltip reading exactly "Year In Review" shows at
  once (no browser delay), just under the year. It is the app's own styled tooltip (shadcn roles such
  as `bg-popover`/`text-popover-foreground` with a border, small normal-case text, rounded), not the
  browser's `title` popup. Drop the `title` attribute so the two never both show.
- The accessible name stays "2026, year in review". Click or Enter still opens the year in review.
- The arrow is inside the year button, so the year and arrow are one click target.

### Decided without asking

- No new package: build the tooltip with plain elements and Tailwind (`group-hover`,
  `group-focus-visible`). The project has no tooltip component.
- The arrow points right ("goes somewhere").

### Not included

- The Today icon's hint stays as it is.

### Shipped (2026-12-31, B-133)

- All the rules above: a 16px `ArrowRight` after the year (opacity 0 until hover/focus, so its
  space is kept), and a `bg-popover` tooltip under the year, shown instantly via `group-hover` /
  `group-focus-visible`. The `title` attribute is gone.
- Deviation: the tooltip's text is drawn by CSS (`after:content-[attr(data-label)]`) so the
  heading's text stays "December 2026" for screen readers and tests.
- Deviation: the title no longer uses `truncate` (its `overflow: hidden` clipped the tooltip); it
  is `whitespace-nowrap`. "SEPTEMBER 2027" plus the arrow still fits at 1280px (browser check).
- Browser views `home-year-hover-1280-dark` / `home-year-hover-1600-light` check the arrow shows
  without moving the title and the tooltip sits under the year.
- Nothing remains.
