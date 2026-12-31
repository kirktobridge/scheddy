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
