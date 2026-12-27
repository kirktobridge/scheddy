# Plan 21: Getaway cards and windows

**Backlog items:** B-43 (ignore link), B-44 (card stats), B-45 (window
highlight), B-46 (window hover)
**Track:** polish (from the 2026-12-27 playtest of B-42, issue #40)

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

## B-46: hovering a window shows its stats

User: "When I hover over a highlighted window, the same stats shown on the
getaway cards can concisely appear in the tooltip, overriding the typical tooltip
message that is shown today."

- In Getaway mode, hovering a day inside a listed window replaces the free-time
  hover preview with that window's card stats: dates, the B-44 stat block (cost,
  balance before → after, short by), and the holiday note if any.
- Days outside windows keep today's hover preview.

## Testing

- Mock tests: no "Ignored:" paragraph; an "Ignore…" link goes to
  `#/settings/metrics` and opens the Metrics tab.
- Mock test: card shows one stat block with cost and before → after; hovering it
  shows the math lines.
- FreeCalendar test: a window's middle cell has no left/right outline edge, its
  first cell has a left edge; picked window has the strong style.
- Mock test: hovering a window day shows the card stats instead of the free slots.
- Screenshot check (`getaway`, `getaway-short`).

## Out of scope

- Changing which windows are found or how they rank.
