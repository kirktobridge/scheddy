# Plan 21: Getaway cards and windows

**Backlog items:** B-43 (ignore link), B-44 (card stats), B-45 (window
highlight), B-46 (window hover), B-51 (Show days focus)
**Track:** polish (from the 2026-12-27 playtests of B-42, issue #40, and B-41,
issue #38)

## B-43: "Ignore…" link instead of the Ignored note

User: "Remove this, too long and it's telling the user what to select instead of
just giving them what they want. Just have a short 'Ignore...' link to the
relevant settings panel."

- Remove the "Ignored: … They repeat, so they don't block a trip. To count one,
  add a keyword rule …" paragraph under the cards (`TripResults.tsx`).
- In its place, when there are ignored events, a small link **Ignore…** that opens
  Settings → Metrics, where keyword rules decide which all-day events block.
  Settings tabs aren't routable yet, so add `#/settings/metrics` to
  `src/lib/hashRoute.ts` (and the other tab names while there).
- The same long `RULE_HINT` sentence in the no-trips "What got in the way" list is
  replaced by the same link. The list of repeating events itself stays there,
  since it explains why no trip was found.

**Shipped 2026-12-27.** As planned, plus:
- The link's hover `title` names the ignored events ("Repeating, so not
  blocking: Trash day. …"), so dropping the note loses no information.
- Routing: `parseHash` reads `#/settings/<tab>` (unknown tab = plain Settings);
  `SETTINGS_TABS` in `hashRoute.ts` is the single tab list that SettingsPage
  uses. Clicking a tab rewrites the hash in place (`replaceTab`, no history
  entry), so the open tab survives a reload.
- The screenshot script's `settings-metrics` shot now opens by the deep link.
- Nothing remains for B-43.

## B-44: cost and balance change together on the card

User: "The cost is currently shown in the top-right corner. The balance change is
shown in smaller text, in the bottom-left corner. These could be in one section
on the card together. Show the decrease concisely, like how stats are shown when
comparing items in an RPG's inventory screen, little arrows and stuff. There
should be an on-hover tooltip or something that concisely shows the math."

- One stat block on the right of the card: the cost with a down arrow and the
  balance change, e.g.
  `▼ 3 days   8.5 → 5.5` with the cost in amber/rose and the arrow coloured,
  "No leave" in green with no arrow, and "Short by 1.5" in rose under it when
  short. With no balance entered, the block shows the cost only.
- Hover (and focus) shows the math in a small popover, one line each:
  balance before the trip (incl. accrual and planned time off up to then),
  minus the trip's cost (leave days, and after B-49 "× 8 h"), equals after;
  and the lowest later balance if it differs.
- The date range keeps the top-left; the "Clear … (N days)" / holiday note line
  stays below it.
- Units: days until B-49 ships, then hours.

**Shipped 2026-12-28.** As planned, with these details:
- The cost line reads "▼ 3 days" (screen readers hear "3 days of leave"). The
  after value is amber when it drops, rose below zero, and green otherwise.
  "Short by 1.5" leaves out the unit, as the plan's example does.
- The math popover (`role="tooltip"`, linked by `aria-describedby`) opens when
  you hover the stat block or focus the card. Its lines: *Before the trip*;
  *Trip* −cost (named "(N already planned off)" when the window overlaps
  planned leave, since only the extra days cost anything); then, each only when
  nonzero, *Accrued during the trip*, *Carry-over forfeited* (the Jan 1 carry
  limit or the carry-over expiry), and *Planned time off during the trip*; any
  change those don't explain shows as a neutral *Other changes* so the lines
  still add up; then *After*; and *Lowest later (planned leave)* when that is
  lower. `TripBalance` gained `lowest` for that last line, and `accrued`,
  `forfeited` and `plannedOff` (summed from the ledger over the trip's days) so
  the popover never nets a year-end forfeit into "planned time off" (review of
  #51). With no balance entered
  there is no popover, because there is no math to show.
- The screenshot script gained a `hover` option and a `getaway-math` shot.
- Nothing remains for B-44.

## B-45: windows are easy to see on the calendar

User: "When clicking the getaway cards to see the windows highlighted, they're not
easy enough to see. I think the highlight needs to be more explicit; translucent
shading or something. The outlines for the highlights should wrap around the full
block of days, continuously."

- Each listed window's days get a translucent shade (the getaway colour at ~30%)
  as well as the outline, instead of today's inset ring per cell.
- **One outline per window:** draw the border only on the outer edges of the
  block, so a Thu–Sun window is one rounded rectangle, not four boxes. The shade
  and outline bridge the gaps between cells. Where a window wraps to the next
  week row, each row's piece is outlined on its own (open at the wrap is not
  needed).
- The picked window (after clicking a card) is drawn stronger (thicker outline,
  deeper shade) than the other listed windows, so "which one did I click" is
  obvious.

**Shipped 2026-12-28.** As planned, built this way:
- The calendar grid now places every cell explicitly (`gridRow`/`gridColumn`),
  so each window draws as its own grid item spanning the cells and the gaps
  between them (one `[data-window-piece]` per window per week row), on top of
  the cells and transparent to the pointer. Deviation from the plan's test
  wording: instead of per-cell outline edges, the test checks the pieces' grid
  spans, which is the same thing drawn once.
- Shade is the getaway colour (`metric.default`) at 25% with a 2 px outline at
  70%; the picked window is 45% with a solid 3 px outline. "Picked" means the
  window holding the selected day; clicking a card selects its first day, so
  no new state was needed. Selecting any other day inside a window also marks
  it as picked.
- `FreeCalendar` takes `windowBlocks` + `windowColor`; Getaway no longer adds
  a `ring` layer. Blanked spillover days in the old multi-month grid split a
  piece.
- The screenshot script gained a `tap` option (CSS selector, `nth` match) and
  `getaway-picked` shots in dark and light.
- Nothing remains for B-45. B-51 can reuse the pieces for its focused window.

## B-46: hovering a window shows its stats

User: "When I hover over a highlighted window, the same stats shown on the
getaway cards can concisely appear in the tooltip, overriding the typical tooltip
message that is shown today."

- In Getaway mode, hovering a day inside a listed window replaces the free-time
  hover preview with that window's card stats: dates, the B-44 stat block (cost,
  balance before → after, short by), and the holiday note if any.
- Days outside windows keep today's hover preview.

**Shipped 2026-12-28.** As planned, built this way:
- `FreeCalendar` takes `hoverContent(date)`; when it returns content, the hover
  popover shows that in a light card (same look as the B-44 math popover)
  instead of the dark free-time preview. Both share one positioning shell.
- `WindowStats` (in `TripResults.tsx`) mirrors the card: dates, "Clear … (N
  days)" when the run is longer, the holiday note, and the same `StatBlock`
  (cost, before → after, short by). The math lines are not repeated; they stay
  on the card's own hover.
- Fix found on the way: the calendar shaded `trip.runs.slice(0, 8)`, but the
  cards sort short trips last before taking 8, so with a short trip the
  calendar could shade a window that had no card. `listedRuns()` is now the
  one list for cards, window blocks and hover stats.
- The screenshot script gained a `hoverWindow` option and `getaway-hover`
  shots in dark and light.
- Nothing remains for B-46.

## B-51: "Show days" focuses the calendar on that window

User (issue #38, building on the #40 highlight feedback above): "when 'show days'
is active for a getaway card, all color in the interface should go to b&w, EXCEPT
for the days in the getaway card window- each day should be linked, shaded
according to the color code already being used (e.g. green for holidays,
yellow/orange for leave, etc.)."

- **When:** while a card's "Show days" list is open. Opening it also does what
  clicking the card does (jumps the calendar to the window and selects its first
  day), so the focused days are on screen. "Hide days", opening another card's
  days, clearing the query (✕ / Esc) or leaving Getaway ends the focus.
- **Everything else goes grey:** the rest of the interface (calendar cells
  outside the window, the rail, metric overlays, other cards, nav) is shown in
  greyscale (`grayscale` filter). A CSS filter on an ancestor can't be undone on
  a child, so apply it per element (each non-window calendar cell, each other
  rail section) rather than on the app root.
- **The window keeps colour, one kind per day:** each window day is shaded with
  the colour its chip has in the day list: Holiday green (emerald), Leave
  amber, Home day sky. Weekend chips are slate today, which would vanish among
  the grey, so Weekend gets its own colour (violet) in both the chip and the
  calendar. Shading is solid enough to read at a glance (around the strength of
  the chips' light background, deeper in dark theme).
- **Linked:** the days are drawn as one connected block with B-45's single
  continuous outline (shade bridges the gaps between cells; each week row's
  piece outlined on its own). This replaces B-45's single getaway shade for the
  focused window only; other listed windows go grey with everything else.
  **Answered 2026-12-28 (issue #48):** "linked" means joined into one block, as
  above. Day-list rows do not link to calendar days.
- **Stays in colour:** the open card itself and its day list, since the chips are
  the key to the calendar's colours.
- Builds on B-45 (continuous outline); ship after it.

**Shipped 2026-12-28.** As planned, built this way:
- The open day list now lives in `FreePage` (`daysOpen`), passed to
  `TripResults` as `openDays`/`onOpenDays`; opening also jumps to the window
  and selects its first day. An effect drops it when the query is cleared or
  the run is no longer listed (so leaving Getaway and coming back starts
  unfocused).
- `FreeCalendar` takes `focusDays` (date → kind). Cells outside it, the other
  window pieces, the Getaway header (`headerSlot`) and the month nav get
  `grayscale`; the focused window's piece (`data-focus`) is an inner grid
  using the calendar's own gap, one shade per day (`data-kind`, each reaching
  half a gap either side so the block stays joined), under one 3 px outline
  (slate-800, white in dark theme). Shades are opaque `*-300`, `*-700` in
  dark: the first cut used `/75` alpha, and the cell's green free-day fill
  showed through and shifted hues (Weekend read as Home-day blue, Leave as
  Holiday green), caught in PR review. Because the shade now hides the cell,
  each shade repeats its day number, and the selected day's emerald ring
  (which stuck out past the outline) gives way to an emerald number pill.
- Kind colours live in `src/components/dayKinds.ts` (chip and calendar shade
  side by side). Weekend is violet in both.
- Rail: the other cards, the results heading, "+N more" and the "Ignore…"
  link go grey; the open card and its day list stay in colour. The right
  rail (defense, layers) goes grey as one `aside`.
- **Deviations:** the app's corner controls (gear/refresh, rendered by
  `App`) and the share basket above the results stay in colour; reaching
  them needs state lifted out of `FreePage`, for little gain. The mock test
  checks hue classes on the window's day shades rather than on the cells,
  since the shade is drawn on the piece over the cells. Which kinds a
  window holds depends on the mock data, so the test checks every day's kind
  against its hue (and each chip's) rather than one specific holiday cell.
- Screenshots: `getaway-focus` shots in dark and light (second card's days
  open). Not eyeballed locally this run (the dev server couldn't be
  started in the sandbox); the PR's screenshot check renders them.
- Nothing remains for B-51.

## B-56: "Show days" stops greying out the rest of the app

The user reversed B-51's "everything else goes grey": opening "Show days" now
changes only the focused window. Its days keep the kind shades, day numbers,
PTO tags and single outline from B-51; nothing else gets the `grayscale` filter
any more.

**Shipped 2026-12-28.** All `grayscale` classes added for B-51 are gone: the
calendar cells, the other windows' pieces (which keep their normal getaway
shade), the Getaway header, the month nav, the other cards, the results
heading, "+N more", the "Ignore…" link and the right rail. No deviations.
The B-51 mock test now asserts that nothing carries `grayscale` while the
window is still shaded by kind. Checked in the `getaway-focus` screenshots
(dark and light). Nothing remains for B-56.

## Testing

- Mock tests: no "Ignored:" paragraph; an "Ignore…" link goes to
  `#/settings/metrics` and opens the Metrics tab.
- Mock test: card shows one stat block with cost and before → after; hovering it
  shows the math lines.
- FreeCalendar test: a window's middle cell has no left/right outline edge, its
  first cell has a left edge; picked window has the strong style.
- Mock test: hovering a window day shows the card stats instead of the free slots.
- Mock test (B-51): with "Show days" open, cells outside the window and the other
  cards carry the greyscale class; window cells carry their kind's colour class
  (a holiday cell emerald, a leave cell amber); "Hide days" removes both.
- Screenshot check (B-51) in light and dark theme with a window that has a
  holiday, a leave day and a weekend.
- Screenshot check (`getaway`, `getaway-short`).

## Out of scope

- Changing which windows are found or how they rank.
