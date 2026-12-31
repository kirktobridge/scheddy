# Plan: A calendar grid with clear names, matching shapes and a drag you can see

## Goal

For someone arranging their calendars on Settings → Calendars. From the UAT of B-122 (issue
190), in the user's words:

- "'Who's busy?' and 'Which days are you off?' are bizarre titles for the sections. They should
  describe what the sections are."
- "When I drag a calendar, I don't see it drag under my cursor, only appears when I release the
  mouse button over the desired area." And: "Would like to see the currently targeted droppable
  area highlight when I am dragging a cal."
- "I would also like the grid and the droppable cals to have more visual harmony, their
  geometries seem fundamentally different and I find that visually jarring."

The user picked "matching tiles" from three sketches:
[mockup](calendar-grid-tiles-mockup/index.html),
[picture](calendar-grid-tiles-mockup/dragging-dark.png), shown while Work is dragged to Robin's
Social/Other box. Take the look from it, not its code. Where it and this page differ, this page
wins. This builds on [the grid's plan](settings-calendar-grid.md); what isn't mentioned here
stays as it says there.

## Rules: the names (first item)

| Now | New |
|-----|-----|
| Who's busy? | Time-Blocking Calendars |
| Which days are you off? | Holiday Calendars |
| At work (column) | Working Hours |
| Other plans (column) | Social/Other |

- Capitals exactly as in the table; the user wrote them that way.
- Toasts and screen reader names use the new words. Gym dropped in You × Social/Other → "Gym: You,
  Social/Other". School in You × Working Hours and in the holiday box → "School: You, Working
  Hours and Holiday Calendars".
- Both, "Not used", "Your calendars", Holds and the pop-up's switches keep their names.

**Shipped (B-126, 2026-12-31):** the four names, as in the table, in the headings, the boxes'
screen reader names (`boxLabel` in `CalendarGrid.tsx`, now the one source for both) and the
toasts. No deviations. `tests/calendarGrid.mock.test.tsx` covers the names and the School toast;
`scripts/screenshots.cjs` expects the new words. The tiles and the drag remain (B-127, B-125).

## Rules: matching tiles (second item)

- Each box is a rounded tray of its own with a small gap between trays, instead of cells in a
  table with lines. The column names sit above the trays and the row names to the left, outside
  them.
- A calendar fills the width of its tray, with the same gap on all four sides and between
  calendars. The tray's corners are rounder than the calendar's, so the two curves run parallel.
- Every calendar in the grid is the same size. Both and the holiday box span the two columns and
  hold two per line, lined up with the columns above. Us in Both → exactly as wide as, and right
  below, the calendars in Working Hours.
- Empty spots show as faint dashed outlines the size of a calendar. Boxes in the You and
  [partner] rows have at least two lines, Both and the holiday box at least one. Robin ×
  Working Hours with one calendar → the calendar and one outline.
- A row is as tall as its own fullest box. This replaces "rows are all the same height". Five
  calendars in You × Social/Other, one in Robin's row → the You row has five lines, Robin's two.
- Calendars keep the primary color with its readable text, in both themes and with a custom
  accent.
- The "Not used" list looks like a tray too: same corners and gaps, and its rows have the height
  and corners of a calendar in the grid. They stay quiet, not in the primary color.
- 14 calendars at 1280×800, five of them in one box → the page doesn't scroll, up, down or
  sideways.
- Relationship mode off → only the You row and the holiday box, same shapes.

**Shipped (B-127, 2026-12-31):** in `CalendarGrid.tsx`, `tray()` replaces the table cells. The
grid is `5.5rem 13rem 13rem` with an 8px gap (`GRID`); a tray has 6px padding and gap, and its
corners are `radius-md + 6px` (`TRAY`) so they run parallel to the calendars'. Both and the holiday
box span the two columns with a 20px column gap (2 × 6 + 8), so their calendars sit right under
the columns'. Trays are `bg-card` on the page background; dashed outlines (`data-spot`) fill to two
lines (one in the wide boxes). "Not used" is a tray of the same shape; its rows are `h-8 rounded-md
bg-secondary`, and it no longer keeps `bg-card` while a card is in your hand, so it lights up (the
fix listed under the third item). Tests: "CalendarGrid tiles (B-127)" in
`tests/calendarGrid.mock.test.tsx`. Deviations: a lit tray is one step lighter in dark (`bg-accent`)
and stays white in light, where accent is the page's own grey and the tray would vanish; the
others fade as before. The strong highlight is B-125's. "Not used" no longer lights for a copy
(a plus), which it can't take. The 14-calendar fixture: `MOCK_EXTRA_CALENDARS` in `mock.ts`,
listed in demo mode when localStorage `scheddy.mock.calendars` is `many`; `screenshots.cjs` sets
it with a view's `storage`, and `settings-calendars-14-1280-{dark,light}` run the no-scroll check
with five in You × Social/Other. Remaining: the drag (B-125).

## Rules: a drag you can see (third item)

- Drag a calendar from a box or the list → it follows the cursor, held where it was grabbed, from
  the moment the drag starts until the button is released. It is never cut off by a box or by the
  scrolling list.
- Its original spot stays, faded, until it's dropped.
- The box under the cursor is strongly highlighted if it can take the calendar. The others that
  can take it stay faintly lit, and the rest are faded as today. Work dragged from You × Working
  Hours over Robin × Social/Other → only that box is highlighted; on to Both → only Both is.
- US bank holidays over Both → no highlight. Let go → back where it was, and no setting changes.
- Over its own box, or between boxes → no highlight.
- Drag a card over "Not used" → the list is highlighted like a box. It is meant to be lit while
  a card is in your hand but isn't today: its `bg-card` wins over `bg-accent/60`.
- A row or a plus that is clicked instead of dragged → the calendar follows the cursor and boxes
  highlight in the same way, until a click drops it or Escape puts it back.
- With the plus → the original stays solid, since it's a copy.
- Dropped, or cancelled with Escape or outside a box → nothing is left behind at the cursor.
- Without a mouse → nothing follows a cursor; the box that has the focus gets the strong
  highlight.

**Shipped (B-125, 2026-12-31):** in `CalendarGrid.tsx`, a `Ghost` (pointer position, grab offset,
size of the calendar picked up) drives a copy of the calendar rendered with `createPortal` into
`document.body`, `fixed` and `pointer-events-none`, so no tray or the list's scroll clips it and the
box under it is still the pointer's target. A drag starts it from the press point; a mouse click on
a row or plus (`detail` > 0) starts it from the click; Enter doesn't. While it shows, the original
is `opacity-40` instead of ringed (the plus keeps it solid). The box under the pointer, or the one
whose "Drop here" has the focus, gets `data-hot` and `ring-2 ring-foreground/70` (`HOT`) if it is
among the drop targets, "Not used" included. Tests: "CalendarGrid drag you can see (B-125)" in
`tests/calendarGrid.mock.test.tsx`, one per rule above. `screenshots.cjs` has a `drag` view option
(press, move, picture taken before letting go, checks the copy's position and that only that box
is highlighted) and `settings-calendars-drag-1600-{dark,light}`. Deviations: the moving calendar
shows name and colour only, not the sliders icon. Nothing remains.

## Not included

- What each box means, which switches it sets, and where saved calendars are.
- A drag package.
- The narrow layout, beyond still working.

## Decided without asking

- The new names in toasts, and "Holiday Calendars" for the holiday box there.
- Click-to-pick-up follows the cursor too.
- "Not used" gets the matching shape and the same highlight.
- The minimum number of lines per box, and rows no longer being equally tall.
- The holiday box lines up with the two columns, so its calendars are the same size.
- Only the tiles get a UAT: whether the shapes feel right is the user's to judge.

## Approach

- It all lives in `src/pages/settings/CalendarGrid.tsx`. The pointer handling already knows the
  held calendar and the box on release; the hovered box needs the same lookup while moving.
- The moving card must not catch the pointer (`pointer-events: none`), or the box under it is no
  longer found. Render it outside the grid, so nothing clips it.
- `calendarGrid` in `scripts/screenshots.cjs` checks scroll and card size; the demo has only six
  calendars, so check the 14 with a fixture. Add a picture taken in the middle of a drag.
