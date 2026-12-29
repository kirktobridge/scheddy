# Plan 30: Fixes and polish from UAT #105

From the user's comments and ticks on issue #105 (2026-12-29). Each section is
one backlog item that ships by itself. The user's own words are quoted.

## B-81: Faded day numbers are readable, and fade the same way

User: "we need to change how we de-emphasize day numbers for days not in the
currently viewed month, because 1 and 2 are almost invisible here" (dark theme,
Jan 1–2 at the end of the December view, on the white free-time fill). The
user also ticked: "Nov 29–30 at the top of December fade like the other past
days. Earlier-month days get a brighter label than past December days, so they
stand out when they should fade back."

Cause: since B-57 the free-time fill in the dark theme is white, but the faded
label from B-64 (`dayNumClass` in src/components/FreeCalendar.tsx) is
`dark:bg-slate-900/50 dark:text-slate-400`, grey on grey on white.

- Every day number has at least 4.5:1 contrast against what it sits on, in
  both themes, whatever the fill under it (free, busy, past, window).
- Days outside the month and past days are still visibly quieter than upcoming
  days of the month, by a means other than low-contrast text (for example a
  lighter font weight and no pill, or a smaller label). Decided by the
  builder; check it in both themes.
- Earlier-month days (Nov 29–30 in December) are past days, so they look like
  the other past days. Later-month days (Jan 1–2) share one faded look with
  them.
- Feedback **ask**: whether the new fade looks right is the user's call.

**Shipped 2026-12-29.** The pill looks moved out of the component into
`DAY_NUM` / `dayNumberClass` (src/components/FreeCalendar.tsx). Every pill is
now opaque, so what's under it can't change its contrast: upcoming days are
semibold `slate-800` on white (dark: `slate-100` on `slate-900`); faded days
(past, and any day outside the card's month) are normal weight `slate-500` on
a pill in the card's own colour (white / dark `slate-800`), so on a bare past
cell it reads as no pill. Today gained an opaque pill too. tests/dayNumber.test.ts
computes each pill's contrast from Tailwind's theme and index.css (≥ 4.5:1 in
both themes) and pins Nov 29–30, past December days and Jan 1–2 to the one
faded look. Kept from B-63: inside a Getaway window, next-month days in the
data range still read as upcoming, so a window's days match. No deviations;
UAT in [docs/uat/B-81.md](../uat/B-81.md).

## B-82: The previewed what-if day shows its grey stripes

Ticked as written: the red "loses free time" strike (`whatif-lost`) is drawn
over the B-76 grey hatch on the day being tested, so it reads pink. On a day
that has the hatch, draw the hatch on top (or skip the strike there); other
days that lose time keep the strike.

**Shipped 2026-12-29.** Took the "skip the strike there" option: in
src/components/FreeCalendar.tsx a cell with a `hatch` layer draws no `strike`
layer, since the strike's red wash would tint the stripes pink even under them.
The cost still shows in the what-if panel. Tests in
tests/freeCalendarGhost.test.tsx (hatched day: no strike; another lost day:
strike kept) and tests/whatIf.mock.test.tsx. Checked in the `home-whatif`
screenshots. No deviations.

## B-83: The selected day's outline stays inside the picked Getaway window

Ticked as written: on the selected day inside the picked window (Dec 31 in the
demo), the day's `ring-2 ring-offset-1` is taller than the window block and
pokes out above and below. Inside a window, the selected day shows no ring of
its own, or one drawn inside the block. Outside a window, it is unchanged.

**Shipped 2026-12-29.** In src/components/FreeCalendar.tsx a day covered by
any window piece drops the cell's `ring-2 ring-offset-1`; the piece draws an
`inset-1` emerald outline (`data-piece-selected`) on that day instead, inside
the block's 3 px border. Deviation: this applies to every window, not only the
picked one, since an unpicked window's opaque block clips the ring the same
way. Tests in tests/freeCalendarWindows.test.tsx; the B-45 mock test now finds
the selected day by that outline. Checked in the `getaway-picked` screenshots,
both themes.

## B-84: Clicking a Getaway card closes its PTO math pop-up

Ticked as written: Tab to a card, then click it, and the pop-up stays open over
the next card until you click elsewhere. A click on the card closes it. Hover
and Tab still open it (B-65).

**Shipped 2026-12-29.** The card's `onClick` in src/components/TripResults.tsx
now closes its math before picking the run: a card already focused by Tab gets
no new focus event on click, so B-65's pointer guard never ran. Test in
tests/tripResults.test.tsx (Tab-focus, click → closed; blur and Tab back →
open again). No deviations.

## B-85: Dark theme main buttons change visibly on hover

Ticked as written: the primary buttons go from 95% to 97% white on hover. Make
the hover step clearly visible (around 85% white, or a visible outline), in the
dark theme only; light theme is unchanged.

**Shipped 2026-12-29.** The primary button's colours are one shared class,
`PRIMARY_BUTTON` (src/components/ActionButton.tsx), now also used by the Year
view's "Load past year" button. It adds `dark:hover:bg-emerald-800`, 85% white
in the dark theme's remapped scale, so hover goes 95% → 85% white; the light
theme keeps `hover:bg-emerald-400` (37% → 50% grey). Changing the dark
`emerald-400` itself was ruled out: it is the dark theme's accent text colour
in about twenty places. tests/primaryButtonHover.test.ts reads the real theme
colours (the resolver from tests/dayNumber.test.ts, moved to
tests/helpers/themeColors.ts) and checks the dark step, the unchanged light
values and ≥ 4.5:1 text on the hover fill; `primary-hover-*` browser-check
screenshots show the hovered welcome-card button in both themes. Not changed:
with a custom accent, the dark hover is still a fixed grey (85% white) rather
than a shade of the accent (B-86 note). Buttons with no hover style before
(Account panel) still have none. No deviations.

## B-86: Button text stays readable with a light custom accent

Ticked as written: with a light Primary accent (Settings → Appearance), buttons
get white text on a light fill. Pick the text colour from the accent's
lightness: dark text on a light accent, white on a dark one. The default white
accent in the dark theme already uses dark text; keep that.

**Shipped 2026-12-29.** The Primary accent token now also drives its text
colour: `applyTokenVars` (src/lib/designTokens.ts, new `onColorVar`) sets
`--color-emerald-950`, the text on every accent fill, to black or white,
whichever has the higher WCAG contrast against the custom colour
(`onAccentColor`, src/lib/colorMix.ts). Pure black rather than near-black, so
every colour gets at least 4.58:1. With no custom accent the variable is
removed and each theme's own value applies, so the built-in looks don't change.
Deviation: the selected day-number pill used `emerald-600`, a shade a custom
accent doesn't touch, so it would have put the new text on the old grey; it now
uses `emerald-500` (the accent itself) like the buttons. In the built-in light
theme that pill is a touch lighter (37% vs 30% grey, white text). Not changed:
hover fills (`emerald-400`) still come from the built-in scale, so a button's
hover shade doesn't follow a custom accent; B-85 handles hover. Tests in
tests/onAccent.test.ts and tests/designTokens.mock.test.tsx; `accent-*`
browser-check screenshots.

## B-87: Good news is green again

**Answered (issue #105, question 1):** "Green for good news, grey for everything
else." Text that means "fine" goes green in both themes: "No PTO" on a Getaway
card, a balance after a trip that did not drop or stays healthy, what-if "ok"
lines (`tone: 'ok'`) and "booked" messages. Use `green-*`, not `emerald-*`,
since emerald is the remapped monochrome accent (B-57). Everything else stays
grey and white. Warnings stay amber and red.

**Shipped 2026-12-29.** The good-news colours are shared classes in the new
src/components/tones.ts: `GOOD_TEXT` (`green-700`, dark `green-400`) for "No
PTO" and a balance after that didn't drop (TripResults' `StatBlock`) and the
what-if `ok` tone (WhatIfCard), and `GOOD_BANNER` for FreePage's
Booked / Held / Protected banner. Read "stays healthy" as the existing
not-dropped case: a balance that drops but stays above zero is still amber
(B-44's warning), a shortfall rose. Deviation: the same banner also showed a
failed Protect's error in green; it now takes `WARN_BANNER` (rose). Not
changed: other green-meaning text that isn't in the list (Settings → Account's
"Downloaded…" / "Imported…" notes, "free after work" in the day card) is
still the grey accent; a later item could move them to `GOOD_TEXT`. Tests:
tests/goodNewsColours.test.ts (real greens in both themes, ≥ 4.5:1 on cards,
page and banner), tests/goodNews.test.tsx (which elements are green and which
stay amber/rose), tests/quickHold.mock.test.tsx (the Held banner);
`getaway-goodnews-*` browser-check shots.

## B-88: What-if stops mentioning knock-on top picks

User: "'Drops Sat 1/16 and Sun 1/17 from your top picks (less room around
them)' this is unnecessary to show/say/visualize, remove it."

- `describeWhatIf` (src/lib/whatIf.ts) no longer writes the `pick-knock` line.
- Those days no longer get the red strike on the calendar (`ghostLayers` in
  src/pages/FreePage.tsx adds `picksLost` to `whatif-lost`; keep only the
  picks on the event's own days).
- A knock-on pick loss alone no longer counts as an impact: if nothing else
  changes, the panel says it fits.
- Kept: "Knocks Sat 1/16 off your top picks" for the event's own days, and
  "moves up into your top picks".

**Shipped 2026-12-29.** `simulateWhatIf` (src/lib/whatIf.ts) now keeps only
picks on the event's own days in `picksLost`, so the `pick-knock` line, the
red strike on those days (FreePage's `ghostLayers` reads `picksLost`) and their
weight in `noImpact` all go at once. Deviation: a pick only moves up to replace
one that dropped, so when no pick on the event's own days drops, `picksGained`
is empty too; otherwise a knock-on loss alone would still show "Sat 1/23 moves
up into your top picks" (and its ⬆️ marker) instead of "fits". When an own-day
pick does drop, every promotion is still listed, including any that replaces a
knock-on loss. Tests in tests/whatIf.test.ts: the knock-on case reports no pick
change, and an event that only shrinks another pick's runway says it fits.

## B-89: A "DEMO" badge that is always on screen in demo mode

User: "There should be a clear visual indicator I can see at all times
indicating that I'm in Mock mode. 'demo data' does this well enough, let's
shorten it to demo and go all caps- DEMO. Also make sure this indicator
disappears when not in mock mode."

- The chip in src/components/CornerControls.tsx reads "DEMO". Keep its amber
  colours and its hover title.
- It stays on screen when the page scrolls and in Settings (it now sits inside
  the scrolling `<main>` in src/App.tsx, so it scrolls away). Pin it to the
  top-right corner, or make the corner controls sticky; builder's choice.
- A test proves it is absent with `?mock=0` and with no mock flag.

**Shipped 2026-12-29.** The whole corner cluster (DEMO, refresh, settings) is
pinned: `position: fixed` at the spot `<main>`'s padding used to put it, with a
translucent page-coloured backing so it reads over content scrolled beneath.
The row it leaves keeps the cluster's height, so nothing on the page moves.
Not `sticky`: the window, not `<main>`, scrolls, and `<main>`'s
`overflow-y-auto` would stop a sticky child sticking (it would also start the
FreePage side panels sticking, a separate change). The chip is semibold with a
little letter spacing for the caps. Tests: tests/mockBadge.mock.test.tsx (DEMO
text, pinned classes, absent with no flag and after `?mock=0`); the browser
check scrolls Settings → Metrics to the bottom at 1280×800 in both themes and
checks the badge is wholly on screen, and loads `?mock=0` to check it's gone.

## B-90: The picked Getaway window tags every day with its kind

User, about the "Show days" list (its day list and the calendar shading it
turns on, B-51/B-56): "remove this feature and the full-on shading it does and
replace it with this behavior: when a card is selected, show pills just like
the PTO pill for each day. Re-use the colors you had in the Show days list for
home, holiday, weekend, etc. keep pill labels short: HOME, HOL, WKD, etc."

- Remove the "Show days" / "Hide days" button, the `DayBreakdown` list in
  src/components/TripResults.tsx and the kind shading of the focused window
  (`focusDays`, `KIND_SHADE` in src/components/FreeCalendar.tsx).
- When a card is picked (its window is the strong one, B-63), every day of
  that window gets a tag in the PTO tag's place and style (B-58): **PTO**,
  **HOME**, **HOL**, **WKD**, on the kind's hue (`KIND_TAG`).
- Other windows keep showing only their PTO tags, as today (B-55).
- Picking another card or clearing the query moves or removes the tags.
- `KIND_LABEL` stays for the hover stats and the math pop-up if they use it;
  only the calendar tags use the short labels.
- Feedback **ask**: it replaces a view.

**Shipped 2026-12-29.** `WindowBlock.pto` became `tags` (date → kind): FreePage
gives every listed window its PTO days, and the picked (strong) one every day.
FreeCalendar's `DayTag` draws them in the old PTO tag's place and style,
labelled from the new `KIND_SHORT` (src/components/dayKinds.ts) on `KIND_TAG`'s
hue. Removed: the "Show days" button and `DayBreakdown` (TripResults), the
`openDays`/`onOpenDays` props, FreePage's `daysOpen`/`focusDays`, the
focused-piece branch in FreeCalendar, and `KIND_SHADE` / `KIND_CHIP`.
Deviation: `KIND_LABEL` is gone too, since nothing else used it (the hover
stats and math pop-up never did). With no "Show days" button between cards,
Tab now goes card to card. Tests in tests/freeCalendarWindows.test.tsx,
tests/tripFinder.mock.test.tsx (picked window tags, others PTO only, moving
and clearing), tests/dayKinds.test.ts; `getaway-tags-*` browser-check shots
replace `getaway-focus-*`. UAT in [docs/uat/B-90.md](../uat/B-90.md).

## B-91: Getaway card cost says "PTO" instead of "days"

User: "the down arrow indicator + 'N days' can be changed to indicator + 'PTO'".
Today the card's stat block reads "▼ 2 days" (StatBlock in
src/components/TripResults.tsx).

**Answered (issue #109):** keep the number. A trip that costs 2 PTO days reads
"▼ 2 PTO", and one that costs 1 reads "▼ 1 PTO".
"No PTO" is unchanged. The screen-reader text keeps saying "2 days of PTO".

**Shipped 2026-12-29.** `StatBlock` (src/components/TripResults.tsx) now shows
"▼ 2 PTO" / "▼ 1 PTO": "days of" moved into the existing sr-only span, so a
screen reader still reads "2 days of PTO" and the card's accessible name is
unchanged. "No PTO" is untouched. Test in tests/tripResults.test.tsx (visible
text for 1 and 2 days with no "day" in it, spoken text kept); checked in the
`getaway-short` screenshot. No deviations.

## B-92: Sort Getaway cards by Best, Least PTO or Soonest

User: "the cards should be sortable by Least PTO, Soonest, and Best which should
optimize both".

- A small three-way control above the cards: Best, Least PTO, Soonest. Best is
  the default; the choice is remembered in settings.
- **Least PTO** is today's order (`findTripRuns`: fewest PTO days, then most
  slack, then earliest).
- **Soonest** orders by the window's first day.
- **Best** weighs both: score = PTO days + (days from today to the window's
  first day) ÷ 30, lowest first, ties by Least PTO order. **Answered (issue
  #109):** one PTO day is worth a month of waiting. A no-PTO trip 21 days out
  (0.7) beats a 1-PTO-day trip 7 days out (1.23), and that trip beats a no-PTO
  trip 60 days out (2).
- In every order, trips that would leave the balance short still go last
  (B-42). The sort applies before the top 8 are cut (`listedRuns`), so the
  calendar's windows follow the cards.
- Feedback **ask**: a new control.

**Shipped 2026-12-29.** `sortRuns` and `bestScore` in src/lib/trips.ts
(`findFreeRuns` keeps its own Least PTO order, now a shared comparator); Best
scores PTO days + days from today to `best.start` ÷ 30 (`WAIT_DAYS_PER_PTO`),
ties in Least PTO order; Soonest ties the same way. New setting `tripSort`
('best' default; an unknown value in a stored or imported file falls back to
Best, no version bump since a missing key just defaults). `listedRuns` takes
the order and today, sorts, then moves short trips last, then cuts to 8;
FreePage passes `settings.tripSort` to both the cards and the calendar's
windows. The control is a "Sort" row of three chips above the cards, styled
like the time-of-day filters, shown when there are two or more trips.
Deviation: the old B-44 mock test and nothing else assumed Least PTO comes
first; it now opens with `tripSort: 'leastPto'`. Tests in tests/tripSort.test.ts
(the plan's three examples unchanged, each order, ties, short last, sort
before the cut, setting) and tests/tripSort.mock.test.tsx (control, each order
on the demo, windows follow cards, remembered). Screenshots
`getaway-sort-1600-dark` and `getaway-sort-soonest-1280-light`. UAT in
[docs/uat/B-92.md](../uat/B-92.md).

## B-93: Getaway windows are green on the calendar

User: "Not liking the yellow for the trip windows, maybe green is better? Try
it". Windows take `metric.default` (amber `#fbbf24`), shared with the top-pick
and query rings. Give the windows their own colour token, defaulting to a
green, and leave the rings amber. It must stay distinct from the HOL tag's
green (B-90) and readable under white day numbers. Feedback **ask**: the user
said "try it".

**Shipped 2026-12-29.** New colour token `getaway.window` (src/lib/designTokens.ts,
its own "Getaway" group in Settings → Appearance), default mint green
`#6ee7b7` (Tailwind emerald-300, a literal hex, so the monochrome emerald remap
doesn't touch it). FreePage passes it as FreeCalendar's `windowColor`; the
top-pick, week-pick and query rings keep `metric.default` amber. Kept light so
the HOL tag's darker, more saturated `green-600` stands apart: in the light
theme by lightness (≥ 2:1), in the dark theme, where the 58% shade over the
dark card lands near the tag's lightness, by saturation (OKLab ΔE ≥ 0.1).
Day numbers already sit on opaque pills (B-81), so the shade can't affect
them. Tests in tests/windowColor.test.ts (token is green, rings stay amber,
HOL vs shade in both themes, far from the old amber) and
tests/tripFinder.mock.test.tsx (every window block in the demo uses the green).
Checked in the `getaway-tags-*` screenshots. No deviations. UAT in
[docs/uat/B-93.md](../uat/B-93.md).

## B-111: Picking a Getaway card doesn't box the first day

User, in the UAT of B-90 (issue #120): "now the first day of the highlighted
travel window is boxed for some reason? I guess it's because clicking a getaway
card selects the first day in its window by default."

That guess is right: the picked window is the one that holds the selected day, so
picking a card selects its first day, and B-83 draws that day's outline inside
the block.

- Clicking a card still picks its window and shows its month. No day inside the
  window gets a box of its own (`data-piece-selected` in
  src/components/FreeCalendar.tsx).
- The picked window keeps its stronger outline, deeper shade and day tags.
- Clicking a day inside another window still picks that window, also with no box
  on the day.
- A selected day outside every window keeps its usual outline.
- Update the B-83 tests on purpose: they expect the box inside the block.

**Shipped 2026-12-29.** src/components/FreeCalendar.tsx no longer draws the
`data-piece-selected` outline. A day covered by any window piece still drops
the cell's `ring-2 ring-offset-1` (B-83), so a selected day inside a window has
no box at all; outside windows the ring is unchanged. The selected day's number
pill in the block keeps its accent fill (B-81's `selected` look), the only sign
of which day is selected. The B-83 tests in tests/freeCalendarWindows.test.tsx
now check for no box on the first day, a middle day and inside an unpicked
window; tests/tripFinder.mock.test.tsx finds the selected day by its pill.
Checked in the `getaway-tags-*` screenshots, which click a card. No deviations.

## Not an item: why the right panel has graphs in demo mode

User: "Unsure why the Defense area looks pretty different in mock mode- it has
histograms/graphs but I don't see this in non-mock mode. Why?" The small bar
graphs are 12-month history sparklines (B-21). Demo mode seeds a year of past
months (`mockMonthlyHistory`, src/api/mock.ts). With real calendars, the app
records only last month on first use, and a sparkline needs at least two
months, so none show until the Year view's "Load past year" button fills in the past year or another
month closes. Answered on the issue; no change.

## Out of scope

- Mobile layouts (frozen).
