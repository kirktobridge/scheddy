# Travel Planner: a tool you open on the left, instead of a bar above the calendar

## Goal

The user looked at the bar above the calendar and said: "Honestly I just use getaway. Not sure if
the free time setup matches the way I think or meets a need yet." To find time for anything that
isn't a trip, they open Google Calendar. So the free-time search goes, and Getaway becomes
**Travel Planner**, in the left column "so we don't have to share space with the cal".

It is not a tab beside the day card: the day card follows the day you click, while planning a trip
is a job you open, work through and close, like What if….

Mock-ups, made with the app's own components and demo data:

- [Closed](travel-planner-mockup/closed-and-month-header.png)
- [Open](travel-planner-mockup/open.png)
- [Date picker open](travel-planner-mockup/picker.png)

The month header in the last two is an older draft: see [month header](month-header.md).

## Rules

### Part 1: the panel

**Gone**

- The whole bar above the calendar: Today, Tomorrow, This weekend, Next week, This month, Pick
  dates, Getaway, Both of us, Clear, and Morning / Afternoon / Evening.
- The free-time search behind it: its results list in the left column, Share all, and its marks on
  the calendar.
- Sharing from the day card, and "Share these" under Your next moves, stay.

**Closed and open**

- Closed: a full-width **Travel Planner** button (suitcase icon, arrow at the right end) above the
  day card, always in the same spot.
- Click it -> the panel takes the place of the button, the day card and Your next moves. The green
  windows show on the calendar.
- Click the ✕ or press Esc -> the button and the day card are back, the green windows are gone.
- Panel open, click Jan 20 on the calendar -> the panel stays. Close it -> the day card shows Jan 20.
- Panel open, click Plan or Protect in the right column -> the panel closes and the day card shows
  that day, as now.
- What if… opened while the panel is open (if there is a way to) -> it takes over the left side, as
  now. Closing it brings the panel back.

**Layout.** The user called the first draft, with the old buttons moved over, "a mess, not clearly
aligned with a proper home, and geometry is all over the place". So:

- One card in the day card's shape holds the questions. Each is one row: label on the left, control
  on the right. All controls end on the same right edge, and the boxed ones have the same width and
  height.
- The answers sit below the card: a line with the count ("6 trips") on the left and the sort on the
  right, then the trip cards as they are now.

| Row | Control |
|---|---|
| Duration | One joined − 3 days + control, 2 to 14 days |
| Who | Two-way switcher, Solo / Together. The word Together is always in the relationship colour (the `relationship.dateMarker` setting, as the You & Partner section uses) |
| When | Part 1: a dropdown with the end date, from the choices of today's "Search ahead". Closed it reads "Feb 24", in the list "Mar 31 (90 days)". Part 2 replaces it |
| Ignore short events | On/off switch. Hovering the label explains it |

- No partner set up -> no Who row, and the search is for you alone.
- Sort is a quiet dropdown: Best first, Least PTO first, Soonest first. It is remembered, as now.
- The sentence "One-off all-day events count as busy; repeating ones don't" moves into the hover
  help of Ignore short events, beside "Events under an hour don't rule a day out".
- No trips fit -> the card stays as it is, and the message and "What got in the way" show below it.

**The name.** "Travel Planner" replaces "Getaway" wherever the user can read it: the panel, the
Settings help texts and labels, screen-reader labels. It also replaces the heading "When can I get
away for 3 days?". In Settings, Appearance, "Getaway windows" becomes "Travel windows". Saved
settings and colours keep working.

**Links**

- An old Getaway link (`#/?trip=3&both=1`) -> opens the panel with 3 days and Together.
- An old free-time link (`#/?preset=weekend`, `#/?month=2027-01`, or `from`/`to` without `trip`) ->
  the normal calendar, no error.

### Part 2: the When range

The user: "we want before & after, a range. Wouldn't a small calendar picker be better? And maybe
clicking in the picker should update selection in the main cal too?"

- The row shows the range, such as "Jan 11 – Jan 30". Clicking it opens a small calendar that fits
  inside the left column and doesn't cover the main calendar.
- First click, Jan 11 -> the main calendar goes to January. Second click, Jan 30 -> the picker
  closes, days outside Jan 11–30 are dimmed on the main calendar, and trips and green windows update.
- Jan 30 first, then Jan 11 -> the same range.
- **No instructions in the picker**, before or after the first click ("needless commentary"). Below
  the days there is only Reset.
- The whole trip has to fit. Range Jan 11–30, 3 days: Jan 26–28 shows; Jan 30 – Feb 1 doesn't. Clear
  from Jan 26 to Feb 3 -> only Jan 26–30 counts.
- Range Jan 11–12, 3 days -> no trips, and the message says the range is shorter than the trip.
- Nothing picked, or Reset -> from tomorrow to the last day the calendar shows, as now.
- Days up to today can't be picked, nor days more than 365 days ahead (today's limit).
- Range past the last day the calendar normally shows -> the calendar and what it loads reach that
  far while the panel is open, as "Search ahead" does now.
- One click made, then Esc or a click outside -> only the picker closes, and the old range stays.
- Clicking a day on the main calendar never changes the range.
- The range is in the link: `#/?trip=3&from=2027-01-11&to=2027-01-30`.
- An old link with `ahead=90` -> a range from tomorrow to 90 days from today.
- A link whose first day has passed -> starts tomorrow. Its last day has passed too -> as if
  nothing was picked.

## Not included

- Any change to how trips are found, costed or sorted, apart from the range.
- Something new in place of the free-time search.
- The old mobile layout: it stays frozen.

## Decided without asking

- No separate Clear button, because the ✕ is right there.
- The picker closes by itself after the second click.
- Reset, rather than a list of whole months, in the picker.

## Approach

- `QueryModeBar` and `QueryResults` go, and what only they use with them: the presets, months and
  time-of-day filter in `src/hooks/useQueryMode.ts` and `src/lib/hashRoute.ts`, and `querySlots` in
  `src/pages/FreePage.tsx`. Keep what the day card and Your next moves share with them.
- The controls exist already: `Tabs` or `ToggleGroup`, `Switch`, `SelectField`, `HelpLabel`,
  `Popover`, `Calendar`. `PickDates` in `QueryModeBar` has the two-click range logic part 2 needs,
  so move it, don't rewrite it.
- `Calendar`'s day buttons have padding that makes it about 375px wide. The mock-up needed smaller
  cells to fit a 256px pop-up.
- In a link, `trip` now wins over `from`/`to`: today `from`/`to` alone means the free-time search.
- Dimming already works through `queryRange` in `src/components/FreeCalendar.tsx`.
- Update `scripts/screenshots.cjs` (it checks the filter row), `docs/ARCHITECTURE.md`, and
  `docs/VISION.md`: say that the free-time search was removed on the user's word because it didn't
  meet a need, so that nobody builds it back. "When can we…?" stays a goal; this answer to it didn't
  work.

## Status

**Part 1 shipped (B-130, 2026-12-31).** The bar and the free-time search are gone;
`src/components/TravelPlanner.tsx` holds the closed button and the open card; `TripResults` lost
its own heading and ✕ and got the count line and a quiet sort dropdown ("Best first", …);
`useQueryMode` and `hashRoute` keep only `trip`, `lenient`, `ahead` and `both`.

Deviations and notes:

- `PickDates` went with `QueryModeBar`. Part 2 can take its two-click logic from git history
  (`src/components/QueryModeBar.tsx` before B-130) instead of rewriting it.
- `QueryModeBar.tsx` and `QueryResults.tsx` are left as empty stubs: the unattended run could not
  delete files. They can be deleted.
- `both=1` now only counts alongside `trip`; on its own it meant "Both of us" for the free-time
  search, which is gone.
- The "Getaway options" screen-reader list label is now "Trip options".
- While the panel is open, the day card and Your next moves (where What if… lives) are hidden, so
  there is no way to open What if… from it; nothing to handle there.
- Internal names (`getaway` mode, `getaway.window` token, `data-*` hooks) stay, so saved settings
  and colours keep working.

**Part 2 shipped (B-131, 2026-12-31).** The When row is a button that reads the range
("Jan 11 – Jan 30", or tomorrow to the horizon when nothing is picked) and opens a small range
calendar (`WhenPicker` in `TravelPlanner.tsx`, the two-click logic from B-103's Pick dates). The
range lives in `useQueryMode` (`setRange`, `resetRange`, and the pure `resolveRange`), and in the
link as `from`/`to`; `ahead` is read from old links and never written.

Deviations and notes:

- All boxed controls went from `w-36` to `w-40`, so a range like "Dec 30 – Feb 22" reads whole
  without truncating; they still share one width.
- The picker uses 28px cells and no horizontal padding on the day buttons, so it is about 220px
  wide. It opens under the button and ends on the button's right edge, so it stays inside the left
  column (the screenshots check this).
- The link is written with the range as it applies: a passed first day is written as tomorrow, and
  a wholly passed range drops out of the link.
- A link that opens with a range doesn't turn the main calendar to it; only the picker's first
  click does, as the plan says.
- "Shorter than the trip" reads "Those dates are 2 days, shorter than the trip." and hides "What
  got in the way", since the range alone explains it.

Remains: nothing. `QueryModeBar.tsx` and `QueryResults.tsx` are still empty stubs to delete.
