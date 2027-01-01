# Plan Vacation shows the whole year: top picks, a row per month, seasons, your own ranking

## Goal

The user: "Plan Vacation 'When' window should default to having no upper bound beyond what Scheddy
itself has. 'Reset' should also revert back to that state. I'd expect it to look ahead about a
year." The last time the short window got in the way, they wanted to plan a trip months away.

Today you have to know your dates before you can see what is possible. Afterwards you see the whole
year first, go to a month in one click, and then compare trips there.

**Why the list has to change too.** Today a clear stretch gives one trip, placed in its middle. Tried
in the demo with 5 days: the normal window offers Feb 12–16. With a year, Jan 20 – Jul 19 is one
clear stretch, so that trip disappears and only May 28 – Jun 1 is left. The user wants to see "all
options". One ranked list of about 50 nearly equal trips was considered and turned down.

```
TOP PICKS                   Best first v  (ranking)
  Feb 12 – 16     No PTO
  Mar 5 – 9       No PTO
  Apr 2 – 6       No PTO

BY MONTH
  June            No PTO          4 trips >
  July            No PTO          3 trips v
     Jul 2 – 6    No PTO
     Jul 9 – 13   No PTO
     Jul 30 – ... 1 PTO
  August          1 PTO           4 trips >
```

Dates in the examples are made up. Unless an example says otherwise, there are no holidays and no
home days.

## Rules

### Part 1: top picks and months

**Which trips count as options**

- Within one clear stretch, options never overlap and start at least 7 days apart. The one with the
  fewest PTO days is taken first, then the earliest. Repeat until nothing more fits.
- 5 days, clear Wed Jan 20 – Sun Feb 14, 2027 -> Jan 20–24, Jan 27–31, Feb 3–7, Feb 10–14.
- 3 days, clear Jan 20 – Feb 2, 2027 -> Jan 22–24 and Jan 29–31 (1 PTO day each).
- 3 days, clear only Jan 20–24, 2027 -> Jan 22–24, one trip.
- 14 days, in a long clear stretch -> starts are at least 14 days apart, because options never overlap.
- The options don't depend on the sort or the ranking: those only change what comes first.

**What the list shows**

- Top picks: the 3 best trips by the picked sort, each from a different month.
- Below: one row per month in the window, in date order, with the month, its best trip's PTO and the
  number of trips.
- A trip belongs to the month it starts in: Jul 30 – Aug 3 -> July.
- A month without trips -> its row stays, faded, with "No trips", and doesn't open.
- Click July -> the main calendar turns to July, and the row opens to all of July's trips by date.
  Click August -> August opens and July closes. Click August again -> it closes.
- The calendar's own arrows don't open or close rows.
- Click a trip, in top picks or in a month -> as a card does now.
- The calendar shades every option, not only the ones in view in the list.

**When there is less to show**

- Top picks show only if the window touches more than 3 calendar months. Window Jun 1 – Aug 31 ->
  three month rows and no top picks, because they would only repeat each month's best.
- Window inside one month, such as Jan 11–30 -> that month's trips right away, without rows or picks.
- 3 trips or fewer in total -> just those trips, without rows or picks.
- No trips at all -> the message and "What got in the way", as now.

**Sorting**

- Best, Least PTO and Soonest stay. The sort chooses the top 3 and each month's best trip.
- A trip that leaves the PTO balance short is a top pick or a month's best only if nothing else fits.

### Part 2: the next 12 months

- Nothing picked -> the window is tomorrow to 365 days from today, and the button reads
  **Next 12 months**.
- Reset -> back to that.
- Jan 11 – Jan 30 picked -> the button reads "Jan 11 – Jan 30", as now.
- Panel open -> the calendar reaches as far as the window. Closed -> it has its normal length again,
  and if it was on a later month, it goes back to the last month it normally shows.
- Trips past the end of the known schedule keep their "Past your known schedule" note.
- A link without dates (`#/?trip=5`) -> the next 12 months. Links with dates work as now.

### Part 3: season buttons

The user: "It would be cool if I could also pick a season as a When window", without harming the mini
calendar. So these are shortcuts above it, and it stays as it is.

```
 Winter  Spring  Summer  Fall
 <       January 2027       >
 Su  Mo  Tu  We  Th  Fr  Sa
             ...
                        Reset
```

- Seasons are whole months, as `seasonOf` in `src/lib/countdown.ts` has them: winter Dec–Feb, spring
  Mar–May, summer Jun–Aug, fall Sep–Nov.
- Order: the current season first, then the next three. Jan 1, 2027 -> Winter, Spring, Summer, Fall.
- On Jan 1, 2027: Winter -> Jan 2 – Feb 28, 2027. Summer -> Jun 1 – Aug 31, 2027.
- Fewer than 14 days left in the season, counting from tomorrow -> its button means next year's and
  goes last. Feb 20, 2027 -> Spring, Summer, Fall, Winter, and Winter is Dec 1, 2027 – Feb 20, 2028
  (the 365-day limit).
- Click Summer -> the picker closes, the button reads **Summer**, and the main calendar turns to June.
- Open the picker again -> Summer is highlighted, and so are its dates.
- Jun 1 and Aug 31 picked by hand -> the same as Summer.
- One day clicked, then Summer -> Summer counts.
- The link has the dates (`from`/`to`), as now, and opening it reads Summer again.

### Part 4: your ranking and the score

- In Settings the user puts four things in order, and that is what **Best** means. Least PTO and
  Soonest don't change.
- Points from top to bottom: 50, 30, 15, 5. Starting order: Sooner, Less PTO, Room around the trip,
  Known schedule.

| Thing | Share of its points |
|---|---|
| Sooner | 100% for a trip starting today, falling evenly to 0% at 365 days |
| Less PTO | 100% without PTO, 15% less per PTO day, never below 0% |
| Room around the trip | a third for each clear day on the tighter side, 100% from 3 days |
| Known schedule | 100% if the trip ends within the known schedule, else 0%. No known schedule -> 100% for every trip |

- The score is the sum, 0 to 100, shown with one decimal. Trips are ranked by the unrounded number,
  and ties go in Least PTO order.
- Examples, seen from Jan 1, 2027:

| Trip | Starting order | Less PTO first, then Sooner, Room, Known |
|---|---|---|
| Feb 12–16, no PTO, 3 clear days both sides, known | 94.2 | 96.5 |
| Jan 8–12, 2 PTO days, no room, known | 75.0 | 69.4 |
| May 28 – Jun 1, no PTO, 3 clear days both sides, past known | 74.9 | 82.9 |

- In the starting order, one PTO day is worth about a month of waiting, as the user chose for B-92.
- Each trip shows its score as a plain number, and a short reason such as "No PTO, 3 clear days either
  side". The score is the same whatever the sort is.
- **Hovering the score shows nothing.** The user: "the user can go look inside Settings if they want
  to see how the score is produced." So Settings shows the points of each thing and one line on how
  it is counted. The hover on the PTO balance stays as it is.
- A small button next to the sort opens that place in Settings.
- The order is saved, and is part of the settings export and import.

## Not included

- Changes to what makes a day clear, or to what a trip costs.
- A saved default for When.
- Weights or points the user can set.
- The old mobile layout: it stays frozen.

## Decided without asking

- At most one option a week per clear stretch. Without it, 2- and 3-day trips would fill the calendar.
- The month rows follow a click only, not the calendar's arrows.
- The shares in the table above, and the points 50, 30, 15, 5.
- The ranking lives in Settings, Availability, near the PTO settings.

## Approach

- Options: `findFreeRuns` in `src/lib/trips.ts` gives one `best` per run. Let a run give several, and
  check everything that identifies a trip by `run.start` (balances, hover, list keys), because a
  stretch now has more than one.
- `listedRuns` in `src/components/TripResults.tsx` cuts at 8 and feeds the calendar's shading too.
- Window: `resolveRange` and `searchAhead` in `src/hooks/useQueryMode.ts`. The page widens the
  calendar and what it loads by `searchAhead`, which is null today when nothing is picked.
- A year of options costs more to compute: work out each day's state once, not once per option.
- Score: `bestScore` and `sortRuns` in `src/lib/trips.ts`.
- `docs/VISION.md` says "no scores". That is about scoring the user. This rates trips: say so there
  when part 4 ships.
- Update `docs/ARCHITECTURE.md` and the `travel-*` shots in `scripts/screenshots.cjs`.

## Progress

**Part 1 (B-141), in progress on branch `auto/run-53184458675`:**

- Done: `findFreeRuns` gives one `TripRun` per option (`stretchOptions` in `src/lib/trips.ts`);
  `tripKey` (= `best.start`) replaces `run.start` as the id for balances, hover and list keys.
  `listedRuns` no longer cuts at 8, so the calendar shades every option. `groupTrips` and
  `MonthRow` in `src/components/TripResults.tsx` build top picks and month rows; opening a row
  calls `onMonth`, which turns the calendar. The plan's examples are in `tests/tripOptions.test.ts`
  and pass.
- `tests/getawayLook.mock.test.tsx` is fixed: its `openGetaway` opens the first month row
  (the "By month" region) and reads the "Trips in …" list. Copy that pattern to the others.
- Tests done (run 53184458675): `tests/helpers/tripList.ts` (`tripList` opens the first month
  row with trips, `{ min }` for a busier one; `shownTrips` reads the open list) is used by the
  trip mock tests; the whole suite passes. Month-row DOM tests are in `tests/tripResults.test.tsx`.
  Deviation: the demo's trips inside one month all cost the same PTO, so the tripSort mock test no
  longer asserts that the three orders differ (the pure `tests/tripSort.test.ts` still does).
- **Part 1 shipped.** Screenshots: new `travel-month-open-*` and `travel-top-picks-1600-light`;
  views that tap or hover a card now use a January-only window (flat list), and `getaway-ahead`
  opens May's row. Parts 2–4 remain as planned.
- Was next (now done): 33 mock tests still fail because they expect the "Trip options" list right away, but the default
  window (tomorrow to the horizon) spans two or more months, so the rows start closed. Update their
  open helpers (`tests/getawayLook`, `tripFinder`, `tripSort`, `holidayPto` mock tests,
  `tripResults.test.tsx`) to open a month row, or pick a range inside one month; some assert the
  old one-trip-per-stretch set and need new expected dates. Then DOM tests for month rows (click
  opens/closes, calendar turns, empty month faded and disabled), ARCHITECTURE.md, the `travel-*`
  screenshots, and `screens.cjs --compare`.
- Tip: `npm test` output is long enough to be cut off; the test summary is easier to read with
  fewer DOM dumps (`DEBUG_PRINT_LIMIT=0` in the test env).
