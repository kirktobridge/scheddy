# Plan 22: Getaway shows and sets how far ahead it searches

**Backlog items:** B-52
**Track:** polish (from the 2026-12-27 playtest of B-41, issue #38)

## Goal

User: "With the getaway panel open, it's not really clear how far ahead the
search is looking. This should be directly exposed to the user on this screen so
they can control it."

## Today

- Getaway searches from tomorrow to the end of the canvas horizon
  (`useQueryMode`, `mode.kind === 'getaway'`: `end = maxMs`).
- The canvas horizon is `clamp(Minimum horizon, last event on the Horizon
  calendars, Maximum horizon)` (`useHorizon`, `resolveHorizonDays`), set in
  Settings → Availability (min/max) and Settings → Calendars (Horizon column).
  In the demo that is the last work event, about 55 days out.
- The only sign of it on the panel is the small grey "Through Feb 9, 2027." at
  the start of the sentence under the heading in `TripResults.tsx`.

## Approach

- **Show it:** in the Getaway controls of `QueryModeBar` (next to the trip-length
  stepper and "Ignore short events"), a **Search ahead** dropdown whose label
  also reads as the end date, e.g. `Search ahead: 60 days (to Feb 25)`. The
  "Through …" words leave the sentence under the heading, since the control now
  says it.
- **Set it:** options 30, 60, 90, 180, 365 days, plus **Calendar (N days)** as the
  default, meaning today's behaviour (the canvas horizon). A non-default choice
  goes into the URL like the trip length (`trip=`), so a reload or a shared link
  keeps it; it is not a saved setting.
- **What a choice changes (answered 2026-12-28, issue #48: Getaway only):** the
  trip search, the events it fetches, and the calendar's visible months extend
  to the chosen end while Getaway is open; leaving Getaway puts the canvas back
  to its normal horizon. Settings stay as they are, and the choice may go past
  Settings → Maximum horizon (that limit is for the everyday canvas).
- **Shorter than the calendar:** a choice shorter than the canvas horizon (e.g.
  30 days when the calendar runs 55) only shortens the trip search; the calendar
  keeps its normal months rather than shrinking.
- **Unknown schedule:** a choice past the last event on the Horizon calendars
  (shift rota not published yet) makes those days look clear. Cards whose window
  ends after that day get a small grey "past your known schedule" note, and the
  dropdown's hover text says why. No change to how trips rank.

## Testing

- Mock test: Getaway shows the Search ahead control with the end date; the
  heading sentence no longer starts with "Through".
- Mock test: picking 180 days lists a trip that starts after the old horizon
  and the URL carries the choice;
  leaving Getaway restores the normal canvas end.
- Mock test: a card past the last work event shows "past your known schedule".

## Shipped (2026-12-28)

All of the approach above. The dropdown sits after "Ignore short events"; each
option names its end date (`Calendar (55 days, to Feb 10)`, `180 days (to Jun
25)`), and the choice is `ahead=` in the URL next to `trip=`. The query hook
returns the Getaway range from the choice; FreePage takes the canvas lookahead
as `max(horizon, choice)` only while Getaway is open, so months, the main fetch
and the other streams widen with it and snap back on leaving.

Deviations and details:

- **Known schedule:** `useHorizon` only fetches the Horizon calendars out to
  Maximum horizon, so a search past that scans them over the wider range too
  before cards can be marked; until that scan loads, no card is marked.
- **Empty result** reads "No N clear days in a row in that time." now that the
  date is no longer in the sentence.
- The "past your known schedule" note is on the cards only, not the calendar
  hover stats (B-46).

Remains: nothing. While a longer range's events are still loading, the old
data stays on screen (stale-while-revalidate), so trips past it can show
briefly before the fetch lands.

## Out of scope

- Changing Settings → Minimum/Maximum horizon or the Horizon calendars (B-48
  turns those into dropdowns).
- A custom start date for the search; it still starts tomorrow.
