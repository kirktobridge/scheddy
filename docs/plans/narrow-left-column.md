# Narrow left column; calendar filters on one line

## Goal

The user's words (playtest, 2026-12-31): "The 'both of us' button for getaway is spilling
onto a new line in the header of the calendar area, and the calendar is smushed a bit. The
day card/stuff on the left hand side is wider than it needs to be. Narrow it until it is
only as wide as it needs to be to comfortably fit its contents."

Their screenshot is about 1430px wide (desktop, `xl` layout): the left column is ~375px,
and the filter row (Today, Tomorrow, This weekend, Next week, This month, Pick dates,
Getaway, Both of us) breaks before "Both of us".

## Approach

- The left column is `aside.w-96` in `src/pages/FreePage.tsx` (desktop branch). Make it
  the narrowest fixed width that still fits the day card comfortably: the header row
  ("Sun, Jan 3" plus the What if… and Plan date buttons) on one line without touching, the
  timeline readable, and the Next moves rows not truncating their main text. Expect about
  `w-80` (320px); pick by measuring, not by guess. A fixed width, so the calendar doesn't
  jump as the selected day changes.
- Everything else that shows in that column (What if card, Getaway results, query results,
  share list) takes the same width. Text may wrap there; nothing may be cut off or overflow
  sideways.
- The calendar gets the freed space. The filter row in `src/components/QueryModeBar.tsx`
  must stay on one line, "Both of us" included, from the user's ~1430px width up. At the
  1280px minimum, if narrowing the column alone isn't enough, tighten the filter row (smaller
  gaps or preset padding) rather than wrapping. The Getaway sub-row ("Away for", "Search
  ahead") is a separate row already and stays as it is.
- Mobile/narrow layouts are frozen: leave them alone.

## Tests

- A mock DOM test that the desktop left column no longer has `w-96` (asserts the new width
  class), and that the filter row is not set to wrap at `xl`.
- Check with the visual-check skill at 1280 and 1440 wide, with Getaway on and a partner
  set up (so "Both of us" shows): one line, nothing clipped in the day card.

## Out of scope

- The right-hand metrics panel width.
- Any change to what the filters do.

## What shipped (2026-12-31)

- Left column `w-96` → `w-80` (320px, `data-day-column`). Measured: at `w-72` the day card
  header still fits, but "Your next moves" and its buttons wrap, so `w-80` it is. The What if
  card's date field now takes its own line (beside the times it was squeezed to nothing).
- Filter row (`data-filter-row`): `gap-x-1`, presets `px-1.5`, Pick dates at the toggles'
  `h-7 text-xs` with `gap-1 px-2`, Getaway / Both of us `gap-1 px-2`.
- The row's own Clear stays (review of #202: with What if open, it's the only Clear on screen).
  It is words only now, no X icon: that and the tighter gaps/padding found the ~30px it costs,
  so the row with Clear is one line at 1440 (measured: 716px of buttons in a 710px row before).
- **Deviation:** one line from ~1430px up (checked at 1440), not at 1280. Measured, the buttons
  need ~700px and the calendar card has ~550px at 1280 with the column at `w-80`; tightening
  can't close 150px without dropping labels (icon-only Getaway / Both of us, or shorter preset
  names). At 1280 the row wraps to two clean lines instead (presets + Pick dates, then Getaway
  and Both of us), with no button squeezed.
- Browser check: `filterLine` in `scripts/screenshots.cjs` (most lines allowed, no squeezed
  button, nothing in the left column past its edge, scrolling sideways or cut off with an
  ellipsis), on getaway-both and home-column views at 1440 (1 line) and 1280 (2 lines).
- Test: `tests/narrowColumn.mock.test.tsx`.

## What remains

- Nothing. The question about shorter labels at 1280 was dropped on 2026-12-31: the whole filter
  row goes away in [Travel Planner](travel-planner.md).
