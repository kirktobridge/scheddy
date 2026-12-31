# Plan: Say whose time each calendar takes by dropping it in a grid

## Goal

For someone with many calendars, setting them up on Settings → Calendars. From the UAT of
B-105 (issue 167), in the user's words: "when I have 6+ calendars it becomes quite tedious and
unwieldy. For example, I have to scroll pretty far down the page to select my 12th calendar.
When I select it, the panel with the toggles is totally out of frame." And: "I don't think
we're making full use of the available space on Settings pages."

The user went through several rounds of the mockup in
[settings-calendar-grid-mockup/](settings-calendar-grid-mockup/index.html) and approved it. Open it in a browser, no build
needed; "Show it filled in" and "Start as a new user" switch between its two states. Take the
look, layout, wording and behaviour from it, not its code. Where it and this page differ, this
page wins.

Pictures: [new user](settings-calendar-grid-mockup/new-user-dark.png),
[carrying a copy](settings-calendar-grid-mockup/carrying-a-copy-dark.png),
[filled in, with the pop-up](settings-calendar-grid-mockup/filled-pop-up-dark.png),
[light theme](settings-calendar-grid-mockup/filled-light.png)

The user wants it "tight and elegant" and "regimented", without "commentary/overexplanation".
Don't add descriptions to the grid.

## Rules: switches stay in view (first item)

Today's page, before the grid replaces it.

- 14 calendars, "Not used" open, 1600×900, scroll down and click the last calendar → its
  whole switches panel is in view, or as much of it as fits, starting below the top bar.

**Shipped (B-121, 2026-12-30).** `main` in `src/App.tsx` went from `overflow-y-auto` to
`overflow-x-clip`, so it is no longer a scroll box and the window's scroll drives sticky. The
panel sticks at `top-[4.5rem]` (the 56px bar plus a gap) and scrolls inside itself when taller
than the window. Checked by `settings-calendars-sticky-*` in `scripts/screenshots.cjs` (a
1600×560 window, since the demo has six calendars, not 14); it fails without the fix.
Alongside: the picked row used `bg-muted`, the card's own grey in the dark theme, so it now uses
`bg-accent`.

## Rules: menu left, up to three columns (second item)

This replaces the earlier choice to center the menu and panels as one group, at most two
columns wide.

- The menu starts at the page's left padding. 1600 wide → 32px from the left edge, not 278px.
- Panels on every page keep their 24rem width, never stretched.
- A third column appears when three fit beside the menu. Availability at 1600 wide → "Parts of
  the day", "What counts as free" and "How far ahead to look" side by side. At 1280 → two columns.
- Nothing scrolls sideways at 1280.

**Shipped (B-123, 2026-12-30).** The settings frame lost `mx-auto`/`w-fit`, so the menu sits at
`main`'s 32px padding. The pane beside it is an `@container`, and `PANEL_GRID` in
`src/pages/settings/shared.ts` picks its columns from the pane's width, not the window's: two
24rem tracks from 49.25rem, three from 74.5rem. Availability's right-hand stack ("What counts as
free" over "How far ahead to look") uses the new `PANEL_STACK`, which turns into `contents` at
three columns, so each panel gets its own. Work and PTO and Account keep their left/right
stacks, so they stay two columns. Budgets: the heading row ("Add budget") and footnote keep a row of
their own but are capped at two columns' width while there are fewer than three budgets, so the button doesn't float over an empty
column. Checked by `settingsFrame` in `scripts/screenshots.cjs` (menu at x = 32, every panel 384px,
no sideways scroll) on `settings-availability-*` at 1280, 1600 and 1680, with `columns: 3` at 1600
and up. Appearance has its own grid and was left alone.

## Rules: the calendar grid (third item)

**Layout**

- On the left, a searchable list of the calendars that are in no box, titled "Not used". On the
  right, "Who's busy?": rows You, [partner] and Both; columns "At work" and "Other plans", with
  Both spanning the two. Below it, "Which days are you off?" with one box. Holds stays, in one
  strip at the bottom.
- Rows in "Who's busy?" are all the same height, and calendar cards are all the same size. A name that doesn't fit is cut
  off, and hovering shows it whole.
- 14 calendars at 1280×800 → everything fits without scrolling the page. With 30, the list
  scrolls inside its own box.
- Cards contrast strongly: the primary color with its readable text, so white in the dark theme
  and dark in the light theme. Accent `#fde047` → yellow cards with dark text.
- Relationship mode off → no [partner] or Both rows.

**What a box means.** The boxes show and set today's settings. No new setting is stored, and
free time is worked out as before.

| Box | Switches it turns on |
|-----|----------------------|
| You, at work | Blocks time, Work |
| You, other plans | Blocks time |
| [partner], at work | [partner] is busy, [partner]'s work |
| [partner], other plans | [partner] is busy |
| Both | Blocks time, Joint (which includes [partner] is busy) |
| Days off | Holiday, Day off |

- An unused calendar dropped in a "Who's busy?" box also gets "Show events", now called "List
  events in day card".
- Opening the page changes no setting. A calendar sits in every box whose switches it has: Blocks
  time, Work and Day off → You, at work, and Days off.
- **Both really means both.** Joint alone doesn't make *you* busy on the main calendar, so dropping
  a calendar in Both turns on Blocks time too. "Us" dropped in Both, dinner on Friday 7 to 9pm →
  Friday 7 to 9pm is busy on your own calendar and in "Both of us".
- Joint → in Both only, never also in the You or [partner] row, whichever other switches are on.
- **Saved Joint calendars without Blocks time stay as they are.** "Us" with only Joint on → in
  Both, with the sliders icon, and it doesn't block your own time until you say so. The pop-up of a
  calendar in Both has a "Blocks your time" switch for that.
- Taking a calendar out of Both turns off Blocks time, Joint and [partner] is busy. Moving it from
  Both to You, other plans → Blocks time stays on, the other two go off.
- Relationship mode off → a calendar with Blocks time and Joint sits in You, other plans. Its hidden
  switches aren't changed.
- Only Holiday or only Day off → in Days off.
- A calendar with only "Show events" or "Sets the horizon" on → in "Not used", with the sliders
  icon, and those switches stay on.

**Placing**

- Drag a calendar from the list to a box → it goes there and leaves the list.
- Click a calendar in the list → it's in your hand until you click a box. Escape or a click
  elsewhere → nothing changes.
- Drag a card to another box → it moves. Personal from You, other plans to You, at work → only
  in You, at work.
- Drag a card back to the list → it leaves that box only. School in You, at work and Days off,
  dragged from Days off → still in You, at work.
- While something is in your hand, the boxes that can take it light up and the others fade.
- One box per person: You, at work and You, other plans can't both hold the same calendar. Both
  can't go with You or [partner]; moving a calendar to Both takes it out of those.
- US bank holidays is built in → it can only be in Days off.
- After each change, a toast names the calendar and its boxes, with Undo. Undo → every switch is
  as it was before.

**A second box: the plus**

- Hover over or focus a card → a small round plus badge on its top right corner, like an iOS
  notification badge, made from shadcn parts.
- Click it → a copy is in your hand and the original stays. Pressing and dragging works too.
  School in You, at work → plus → click Days off → in both.
- The copy can only go where it pushes nothing out. From You, at work → the two [partner] boxes
  and Days off light up; You, other plans and Both don't.
- Nowhere left to go → no plus. US bank holidays → no plus.

**The pop-up**

- Click a card → its switches right beside it, always in view: "List events in day card", "Sets
  the horizon", "All-day events block time" (in a "Who's busy?" box), "Blocks your time" (in Both),
  "Holiday notes" and "Day off" (in Days off). Below them "Stop using", which takes it out of every box and turns
  everything off.
- A switch that differs from what its boxes normally set → a sliders icon on the card, and
  hovering names the difference. Gym with "List events in day card" off → icon.
- In "Not used", a sliders button on a row opens the same pop-up with "List events in day card"
  and "Sets the horizon", so those can still be used without a box. It shows on hover or
  focus, and always when one of them is on.

**A new user**

- No calendar blocks your time yet → the You row stands out with "Drag in the calendars that
  make you busy", the rest is faded, and the list is titled "Your calendars".
- First calendar in a You box or in Both → the line goes away, nothing is faded, the list is titled "Not
  used", and a "See your free time" button appears at the top right. It opens the calendar.
- A calendar only in a [partner] box or Days off → the line stays, because nothing blocks your own
  time yet.
- Someone who already had a calendar that blocks time when the page opened → no button.

**Without a mouse**

- Enter on a list row or a plus picks it up; Tab goes through the boxes that can take it; Enter
  drops it, Escape cancels.

**In progress (B-122).** Done so far: the box ↔ settings mapping, as pure functions in
`src/lib/calendarRoles.ts` (`calendarBoxes`, `addToBox`, `removeFromBox`, `moveBetweenBoxes`,
`stopUsingCalendar`, `dropTargets`, `canCopy`, `visibleBoxes`, and `boxDifferences` for the
sliders icon's hover text), tested in `tests/calendarBoxes.test.ts` against this section's
examples. The grid itself is `src/pages/settings/CalendarGrid.tsx`: the "Not used" list with
search, the boxes, click a row to pick it up and a box to drop it, pointer drag for rows and
cards (a card dragged to the list leaves that box), Escape to cancel, the pop-up on a card
click with "Stop using", the sliders icon (hover names the differences), and the sliders button
on "Not used" rows, the plus (copy, click or drag), and a toast after each change naming the
calendar's boxes, with Undo (`notifyUndo` in `src/lib/notify.ts`); tested in
`tests/calendarGrid.mock.test.tsx`. The new-user state too: with `blockingCalendarIds` empty the
list is "Your calendars", a "Drag in the calendars that make you busy" line sits under the You
row and every other box is faded (no extra outline on the You row: the fade is what makes it
stand out); "See your free time" (top right of "Who's busy?") shows only if the page opened that
way and something now blocks your time, and goes to `#/`. The keyboard path: Enter on a row or
plus picks it up; while something is in your hand every card, plus, other row and sliders button
drops out of the tab order, so Tab only stops at the lit boxes' "Drop here" buttons; Enter drops,
Escape cancels. Holds is `HoldsStrip` in the same file, one row under the grid ("Holds", "Add
to" calendar, "Title"); the old explainer paragraph is dropped, per "no commentary".
`CalendarsPanel.tsx` now just renders the grid (sign-in and loading text aside), and
`calendarSettings.mock.test.tsx` checks the page. `PARTNER_HEADING` moved to `shared.ts`.
After review: a click outside the boxes, rows and cards (or on a box that can't take it) puts
the calendar back like Escape; the click that follows a drag no longer eats the next real
click; the grid's columns and the days-off box are only as wide as their cards (one fixed
card width, wide enough for "US bank holidays"); a ringed card hides its plus.

**Shipped (B-122, 2026-12-30).** Deviations: no drag ghost, the card in your hand gets a ring
instead; Holds' explainer paragraph is gone ("no commentary"). B-121's sticky switches panel and
its `settings-calendars-sticky-*` check are gone with the list: the pop-up opens beside its card.
The search screenshots went too, since the demo has no unused calendar; the new-user shots show
the list instead. `calendarGrid` in `scripts/screenshots.cjs` checks no page scroll at 1280×800
and 1600×1000 and one card size; the demo has 6 calendars, not the plan's 14 or 30, so the
"list scrolls inside its own box" case is only covered by its `max-h` class.

## Not included

- Boxes the user makes or names.
- Any change to how free time is worked out, and any calendar write.
- A redesign for narrow screens. Below `xl` the page only has to keep working, by tapping.

## Decided without asking

- "Just show" was tried as a box and dropped: it only affects the day card.
- No ✕ on the cards, since the plus sits on that corner.
- Both turns on Blocks time for newly placed calendars, and leaves saved ones alone.
- The sliders button in "Not used", so no setting gets out of reach.
- The switches fix ships by itself first, though the grid later replaces that panel.

## Approach

- Sticky today fails because `main` in `src/App.tsx` has `overflow-y-auto` but the window is what
  scrolls.
- Put box ↔ settings in pure functions in `src/lib/calendarRoles.ts`, next to `calendarGroup`,
  which the grid replaces.
- No drag package: pointer events are enough, and native HTML drag can't do "click to pick up".
- The empty state depends on `blockingCalendarIds`, like the welcome card.
