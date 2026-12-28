# Plan 28: Fixes and polish from UAT #44

The user ticked all of these on issue #44 (2026-12-28). Each section is one
backlog item that ships by itself. Most are small. Where the user wrote a
comment, it is quoted.

## B-63: Getaway windows: readable day numbers, one solid block, clear pick

On the calendar, the window shading (`[data-window-piece]`, B-45) is drawn on
top of the cells, so it dims the day numbers. Jan 1–2 are hard to read in dark
mode. Thin lines still split a block, and the clicked window looks almost the
same as the others.

- Day numbers sit above the shade at full strength, the same as the B-51
  focused piece, which already repeats each number on top.
- No cell borders or lines show inside a window piece, so each week row's piece
  reads as one solid rounded block.
- The picked window clearly stands out. Make it noticeably deeper (around 55–60%
  vs 20% for the others) with a solid 3 px outline in the theme's strong colour
  (slate-800 light, white dark), and the other windows' outlines thinner and
  fainter. Check that the pick stands out in both themes.
- Feedback **ask**: whether it looks right is the user's call.

**Shipped 2026-12-28.** Each window piece (src/components/FreeCalendar.tsx)
now has an opaque card-coloured base (`bg-white` / `dark:bg-slate-800`) under a
translucent shade (`[data-window-shade]`: 20%, the pick 58%), and repeats every
day number on top on the calendar's own columns, styled by the same
`dayNumClass()` as the cell. The pick has a 3 px `border-slate-800` /
`dark:border-white` outline; the others a 1 px outline in the window colour at
half strength. Deviations: the opaque base means a window hides each day's
free/busy fill, rings and markers (the only way to hide the gaps between
cells; hovering still shows the window's stats). Next-month days inside a
window get a full-strength number, not the faded one, since the Jan 1–2 case
was the complaint; the faded cell outside a window is left to B-64. Tests in
tests/freeCalendarWindows.test.tsx; the existing `getaway-picked-1600-*`
screenshots show the pick in both themes. UAT in docs/uat/B-63.md. Nothing
remains.

## B-64: Greyed next-month days: readable numbers, only trip highlights

- The day numbers on next-month days (for example Jan 1–2 in the December view)
  stay readable on the green free-time fill. Keep the faded look but darken the
  number (light theme) or lighten it (dark theme) until it is clearly legible.
- **Answered (issue #44, question 5):** "Only highlight trip days there." On
  next-month days, keep only Getaway trip highlights (window pieces, PTO tags,
  B-33's trip-day highlight). "Days to protect" rings and other metric overlays
  are not drawn there, because the right-hand panel only counts the month shown.

**Shipped 2026-12-28.** In src/components/FreeCalendar.tsx a next/previous-month
day's number is now `text-slate-500` / `dark:text-slate-400` on a faint pill
(`bg-white/60` / `dark:bg-slate-900/50`): still fainter than an in-month day,
but legible on the green fill. Those days draw no metric layers (days to
protect, top-picks-this-week, partner-off tint, overlap rings, ❤️ date markers)
and no ★ top-pick star. Getaway window pieces and PTO tags still draw there.
Deviation: the plain query ring (e.g. "Custom…" range) also still draws there.
It is a direct answer, not a metric the panel counts, and it is what B-33's
trip highlight used to be. A new `spillover` flag on `OverlayLayer` lets a layer
opt in, and only the query layer does. Tests in
tests/freeCalendarSpillover.test.tsx. The existing `home-1600-*` screenshots
show Jan 1–2 in both themes. Nothing remains.

## B-65: Getaway card PTO math pop-up opens on hover or focus only

Clicking a card leaves the B-44 math pop-up open over the next card until you
click somewhere else. The pop-up should show only while the pointer is over the
stat block or while it has keyboard focus (`:focus-visible`, not focus from a
mouse click). Moving away closes it.

**Shipped 2026-12-28.** Deviation: the card button doesn't test
`:focus-visible` itself (jsdom always answers false, so a test couldn't prove
it). Instead a pointer press on the card marks the focus that follows as mouse
focus, which doesn't open the math; Tab focus still does, and the flag clears
on click so a browser that doesn't focus buttons on click (Safari) can't leave
it set. Hovering the stat block works as before. Tests in
tests/tripFinder.mock.test.tsx; the browser check clicks the first card, moves
away, fails if the pop-up stays, then Shift+Tab/Tab back and expects it
(`getaway-math-keyboard-1600-light`). Nothing remains.

## B-66: Calendar hover card stays on screen

On the lower rows, a tall hover card (a long free stretch plus a holiday note,
or B-46 window stats) can run off the bottom of the window. Measure the card
after it renders. If it would pass the bottom of the viewport, open it above the
cell, or shift it up so it fits. Do the same at the right edge.

**Shipped 2026-12-28.** `HoverShell` (src/components/FreeCalendar.tsx) renders
the card hidden, measures it in a layout effect and places it with the new pure
`placePopover()` (src/lib/popoverPlacement.ts): below and centred when it fits,
above when it doesn't and above does, otherwise the roomier side shifted to fit
(top edge wins for a card taller than the window). Left/right are clamped 8 px
inside the viewport. This replaces the old fixed "140 px" guess. Tests in
tests/popoverPlacement.test.ts and tests/freeRegression.mock.test.tsx; the
browser check hovers the bottom-right cell and the last Getaway window day at
1280×800 and fails if the card leaves the screen. Nothing remains.

## B-67: "Ignore…" link shows a count and names only trips on screen

- The link reads "Ignore… (2)", with the number of events it means.
- The events it lists (and counts) are only the ignored repeats that touch the
  listed trips (`listedRuns()`) inside the dates shown. It no longer lists
  events from hidden trips or outside the search window.
- With nothing to ignore, the link is hidden, as it is today.

**Shipped 2026-12-28.** `TripResults` (src/components/TripResults.tsx) now
takes the skipped-by-date map (`skipped`) instead of a ready-made `ignored`
list, and runs `ignoredInRuns()` over its own `listedRuns()` (the eight cards),
so the link's names and count can't drift from the cards on screen. The count
is distinct event titles: "Ignore… (1)" for a weekly "Trash day". "Dates
shown" is each listed run's whole clear span (the card shows both the best
window and "Clear Jan 16 – Feb 19"); runs never pass the search window, so
nothing outside it is counted. The near-miss view's link shows a count too.
Tests in tests/tripResults.test.tsx (a repeat in a hidden ninth run, between
cards and past every trip is not counted; only-hidden hides the link) and
tests/tripFinder.mock.test.tsx; new browser check `getaway-ignore-1600-light`
expects "Ignore… (". Nothing remains.

## B-68: PTO settings: "As of Dec 27" balance date, plain expiry, tidy home days

All in Settings → Availability:
- The balance field's label is "PTO balance (hours)" instead of "Balance today
  (hours)". Under it, a short "As of Dec 27" note shows `leaveBalanceDate` as a
  short date. Show the year too ("As of Dec 27, 2025") when it is not this year.
- The carry-over expiration picker shows only month and day: "Mar 31, every
  year". It still opens a calendar to pick. Stored as before; only the display
  changes.
- "Home days can be back to back" is hidden when home days per week is None.

**Shipped 2026-12-28.** In src/pages/settings/AvailabilityPanel.tsx the
balance field is "PTO balance (hours)", with a right-aligned "As of Dec 27"
under it from the new pure `balanceAsOf(date, today)`
(src/lib/leaveBalance.ts), which adds the year when it isn't this year. The
expiry box shows `expiryLabel()`'s "Mar 31, every year" (or "Not set") with a
calendar icon. An invisible date input covers it, so clicking still opens
the browser's calendar (`showPicker()` where supported), and the value is
stored as yyyy-MM-dd as before. "Home days can be back to back" hides at 0
home days. Since B-60, Hybrid only offers 1–5, so this matters only for an
old saved "None". Deviation: the old "Leave blank to turn tracking off."
line under the balance is gone. The balance explainer already says it, and
the note now reads only "As of …". Tests in tests/leaveBalance.test.ts and
tests/availabilitySettings.mock.test.tsx; browser checks
`settings-leave-balance-1600-dark` (expects "As of " and "Mar 31, every
year") and the new `settings-balance-asof-lastyear-1600-light`. Nothing
remains.

## B-69: Carried-over hours clear when a new year's balance is entered

**Answered (issue #44, question 2):** "Clear it when the year has changed."
When the user types a new PTO balance and the old `leaveBalanceDate` is in an
earlier year than today, set `leaveCarriedOver` to 0 together with the new
balance and date. Show a one-line note by the field ("Carried-over hours
cleared for the new year") so the change is visible. Editing the balance within
the same year leaves it alone.

**Shipped 2026-12-28.** The rule is the pure `clearsCarryOver(prevDate, today,
carried)` (src/lib/leaveBalance.ts); the balance box in
src/pages/settings/AvailabilityPanel.tsx calls it on each edit and saves
`leaveCarriedOver: 0` with the new balance and date. The note ("Carried-over
hours cleared for the new year.") shows under the box for the rest of the
visit, and the carried-over box redraws to show 0. Small additions: the panel
remembers the last balance date across a blanked box, so select-all-and-retype
(which briefly turns tracking off) still clears; and with 0 hours carried over
there is nothing to clear, so no note. Tests in tests/leaveBalance.test.ts and
tests/availabilitySettings.mock.test.tsx; browser check
`settings-balance-newyear-1600-dark` (new `fill` step in
scripts/screenshots.cjs). Nothing remains.

## B-70: Trip cards say when carry-over hours were lost at New Year

When a trip's balance math crosses Jan 1 and the carry limit drops hours, the
card's math pop-up (and the B-46 hover stats) gets a line like "−8 h at New
Year (carry-over limit 40 h)". The stat block's numbers stay the same; only the
explanation is new. Do the same for hours lost at the carry-over expiry date if
the engine already tracks it.

**Shipped 2026-12-28.** `ledger()` (src/lib/leaveBalance.ts) now splits each
day's `forfeited` into `capped` (Jan 1 limit) and `expired`, and
`TripBalance.losses` lists each loss from the balance date through the trip's
last day, marked as before or during the trip. In the math pop-up
(`mathLines`, src/components/TripResults.tsx) a loss during the trip replaces
the old "Carry-over forfeited" line with "Lost at New Year (carry-over limit
40 h)" or "Lost when carry-over expired Mar 31", with its hours in the sum. A
loss before the trip is already inside "Before the trip", so it shows as an
indented note under it with no number: "Includes −24 h lost at New Year
(carry-over limit 40 h)". The B-46 calendar hover lists every loss in amber
under the dates. Expiry losses are covered too (the engine tracked them).
Deviation: losses before the trip are included, not only ones the trip
crosses, since otherwise a February trip's "Before" would hide the cut. The
demo data shows it (64 h balance, 40 h limit). Tests in
tests/leaveBalance.test.ts, tests/tripResults.test.tsx and
tests/tripFinder.mock.test.tsx; the `getaway-math-1600-dark` and
`getaway-hover-1600-dark` browser checks expect the new text. Nothing remains.

## B-71: A trip starting on the balance date costs PTO

**Answered (issue #44, question 4):** "Yes, my balance is from the start of the
day." User: "right now my company uses Workday, so I'd use whatever basis sounds
right as far as what day PTO is as-of." Treat the typed balance as the balance
at the start of `leaveBalanceDate`. A trip that starts that day spends PTO that
day. Accruals are handled as they are today. Update the hover-explainer wording on the balance field to match.
Workday shows a balance "as of" a date, so this matches what the user reads
there.

**Shipped 2026-12-28.** `ledger()` (src/lib/leaveBalance.ts) now starts on the
balance date itself, and `plannedLeaveDates` / `tripBalance` count leave on or
after it. On the balance date only leave and a carry-over expiry apply; that
day's accrual and the Jan 1 carry-over cap are taken as already in the typed
number (accruals unchanged, as asked). The "Balance today (hours)" explainer
now says "as of the start of today, like the 'as of' balance Workday shows".
Nothing remains.

## B-72: Date nights come only from the rule you pick

"Call mom, every 3 weeks" shows as "N days overdue for a date", because
`resolveDateRule` (src/lib/relationship.ts) falls back to the first rule when
none looks date-related. User: "The date night recognition/matching should be
configurable in the appropriate settings section."

- Drop the first-rule fallback. Keep the name/keyword "date" guess only for
  settings that never picked a rule (a migration that writes the guess into
  `dateRuleId` once is fine).
- The "'Date' events come from" picker (Settings → Metrics → Date picking)
  gets a "None" option. With None, nothing counts as a date: no date row, no
  overdue nudge, and no date ranking.
- Move the picker to the top of Date picking and give it a hover explainer like
  the other Metrics labels (B-53): "Which rule's events count as dates. Its
  keyword and calendars decide what matches (edit them under Metric keywords)."
- In Metric keywords, the chosen rule's row shows a small "Date nights" tag, so
  the link between the rule and date nights shows where the keyword is edited.

**Shipped 2026-12-28.** `resolveDateRule` returns the picked rule; an empty
`dateRuleId` is "None" and returns nothing. Deviation: no migration. A
`dateRuleId` that points at a deleted rule still falls back to a date-looking
rule (name or keyword "date") at read time, which covers settings that never
picked one. Only the first-rule fallback is gone. With None (or no match) the
rail has no date row, `computeRelationshipOverlays` ranks no candidates
(`noDateRule`), and the "❤️ Date Options" layer is hidden. The old date rule's
rhythm then shows as a plain ritual row. The "Date nights" tag shows only in
relationship mode, since Date picking only shows then too. Nothing remains.

## B-73: Rhythm number box: clearable, capped at the maximum

In the rule Rhythm field (src/pages/settings/MetricsPanel.tsx), deleting "3" to
type "5" gives "35", because an empty box snaps back. Let the box be empty while
typing (keep a local text state) and save on a valid number. Values above the
max (52 weeks / 365 days, 10 per week for quotas) are clamped to the max on
blur. An empty box on blur goes back to the last saved value.

**Shipped 2026-12-28.** `RuleRhythm` (src/pages/settings/MetricsPanel.tsx)
keeps the box's text in local state while editing. A whole number from 1 to
the max saves as you type; on blur (or Enter) a bigger one saves as the max and
an empty or invalid box shows the saved number again. Small addition: switching
the mode also caps the carried-over number, so "every 30 days" turned into
"times a week" becomes 10, not 30. Test in tests/rituals.mock.test.tsx (clear
then type 5, empty blur, 35 → 10, 99 weeks → 52, 1000 days → 365). No browser
check added: nothing visual changed. Nothing remains.

## B-74: Rhythm rows on the right-side panel fit on one or two lines

At 1600px, the wide "1 of 3" value squeezes the Gym row's text into a
five-line column. Let the label take the room and the value stay narrow (no
wrap, `shrink-0`). Shorten the value if needed. Check in a 1600px screenshot.

**Shipped 2026-12-28.** In src/components/DefenseRail.tsx every row's value
is `shrink-0 whitespace-nowrap`, and a value that isn't a plain number ("1/3",
a rhythm's "Sat 1/2", "—") steps down from `text-3xl` to `text-xl`. The quota
value is shortened to "1/3" (was "1 of 3") and its detail to "1 booked · next
Sat 1/2" (was "1 booked ahead · next free: Sat 1/2"); both were needed, since
nowrap and the smaller size alone still left four lines. Test in
tests/rituals.mock.test.tsx; the browser checks `home-rituals-1600-dark` and
the new `home-rituals-1600-light` measure each rhythm row and fail if its
label and detail take more than two lines or its value wraps (`railLines`).
Not touched: other rows (e.g. "of 1 clear weekend" with "Protect 1/2") still
wrap to several lines; they are budget rows, not rhythm rows. Nothing remains.

## B-75: "Both of us" trip blockers say whose event; full days read "all day"

- In "Both of us" mode, each Getaway blocker names its owner: "You: Work shift,
  Sat 9–12" and "Robin: Work shift, Sun 7–7". Two people's events with the same
  name are no longer merged.
- A timed event that covers the whole counted day (the 8:00–22:00 window the
  trip finder uses) reads "Conference, all day" instead of "8:00–22:00".

**Shipped 2026-12-28.** `tripAllDayEvents` takes `owners` and tags each event
with its stream's owner ("You", the partner's name, or "Both" for joint);
timed labels get theirs through the new `ownedBy`. `blockReason` groups by
owner + title, and flags a group that covers the whole waking window as
`allDay`. `reasonText` (TripResults) puts the owner first. The allDay
`BlockReason` now carries `events: { title, owner? }[]` instead of `titles`.
Deviations: the text keeps the existing quoted style, so it reads
`Robin: "Work shift" 9:00–12:00` and `"Conference" all day` (no comma), and
joint events are labelled "Both", which the plan didn't cover. Joint
calendars are always also partner-blocking, so joint wins when one event comes
through several streams, and each event is named only once. Repeating
events that were skipped are still listed without an owner. Tests in
tests/trips.test.ts, tests/tripResults.test.tsx and
tests/tripFinder.mock.test.tsx. The no-trips screenshot checks for the owner
prefix. Nothing remains.

## B-76: Neutral grey for pending budget bars and the what-if hatch

The pending part of budget bars and the what-if hatch still use blue-tinted
slate colours. Switch them to the neutral greys B-34 uses for the dark theme,
and the light theme's equivalents.

**Shipped 2026-12-28.** Both were inline hex (`#94a3b8` pending budget accent
and meter fill, `#64748b` what-if hatch), which the B-34 CSS remap of the
`slate-*` utilities never reaches. They now come from the new
src/lib/statusColors.ts: `BUDGET_COLORS` (moved out of FreePage) with
`pending: '#a3a3a3'` (Tailwind neutral-400) and `WHATIF_HATCH = '#737373'`
(neutral-500). Deviation: one zero-chroma grey serves both themes rather
than a per-theme pair, since inline hex can't follow the theme and a neutral
grey already reads on both backgrounds. Out of scope: calendar fallback
colours (`#94a3b8` bank holidays, `#64748b` calendar fallback) are calendar
colours, not status greys. Tests in tests/statusColors.test.ts and
tests/whatIf.mock.test.tsx (the hatch's inline style); new browser checks
`home-whatif-1600-dark` / `-light`. Nothing remains.

## B-77: Demo mode always says "Robin"; Robin is off during the family visit

- A browser that was in demo mode before B-36 still shows "Ana" in places,
  because saved mock settings keep the old partner name. With `?mock=1`, always
  use the mock partner name, whatever is saved.
- Demo shifts never land on the days of the demo's family visit (the days
  Robin is away). Generate Robin's shifts around those days.

**Shipped 2026-12-28.** `initMockMode` (src/api/mock.ts) now also runs when
demo mode is already on, with or without `?mock=1`, and resets a saved partner
name that isn't the demo's "Robin". Only the name is forced; other saved mock
settings are left as they are. New `shiftsThisWeek(day, away)` moves a shift
that lands on a family-visit day to the nearest free day that week, so the
week keeps three shifts. Tests in tests/mock.test.ts and
tests/settingsLoad.test.ts. Nothing remains.

## B-78: Tests for bank holiday PTO, named blockers, demo schedule

Add automatic checks:
- Bank holidays cost no PTO on a trip, and the holiday calendar is counted back
  to the balance date.
- Getaway blockers name the event and each time span (B-38) and, after B-75,
  the owner.
- The demo work schedule: you work 9–5 weekdays, Robin works three 12-hour
  shifts a week, never on family-visit days.

**Shipped 2026-12-28.** Tests only; no app code changed. Much of this was
already covered by earlier items (B-38/B-75 blocker text in tests/trips.test.ts
and tests/tripResults.test.tsx, the demo shifts and family visit in
tests/mock.test.ts), so this filled the gaps:
- tests/leaveBalance.test.ts: with the built-in bank holidays fetched over
  `leaveScanRange`, a Thu Dec 24 – Mon Dec 28 trip costs 2 days, not 3;
  Thanksgiving inside a week off taken after the balance date (before the
  search window) costs nothing, which holidays from the search window alone
  would miss; a holiday on the balance date itself counts.
- New tests/holidayPto.mock.test.tsx: end to end in the demo, moving the
  balance date back over a Thanksgiving week off lowers the first card's
  "before" by 32 h (4 days), and by 40 h once the bank holidays are no
  longer a Day off calendar. Its own file because it adds a demo event.
- tests/tripFinder.mock.test.tsx: the 14-day "Both of us" no-trips view
  names a blocker with owner, event and span: `Robin: "Robin — work"
  8:00–19:00` (the 7am–7pm shift clipped to the 8:00–22:00 window).
- tests/mock.test.ts: your 9–5 work falls on every weekday except the demo
  holiday and US bank holidays (Dec 25, Jan 1, MLK Day); Robin's shifts run
  7am–7pm.
Nothing remains.

## Out of scope

- Mobile layouts (frozen).
- Rewriting git history to remove the partner's real name. **Answered (issue
  #44, question 3):** leave it, the project is private.
