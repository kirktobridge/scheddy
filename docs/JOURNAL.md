# Project Journal

Reverse-chronological record of major changes, for lookback — the story of
the project, not the commit log. One entry per shipped chunk of work (a
backlog item, a redesign, a process change), written at product altitude:
*what changed and why*, in 1–3 sentences. Git history holds the details.

Maintained by the **ship** skill's close-out step; work that lands outside
`ship` gets an entry too (see CLAUDE.md → Workflow). The entry format is
enforced by [tests/docsSchema.test.ts](../tests/docsSchema.test.ts).

Entry format:

```markdown
## YYYY-MM-DD — Short title
Refs: B-nn, plan-N (omit line if none)

What changed and why, 1–3 sentences.
```

---

## 2027-01-01 — Plan Vacation lists every option, by month
Refs: B-141

A long clear stretch now gives several trip options a week or more apart instead of one, and
nothing is cut at 8. Over more than one month the list becomes a row per month (plus top picks
past three months); opening a row turns the calendar to that month.

## 2026-12-31 — Both row splits into Working Hours and Social/Other
Refs: B-136

On Settings → Calendars, Both now has two person-sized boxes under the Working Hours and
Social/Other columns, like You and the partner, as the user asked for consistency. Saved
calendars land where their switches say, so opening the page changes nothing.

## 2026-12-31 — Plan Vacation button stands out
Refs: B-134

The Travel Planner is now called Plan Vacation, opened by a solid button in the Travel windows
colour with centered PLAN VACATION and the suitcase, so the feature draws the eye as the user
asked. Its text turns dark or white to stay readable on whatever colour Travel windows is set to.

## 2026-12-31 — Calendar headings line up with their tables
Refs: B-137

In Settings → Calendars, "Time-Blocking Calendars" and "Holiday Calendars" now start at the
left edge of the first box under them instead of over the row names, so each heading reads as
the title of its table.

## 2026-12-31 — Today's bars keep the morning readable
Refs: B-135

On today's day card, the hours already gone are muted under a light wash instead of being
covered with almost the card's own colour, so the You and partner lanes still read as a
comparison. A thin now line crosses both lanes, and the partner lane gets the hour marks too.

## 2026-12-31 — The year shows it goes somewhere
Refs: B-133, month-header

From the B-132 UAT: hovering or focusing the grey year in the month header now shows a small
arrow after it and a "Year In Review" tooltip under it, so it reads as a link to the year in
review. The browser's slow title popup is gone.

## 2026-12-31 — Month header: title left, controls right
Refs: B-132, month-header

The month title stands alone on the left; the Year and Today buttons are gone. The grey year
opens the year in review, and a small calendar icon with today's date sits beside ‹ › in the
right corner, so the arrows stay put. The arrows no longer show a star count.

## 2026-12-31 — Travel Planner picks a date range
Refs: B-131, travel-planner

The Travel Planner's When row now shows a range, such as "Jan 11 – Jan 30", and opens a small
calendar where two clicks pick it, so a trip can be searched before and after given days, not
only up to an end date. The first click turns the main calendar to that month, and the range is
in the link; old Search ahead links still open.

## 2026-12-31 — Travel Planner replaces the filter bar
Refs: B-130, travel-planner

The bar above the calendar and the free-time search behind it are gone, on the user's word that
only Getaway met a need. Getaway is now the Travel Planner: a button above the day card opens a
card of rows (Duration, Who, When, Ignore short events) with the trip count, a quiet sort and the
trip cards below; ✕ or Esc closes it. After review the Who switcher got the same outlined box as
the other controls, and tests now cover Plan/Protect closing the panel and Together's colour. The
picked Who option now has a solid fill and the other fades, so it's clear which one is on.

## 2026-12-31 — Narrower left column, filters on one line
Refs: B-129

The left day-card column went from 24rem to 20rem and the calendar's filter row got tighter
(smaller gaps and padding, Pick dates at the toggles' size, Clear as a word without its X
icon), so the filters, "Both of us" and Clear included, sit on one line from about 1430px
wide. At the 1280px minimum they still wrap to two lines: one line there would mean shorter
labels, which is the user's call, so B-129 stays open with that question under "Needs you".

## 2026-12-31 — Demo mode starts fresh
Refs: B-128

Opening `?mock=1` in a browser already in demo mode now rebuilds the demo settings, so weeks-old
saved demo settings (a grey Unbooked evenings colour, old rules) no longer make the demo look
older than the real app. The `mock` param then leaves the address bar, so a reload keeps what you
changed in the demo; the real settings backup is untouched.

## 2026-12-31 — A calendar drag you can see
Refs: B-125

On the Calendars page, a calendar you drag (or click to pick up) now follows the cursor, held
where you grabbed it, with its old spot faded, and the box under it gets a strong ring if it can
take it; a clicked plus hides under the copy instead of peeking out. Before, nothing moved until
you let go. Without a mouse, the focused box gets the ring.

## 2026-12-31 — Calendar grid as matching tiles
Refs: B-127

Each box on the Calendars page is now a rounded tray of its own, filled by calendars that are all
one size, with faint outlines for empty spots, replacing a table whose cells clashed with the
cards. "Not used" got the same shape and now lights up while a card is in your hand. A 14-calendar
demo list now backs the 1280×800 no-scroll check with five calendars in one box.

## 2026-12-31 — Calendar grid names say what each part is
Refs: B-126

The Calendars page's sections are now "Time-Blocking Calendars" and "Holiday Calendars", and its
columns "Working Hours" and "Social/Other", replacing question-style titles the user found
bizarre. Toasts and screen reader names use the same words.

## 2026-12-30 — Calendars as a "Who's busy?" grid
Refs: B-122

Settings → Calendars is now a grid: drag or click each calendar into You, your partner or Both,
at work or other plans, and into Days off, instead of flipping switches calendar by calendar.
The boxes read and write the same switches as before, so free time is worked out as it was.

## 2026-12-30 — Settings menu at the left, up to three columns
Refs: B-123

Settings no longer sits centered in the window: the menu starts at the page's left edge and
the panels beside it fill up to three columns when the window has room, so a wide screen shows
all of Availability side by side. Panels stay their usual width, and at 1280 it's two columns.

## 2026-12-30 — Free-hours number without a chip
Refs: B-124

The chip from B-120 crowded the day, so it's gone: the free-hours number is plain text again,
and on a Daylight sky each day picks black or white for whatever is under the number, the
evening sky or its frosted busy time. The built-in skies look as before.

## 2026-12-30 — Calendar switches stay in view
Refs: B-121

On Settings → Calendars, the switches panel now follows you down a long list, just below the
top bar, so clicking your 12th calendar no longer puts its switches off screen. The picked row
also stands out in the dark theme now. The home page fits the window again (it was 36px too
tall, so it slid under the top bar), and its side rails stick below the bar.

## 2026-12-30 — Free-hours chip looks like a badge
Refs: B-120

On a Daylight sky no plain text reads on, the free-hours number's dark box hugged its text.
It's now a rounded, bordered chip like the app's badges, the same size on every day and lifted
off the day's edges.

## 2026-12-30 — Overhaul cleanup closed
Refs: B-110, plan-31

The docs now describe the shadcn look and the app's colour names, and a sweep found nothing else
left over from before the overhaul except three unused components, which wait for a hand
deletion. Last of three cleanup parts; the overhaul cleanup is done.

## 2026-12-30 — App's own grey and accent scales replace the colour remaps
Refs: B-110, plan-31

Components stop borrowing Tailwind's `slate-*` and `emerald-*` names, which index.css had quietly
remapped to neutral greys and a monochrome accent. They now use the app's own `ash-*` and
`brand-*` scales with the same values, so nothing looks different. Second of three cleanup parts.

## 2026-12-30 — Last emoji leave the interface
Refs: B-110, plan-31

The day card, next moves, stat cards, calendar nav badge, slot list and partner settings swap
their remaining emoji for lucide icons, and a test now scans every component for emoji. First
of three parts of the overhaul cleanup; the old colour remaps go next.

## 2026-12-30 — What if, share list, year view and the rest in the new look
Refs: B-109, plan-31

What if, the share list, date search results, the year view, the hover card, the welcome card,
banners, the crash screen, the spinner and the skeleton move onto theme colours, shadcn cards and
line icons (what-if lines lose ★, 🛡 and friends). The skeleton now has the new three-column shape.

## 2026-12-30 — Getaway in the new look
Refs: B-108, plan-31

Getaway's trip cards, math pop-up, near misses and search row move onto shadcn cards, theme
colours and line icons (an arrow replaces the ▼ before the PTO cost). What the cards say, their
order and their math are unchanged.

## 2026-12-30 — Appearance page in the new look
Refs: B-107, plan-31

Settings → Appearance follows the mockup: Free time on top, Theme, Text and spacing with three
choices each instead of sliders, and Marker colors with a reset per row and for all. Older saved
sizes move to the nearest choice and "Default highlight" becomes the Top picks colour.

## 2026-12-30 — Metrics and Account and backup in the new look
Refs: B-106, plan-31

Settings → Metrics gets a card per keyword metric (its rhythm in words under the name) and a Top
picks card with steppers; Account and backup splits into Google account, Restore and Back up cards.
Nothing you could set before went away. B-106 is done.

## 2026-12-30 — Availability, Work and PTO, Budgets in the new look
Refs: B-106, plan-31

Settings → Availability, Work and PTO and Budgets follow their mockups in plain-titled cards with
ruled rows: Parts of the day gets a strip and "Add part", work location, accrual and budget periods
become segmented choices, home days and budget floors steppers. Three of the five pages in B-106;
Metrics and Account follow.

## 2026-12-30 — Calendars as a list with details
Refs: B-105, plan-31

Settings → Calendars swaps the wide roles table for a searchable list grouped into Yours, You and
[partner], Holidays and days off, and a closed Not used group; each row names its roles, and
clicking one shows its switches beside the list.

## 2026-12-30 — Settings menu in three groups
Refs: B-104, plan-31

Settings has a grouped menu (Your time, What matters to you, App) with line icons, opens on
Calendars, and centers menu and ~380px panels as one group. Work and PTO is its own page, and
Overlap and Date picking moved from Metrics to "You and [partner]", which holds every
relationship setting.

## 2026-12-29 — Evenings and weekends shade their hours
Refs: B-114, plan-32

From issue #148: Unbooked evenings and Free weekend days no longer put a moon or sun on the day;
they shade the free hours inside the block, violet for the evening window and amber for the
whole weekend day, like Our overlap does. Pink wins over violet, violet over amber.

## 2026-12-29 — Colour wheel for gradient and tint
Refs: B-116, plan-33

From the B-100 UAT: the Daylight stops and the tint's Custom color open a shadcn-styled colour
wheel (hue/saturation disc, brightness slider, hex field) instead of the browser's own picker.
Changes are live, it saves the same lowercase hex, and opening a colour never changes it.

## 2026-12-29 — Tracked-metric icon colours
Refs: B-119, plan-35

From issue #148: the per-metric colour in Settings → Appearance now colours a tracked metric's
icon (Gym, Trips, …) on calendar days and in Layers. Unset stays gray, and its swatch shows that
gray; the date rule is left off the list because it takes the You & Partner colour.

## 2026-12-29 — You & Partner icons and Planned dates
Refs: B-118, plan-35

From issue #148: the relationship section is "You & [partner]", "Date nights" is "Planned dates"
(the untouched default is renamed on load), drawn as a filled heart, and partner off work is a
crossed-out briefcase. Every icon in the section takes the one date-marker colour.

## 2026-12-29 — Today button on the calendar
Refs: B-113, plan-32

From the B-101 UAT: a "Today" button beside "Year" brings the calendar back to this month,
selects today and puts keyboard focus on it. It leaves a date search, Getaway and What if as
they are.

## 2026-12-29 — Layers stay on across months
Refs: B-112, plan-32

From the B-101 UAT: Unbooked evenings, Free weekend days and tracked metrics like Gym no longer
switch off when you click ‹ ›. They stay on, showing the new month's days, until you click them;
a reload still starts with them off.

## 2026-12-29 — Lighter default grey
Refs: B-117, plan-34

From the B-98 UAT: the untinted Milky free blocks are about 50% lighter in both themes (light
stops halfway to white, dark white ×1.5), so a month reads calmer at a glance while the
free-hours number keeps its 4.5:1 contrast.

## 2026-12-29 — Top bar and Pick dates
Refs: B-103, plan-31

The corner icon cluster became a full-width top bar with the Scheddy name, DEMO, refresh,
light/dark, the Appearance paintbrush and a gear that opens Settings in one click; in Settings it
reads "‹ Calendar" and "Changes save as you make them". "Month…" and "Custom…" merged into one
"Pick dates" popover with month buttons and a range calendar, and clicking a filter that is on
now turns it off.

## 2026-12-29 — Day card and next moves together
Refs: B-102, plan-31

The left column now always shows a day card above "Your next moves" instead of swapping one for
the other. With no day clicked the card shows the next top pick (or today when there are no
picks), outlined on the calendar; Escape returns to it, and searches, Getaway and What if still
take over the column.

## 2026-12-29 — Defense and grouped Layers
Refs: B-101, plan-31

The right column is now two tabs, Defense and Layers, opening on Defense; layers are grouped
as Picks, a pink-tinted "You and [partner]", Free time and Tracked. A layer that is on puts its
icon on its days (three at most, then "+N") instead of washing or ringing them, while "Our
overlap" shades the shared hours with the hours number kept readable on it.

## 2026-12-29 — Daylight finish
Refs: B-100, plan-31

Free time can now show one sky running through each day, gold morning to violet evening,
with busy time frosted over, so an evening-only gap shows evening colours. Presets
Daylight, Sunset and Meadow plus a colour per part of the day, kept separately for the
dark and light themes; the tint hides while Daylight is on and returns on Milky or Glass.

## 2026-12-29 — Glass finish and a quick Appearance panel
Refs: B-99, plan-31

A paintbrush beside refresh opens an undimmed Appearance panel where free time can be
Milky or Glass and tinted Sky, Mint, Gold, Rose, Violet or any colour, previewed live on
the calendar. The tint colours only free time (blocks and "You" in the day card), never
the buttons, and the same choices sit in Settings → Appearance.

## 2026-12-29 — Milky calendar days with free hours
Refs: B-98, plan-31

Calendar days now put the date and its icons (top-pick star, date heart, what-if arrow)
in a row above a soft grey "Milky" free-time block, leave busy time empty, and show each
upcoming day's free hours at the bottom. A custom accent saved before this becomes the
free-time tint, so the blocks keep their colour while buttons and the tint can now differ.

## 2026-12-29 — Metric line icons; date events titled "Date"
Refs: B-97, plan-31

Each metric now carries a line icon from a set of 24, picked in Settings → Metrics,
instead of a typed emoji; saved and imported emoji become the closest icon (or a plain
tag), and the icon shows in Layers, Defense, the stat cards and the year view. New date
events are titled "Date", and a saved title that was exactly the old "Date ❤️" follows.

## 2026-12-29 — Switches, dropdowns, inputs, toasts and dialogs on shadcn/ui
Refs: B-96, plan-31

Every setting checkbox is a Switch, every dropdown a Select and every text box an
Input; booked, held and protected messages are Sonner toasts (errors stay until
closed), and importing settings asks first in an Alert Dialog. Explainers now open
on click and by keyboard, not only on hover; Escape that closes a dropdown no
longer also clears the page's query or selection.

## 2026-12-29 — Buttons, filters and cards on shadcn/ui, Geist font
Refs: B-95, plan-31

Every button, filter pill and panel is now a real shadcn/ui Button, Toggle or
Card, with lucide icons in place of the old glyphs, and Geist ships with the app
as the default font so it works offline. Off filters still show against the dark
card and on is clearly stronger.

## 2026-12-29 — Sort Getaway cards
Refs: B-92, plan-30

Getaway cards can be sorted by Best, Least PTO or Soonest, and the calendar's
windows follow. Best, the new default, weighs one PTO day the same as a month
of waiting, so a free trip soon no longer sinks below a free trip months away.

## 2026-12-29 — Getaway cards say "PTO" for the cost
Refs: B-91, plan-30

A Getaway card's cost now reads "▼ 2 PTO" instead of "▼ 2 days", so it's clear
the number is leave spent. Screen readers still hear "2 days of PTO".

## 2026-12-29 — Picking a Getaway card doesn't box a day
Refs: B-111, plan-30

Picking a card selects the first day of its window, and that day got an outline
inside the block that looked like a stray highlight. Days inside a Getaway
window now never get a box; the window's own outline shows what's picked.

## 2026-12-29 — Groundwork for shadcn/ui
Refs: B-94, plan-31

The app now has shadcn/ui's packages, its `cn()` helper, an `@/` import alias and
shadcn's color variables, each pointing at a color the app already uses and
following a custom accent. Nothing looks different yet; later items move the
interface onto real shadcn/ui components.

## 2026-12-29 — Time-of-day filters that are off still look like buttons
Refs: B-80, plan-29

In the dark theme, a time-of-day filter that is turned off was the same grey as
the card behind it, so only its faint label showed. It is now a dim pill with a
visible shape, and filters that are on are a clearly brighter grey.

## 2026-12-29 — Calendar table rows are easy to follow
Refs: B-79, plan-29

Settings → Calendars now shades every other row (starting over in each group and
following the search) and highlights the row under the mouse all the way across,
name included. Row lines, the partner divider and group headings, which had
vanished into the dark theme's card, show again.

## 2026-12-29 — Good news is green again
Refs: B-87, plan-30

Text that means "fine" is green again in both themes: "No PTO" and a balance
that holds on Getaway cards, what-if's "fits" line, and the Booked/Held banner.
It had turned grey when the accent went monochrome; a failed hold's message is
now red instead of green.

## 2026-12-29 — Getaway windows are green
Refs: B-93, plan-30

Getaway's trip windows on the calendar are now shaded mint green, from a new
"Getaway" colour setting, instead of sharing the amber of the top-pick rings,
which stay amber. The green is light enough that the HOL day tag still stands out.

## 2026-12-29 — Picked Getaway window tags every day
Refs: B-90, plan-30

The "Show days" list and its calendar shading are gone. Picking a Getaway card
now tags each day of its window PTO, HOME, HOL or WKD right on the calendar,
in the PTO tag's style; the other windows still tag only their PTO days.

## 2026-12-29 — DEMO badge stays on screen
Refs: B-89, plan-30

The demo-mode chip now reads "DEMO" and the top-right corner controls are
pinned to the screen, so it can't scroll away on long pages or in Settings.
Tests and the browser check confirm it is absent outside demo mode.

## 2026-12-29 — What-if drops knock-on top picks
Refs: B-88, plan-30

Testing an event no longer says it "drops" top picks on other days because
they have less room around them, or strikes those days in red. Only picks on
the event's own day count, so an event that costs nothing else now says it fits.

## 2026-12-29 — Dark theme buttons react to the mouse
Refs: B-85, plan-30

In the dark theme the main buttons went from 95% to 97% white on hover, which
nobody could see. They now dim to 85% white; the light theme is unchanged.

## 2026-12-29 — Button text readable on a light custom accent
Refs: B-86, plan-30

A light custom Primary accent left buttons with white text on a light fill. The
text on accent fills is now black or white, whichever reads better against the
chosen colour; the built-in accents keep their look.

## 2026-12-29 — What-if day keeps its grey stripes
Refs: B-82, plan-30

The red "loses free time" wash was drawn over the grey stripes on the day being
tested, so that day read pink. A striped day now skips the red strike; other
days that lose time keep it.

## 2026-12-29 — Selected day's outline stays inside a Getaway window
Refs: B-83, plan-30

The selected day's outline (Dec 31 in the demo) was taller than the Getaway
window block it sat in and poked out above and below. Inside a window the day is
now outlined within the block; outside one it keeps its usual ring.

## 2026-12-29 — Clicking a Getaway card closes its PTO math
Refs: B-84, plan-30

A card reached with Tab shows its PTO math pop-up; clicking that card left the
pop-up open over the card below until you clicked elsewhere. A click on the
card now closes it, while hover and Tab still open it.

## 2026-12-29 — Faded day numbers you can read
Refs: B-81, plan-30

Jan 1–2 on the December calendar were nearly invisible in the dark theme:
grey text on a see-through grey pill over the white free-time fill. Every day
number now sits on an opaque pill with at least 4.5:1 contrast, and past and
other-month days share one quieter look (normal weight) instead of fading out.

## 2026-12-29 — Browser check several views at a time

Biryani's script now opens the views in the browser check, six at a time instead of one by one,
and the app sees a fixed date. Two views would have started failing in January, because the
demo data follows the date.

## 2026-12-28 — One timer starts Scheddy, and Biryani sets its pace

The home server now runs Biryani's shared timer, so how often Scheddy starts is a
number in Biryani's policy.json. GitHub's own timer is gone: it missed about three in
four starts. If the home server is off, nothing restarts Scheddy after a pause.

## 2026-12-28 — Checks for holiday PTO and the demo schedule
Refs: B-78, plan-28

New automatic checks prove that bank holidays cost no PTO, even inside time
off taken before the search window but after the balance date, that "Both of
us" blockers read owner, event and time end to end, and that the demo's work
week skips bank holidays.

## 2026-12-28 — Neutral grey for "not decided yet"
Refs: B-76, plan-28

A budget that's too early to judge and the what-if card's hatched day were
the last blue-tinted slate greys, because they were inline colours the B-34
theme remap couldn't reach. Both are now neutral grey in either theme.

## 2026-12-28 — Rhythm rows fit on two lines
Refs: B-74, plan-28

The right-side panel's Gym row no longer squeezes into a five-line column: the
value reads "1/3" at a smaller size and never wraps, and the detail is shorter
("1 booked · next Sat 1/2"), so the row's text fits on two lines.

## 2026-12-28 — "Ignore…" counts only what's on screen
Refs: B-67, plan-28

The Getaway "Ignore…" link now reads "Ignore… (2)" and names and counts only
the repeating all-day events inside the trips that get a card, so a hidden
ninth trip or a date outside every listed trip no longer adds to it.

## 2026-12-28 — PTO settings read like a pay stub
Refs: B-68, plan-28

Settings → Availability now labels the balance "PTO balance (hours)" with a
short "As of Dec 27" under it (plus the year when it isn't this year), shows
the carry-over expiry as "Mar 31, every year" while still opening a calendar,
and hides "Home days can be back to back" when there are no home days.

## 2026-12-28 — Trip math says where carry-over hours went
Refs: B-70, plan-28

A Getaway card's math pop-up and its calendar hover now name hours lost to the
Jan 1 carry-over limit or the carry-over expiry, e.g. "−24 h lost at New Year
(carry-over limit 40 h)", so a balance that drops more than the trip costs is
explained. The numbers themselves are unchanged.

## 2026-12-28 — New-year balance clears carried-over hours
Refs: B-69, plan-28

Typing a PTO balance when the old one was dated last year now resets "Hours
carried over from last year" to 0, since the new number already includes them,
and says so with a one-line note. Edits within the same year leave it alone.

## 2026-12-28 — Getaway blockers say whose event
Refs: B-75, plan-28

In "Both of us", each Getaway blocker now names whose event it is ("You:",
the partner's name, or "Both:" for joint calendars), so two people's events
with the same name no longer merge. A timed event that fills the whole counted
day reads "all day" instead of "8:00–22:00".

## 2026-12-28 — Monochrome accent
Refs: B-57

The green accent is gone. Free-time bars, primary buttons, checkboxes, rings and
accent text are now white in the dark theme and dark grey in the light one. Status
colours (budget green, amber, red) and the Getaway holiday days keep their hues.

## 2026-12-28 — Next-month days: readable, trip highlights only
Refs: B-64, plan-28

The greyed next-month days on the calendar (like Jan 1–2 in December) had day
numbers you could barely read on the green fill. They are now faded but clear.
Those days also stop showing the month's metric rings and markers, since the
side panel only counts the month on screen. Trip highlights still show there.

## 2026-12-28 — Getaway windows read as solid blocks
Refs: B-63, plan-28

Getaway windows on the calendar used to dim the day numbers and show thin
lines between cells, and the picked window barely stood out. Now each window
row is one solid block with its day numbers on top, and the picked one is a
much deeper shade with a strong outline.

## 2026-12-28 — Rhythm number box can be cleared
Refs: B-73, plan-28

Deleting the "3" in a rule's Rhythm box to type "5" used to give "35", because
an empty box snapped back. Now the box can be empty while you type, too-big
numbers cap at the max (10 a week, 52 weeks, 365 days) when you leave it, and
an empty box goes back to the saved value.

## 2026-12-28 — Trip card math no longer sticks open
Refs: B-65, plan-28

Clicking a Getaway card used to leave its PTO math pop-up open over the next
card. Now the pop-up shows only while the pointer is on the stat block or the
card has keyboard focus.

## 2026-12-28 — Calendar hover card stays on screen
Refs: B-66, plan-28

The calendar's hover card is now measured after it draws, so a tall one (a
long free stretch, or a Getaway window's stats) opens above a low cell, or
shifts up to fit, and slides left at the right edge instead of running off.

## 2026-12-28 — Demo partner is always Robin, off on the family visit
Refs: B-77, plan-28

A browser that was already in demo mode no longer shows the old partner name:
loading demo mode resets it to "Robin". Robin's demo shifts move off the
family-visit days, so the week of the visit still has three shifts.

## 2026-12-28 — Date nights only from the rule you pick
Refs: B-72, plan-28

A rule like "Call mom, every 3 weeks" no longer nags as an overdue date: only
the rule picked under "'Date' events come from" counts, and a new "None" turns
date nights off. The picker sits at the top of Date picking with an explainer,
and the chosen rule wears a "Date nights" tag under Metric keywords.

## 2026-12-28 — PTO balance counts from the start of its day
Refs: B-71, plan-28

The typed PTO balance is now the balance at the start of the day it was entered,
like Workday's "as of" balance, so a Getaway trip or planned PTO that starts
that day costs PTO. The balance explainer says so.

## 2026-12-28 — Normal-size "Mobile layout" button
Refs: B-62, plan-27

On a phone showing the desktop layout, the "Mobile layout" button is now the
size of the "demo data" chip beside it instead of a huge box, as the B-61 UAT
asked. The "Desktop layout" button in the mobile layout is unchanged.

## 2026-12-28 — Desktop layout on a phone
Refs: B-61, plan-27

Phones get a "Desktop layout" button by the refresh and settings icons. It lays
the page out 1280 px wide (pinch zoom still works) and remembers the choice in
that browser, so UATs can be done from a phone. Computers never see it.

## 2026-12-28 — Onsite, hybrid or remote
Refs: B-60, plan-26

Settings → Availability → Work location now starts with a three-icon toggle:
onsite, hybrid, remote. The home-day settings show only on Hybrid; Onsite and
Remote count every weekday away as PTO. Old settings with home days load as
Hybrid.

## 2026-12-28 — One word for time off: PTO
Refs: B-59, plan-25

Everything the app shows now says "PTO" where it said "leave" or "time off":
the trip card's cost and math, the day-list chip, and the Settings PTO
section and its explainers. Internal `leave*` names stay so saved settings
and exports keep working.

## 2026-12-28 — Scheddy keeps itself up to date with Biryani

Scheddy now follows Biryani's `v1` instead of one exact commit, and each run first
updates the files Biryani owns here (the issue types and a marked part of CLAUDE.md).
Improvements to the loop arrive with one press of Release, without a change here.

## 2026-12-28 — PTO tag in the PTO colour
Refs: B-58, plan-25

The calendar's "PTO" tag is now white on the PTO kind's amber instead of
dark slate, and its colour lives in `KIND_TAG` beside the chip and shade
colours, with a test that keeps all three on one hue per kind.

## 2026-12-28 — US bank holidays as a built-in calendar
Refs: B-50, plan-20

The "US bank holidays are days off" checkbox became a built-in, local
"US bank holidays" calendar in the Calendars matrix, with a new "Day off"
column deciding which calendars' days cost no leave; "Holiday" now only
gives notes, and a settings migration keeps everyone's leave count unchanged.

## 2026-12-28 — Show days stops greying the app
Refs: B-56, plan-21

Opening a Getaway card's "Show days" no longer turns the rest of the app
black and white; only the window changes, its days shaded by kind (holiday,
leave, home day, weekend) under one outline, so the focus reads without
draining every other screen element of colour.

## 2026-12-28 — PTO tags on Getaway windows
Refs: B-55

Each day a listed Getaway window would cost leave now carries a small "PTO"
tag on the calendar, so which days need time off reads at a glance without
opening Show days; the tag stays on the kind-shaded days when Show days is open.

## 2026-12-28 — PTO follows the office rules
Refs: B-54, plan-24

Holidays now count as office days, so one between two home days breaks a
back-to-back run (Fri home, Mon holiday, Tue home is allowed), as the user's
office rules say. The demo now uses 2 home days a week, never back to back, so
a 5-day getaway reads home, PTO, home instead of all PTO.

## 2026-12-28 — Time off is kept in hours
Refs: B-49, plan-19

The time off balance, carry-over, accrual and carry limit are now entered in
hours, with a new "Hours in a workday" setting (default 8) for what one leave
day costs, as the playtest asked; Getaway cards read `68 h → 44 h` and the math
shows "3 days × 8 h". The carryover expiration is picked on a calendar, and
saved day-based settings and exports convert ×8 once so nobody's numbers shrink.

## 2026-12-28 — Availability panels line up; dropdowns replace sliders
Refs: B-48, plan-18

Settings → Availability panels now share one fixed width and fill as many
columns as fit (two at 1280px, three at ~1680px), each row one height, after
the playtest called them uneven and too wide. The five sliders became dropdowns
with the same values, so settings take less space and nothing stored changes.

## 2026-12-28 — Metrics rule labels in plain words
Refs: B-53, plan-23

Each keyword rule in Settings → Metrics now says Always busy, All-day events
(Use my all-day setting / Busy / Free) and Rhythm, each with a hover or focus
explainer, replacing labels the playtest found unclear. What the settings store
and do is unchanged.

## 2026-12-28 — Availability settings get plain names and explainers
Refs: B-47, plan-18

Settings → Availability renames its terms (Day segmentation, Day starts at, Work
location, Time off, Pay date, Carryover expiration date) and every setting label
gets a dotted underline, the help cursor and an explainer on hover or keyboard
focus. The long grey paragraphs under each section moved into those explainers,
so the panels are shorter; saved settings keys are unchanged.

## 2026-12-28 — Getaway shows and sets how far ahead it searches
Refs: B-52, plan-22

The Getaway controls gain a Search ahead dropdown (the calendar's own horizon by
default, or 30 to 365 days), each option naming its end date, and the choice
lives in the URL. A longer search stretches the calendar and its fetch while
Getaway is open, and cards past the last event on the Horizon calendars say
"Past your known schedule", since an unpublished rota looks clear.

## 2026-12-28 — Getaway "Show days" focuses the calendar on that window
Refs: B-51, plan-21

Opening a card's day list now jumps to its window and turns the rest of the
calendar, the other cards and the right rail grey, while the window's days stay
in colour as one outlined block, each shaded like its chip in the list (holiday
green, leave amber, home day blue, weekend violet). Weekend chips are violet now
so they still stand out. The shades are opaque and carry the day numbers, so the
free-day fill underneath can't tint a day toward another kind's colour.

## 2026-12-28 — Hovering a Getaway window shows its card stats
Refs: B-46, plan-21

In Getaway mode, hovering a calendar day inside a listed window now shows that
window's dates, holiday note and the cost/balance stat block from its card,
instead of the day's free slots. Days outside the windows keep the usual
free-time preview.

## 2026-12-28 — Getaway windows show as shaded blocks on the calendar
Refs: B-45, plan-21

Each listed Getaway window is now a translucent block with one rounded outline
per week row, bridging the gaps between days, instead of a thin ring on each
cell. The window you picked from the cards is drawn with a deeper shade and a
thicker outline, so it's clear which one you clicked.

## 2026-12-28 — Getaway cards show cost and balance as one stat block
Refs: B-44, plan-21

Each trip card now has one stat block on the right: "▼ 3 days" of leave over
"8.5 → 5.5", "No leave" in green, and "Short by 1.5" in rose when the balance
runs out. Hovering the block (or focusing the card) shows the math line by line:
the balance before, the trip's cost, any accrual or planned time off during the
trip, the balance after, and the lowest later balance when planned leave takes
it lower.

## 2026-12-27 — Getaway's "Ignored" note becomes a short link
Refs: B-43, plan-21

Under the trip cards, the long "Ignored: … To count one, add a keyword rule …"
note is now one small "Ignore…" link that opens Settings on the Metrics tab,
and the event names sit in its hover title. The no-trips view still lists the
repeating events but uses the same link instead of the sentence. Settings tabs
are now linkable as `#/settings/<tab>`.

## 2026-12-27 — Date rhythm joins the rituals model
Refs: B-20, plan-10

How often you want a date is now the date rule's own Rhythm in Settings →
Metrics, the same control every other ritual uses, and the old separate
"nudge when overdue" number is gone. Saved settings move over on load (v3), so
an existing 21-day nudge becomes "every 21 days" on the date rule.
Review fixes: with relationship mode off the date rule is just an ordinary
ritual, so its rhythm still gets a row. The migration only adds a rhythm when
the old nudge was actually showing (relationship mode on, nudge not 0), and
only to a rule that is really about dates, never the first-rule fallback.

## 2026-12-27 — Rituals: "3 times a week" rules
Refs: B-20, plan-10

Each keyword rule can now have a rhythm in Settings → Metrics, such as 3 times
a week or every 3 weeks. Rules with a rhythm get a gentle row on the defense
rail ("1 of 3 · gym this week", "next free: Sat 12/19"), and its Plan button
selects the suggested day. There are no streaks and no red. Folding the date
cadence into this model is still to do.

## 2026-12-27 — Getaway shows the leave balance
Refs: B-42, plan-17

Settings → Availability has a new Leave balance section: today's balance,
accrual, how many days carry into a new year and when they expire, and the
words that mark planned time off. Each Getaway card now shows the balance
before and after the trip, counting planned time off on your own and joint
calendars from the balance date through a year past the search window, and trips that would run the balance below zero sort last with
"Short by N days".

## 2026-12-27 — Getaway counts leave with home days
Refs: B-41, plan-16

Settings → Availability → Leave now takes hybrid home days per week, whether
they can be back to back, and an option to use US bank holidays as days off.
Getaway picks the cheapest home-day pattern for each trip, so the leave count
drops, and each trip card opens to show every day as leave, home day, weekend
or holiday.

## 2026-12-27 — Getaway checks for partner conferences and empty results
Refs: B-40, plan-15

The demo partner now has a one-off all-day conference on their work calendar,
and a test fails if a "Both of us" getaway ever stops treating it as a blocker.
Pull request screenshots now also show Settings → Availability and the
no-trips view (a 14-day "Both of us" search the demo data can't fit).

## 2026-12-27 — Sign-in says it needs a client ID
Refs: B-39

The greyed-out "Sign in with Google" button in Settings now has a note under
it saying to paste an OAuth Client ID first, and where in Google Cloud to make
one, so a new setup isn't stuck guessing why it can't sign in.

## 2026-12-27 — Getaway names what blocked a trip
Refs: B-38, plan-15

When no trip fits, each blocked day in "What got in the way" now names the
events and their separate times ("Work shift" 9:00–12:00 and 14:00–17:00)
instead of one merged "busy 9:00–17:00", weekend and holiday shifts
included, so it's clear what to move or rule out.

## 2026-12-27 — Getaway names the repeats it ignored
Refs: B-37, plan-15

When Getaway finds trips, a line under the results now lists the repeating
all-day events it skipped inside them ("Ignored: Trash day"), with the
keyword-rule hint, so a repeating "Out of office" no longer stops blocking
without a trace.

## 2026-12-27 — Demo partner gets a made-up name
Refs: B-36

The demo partner is now "Robin" everywhere, in the mock calendars, the tests and the plan docs, so the repo no longer uses a real person's first name.

## 2026-12-27 — Demo data works like real jobs
Refs: B-35

The demo now has a 9–5 office job on weekdays (off on the public holiday, apart from a short on-call check-in) and a partner who works three 7am–7pm shifts a week on days that change week to week. The shifts are tied to the calendar week, so a given date looks the same on every load and the tests stay stable.

## 2026-12-27 — Dark theme goes neutral gray
Refs: B-34

The dark theme now uses a near-black background with plain gray panels and text instead of blue-tinted slate, as asked in the playtest. Colors that mean something, like green free time and calendar colors, are unchanged.

## 2026-12-27 — Trips that cross a month edge highlight whole
Refs: B-33

Picking a getaway that runs into the next month now rings its days in the greyed next-month cells too, so a Jan 30 – Feb 3 trip reads as five days rather than two. Other canvas highlights (query hits, partner days off) show on those cells as well; the monthly metric overlay stays on its own month.

## 2026-12-27 — All-day blocking counts Free events
Refs: B-32, plan-8

Turning on "All-day events block time" (globally or per calendar) now blocks all-day events even when they're marked Free, which Google does by default, so the setting finally does something. Free timed events still don't block, and a keyword rule set to all-day "free" still exempts an event.

## 2026-12-27 — A live copy to playtest
Every merge is now published to kirktobridge.github.io/scheddy, so playtesting no longer starts with running the app on your own computer. GitHub Pages won over the home server because Google sign-in needs a secure web address.

## 2026-12-27 — Builds run back to back
When a change merges or needs fixing, the next build starts right away instead of waiting up to two hours for the timer. The same limits still apply, including the 70% usage cutoff, and a failed or cancelled run waits for the timer.

## 2026-12-27 — Ideas get an OK, big changes get feedback
Whether an item is worth building, and whether it needs feedback, is now decided when it enters the backlog instead of at build time. Rituals, availability exchange and the concierge wait for an OK, and items marked `ask` prompt for a try-out as soon as they ship.

## 2026-12-27 — Playtests become a short Q&A
Claude now checks the reviewer's notes itself and only asks what needs a decision, as tick boxes with a recommendation. Questions about a plan arrive before it is built, and a form takes ideas at any time. An arrow key press on the calendar no longer gets lost when the page refreshes at the same moment.

## 2026-12-27 — Talk an idea through
Big or vague ideas can now start as a live chat: Claude asks a few short rounds of questions, plays back what it understood, and adds the result to the backlog. The link is on the New issue page.

## 2026-12-27 — UAT for what only a person can judge
Big changes now come with a few short cases to judge, instead of an open "try it". Whatever a machine can check has to be an automatic check, so Claude can now drive the app in a headless browser while it builds.

## 2026-12-27 — Playtests start when you say so
The playtest list went out of date while it waited, because building went on. Now an issue with a Start box waits instead, and Claude writes the Q&A when it's ticked. The app holds still until the playtest is closed.

## 2026-12-27 — The loop moves out to Biryani
The build loop that grew up here is now its own project, [Biryani](https://github.com/kirktobridge/biryani), so other projects can use it too. Scheddy keeps its backlog, its checks and one settings file, and follows a numbered version of the loop.

## 2026-12-27 — Getaway: weekend shifts block trips
Refs: B-31, plan-8

Timed work on a weekend or a configured holiday now blocks a trip day, for both people in "Both of us"; weekday work still doesn't, since taking leave clears it and the card already counts those leave days.

## 2026-12-27 — Another machine can keep the timer
GitHub's own timer starts runs hours late or skips them, so a home server can now start builds instead. Those runs keep the 70% usage cutoff and the stop after repeated failures, which runs started by hand skip.

## 2026-12-27 — Getaway: partner's conferences block mutual trips
Refs: B-30, plan-8

In "Both of us", all-day events on the partner's work calendars (a conference, an offsite) now block a mutual trip; before, they were silently dropped because those calendars never reached the all-day check. Their timed work still doesn't block, since leave clears it.

## 2026-12-27 — The timer is on
Claude now works the backlog by itself every two hours, after the whole loop ran
for real: build, review, fix, merge, and picking up work that was cut off.

## 2026-12-27 — Getaway: reminders stop blocking trips
Refs: B-29, plan-15

Repeating all-day events like a weekly "Trash day" no longer cut every trip down to six days; only one-off all-day events (trips, conferences) block, and a keyword rule set to "Always block time" makes a repeating one count again. When no trip fits, Getaway now shows the three longest shorter runs, the days that ended them, and the repeating events it skipped.

## 2026-12-27 — Getaway: find days to go away
Refs: B-17, plan-8

A 🧳 Getaway query on the calendar answers "when can we get away for N days?" in one step: it lists runs of clear days across the whole horizon, fewest leave days first, and rings them on the canvas. "Both of us" restricts it to days you're both clear, and a lenient switch ignores events under an hour. All-day events block even when marked Free (Google's default), and holidays count as days off; observances don't.

## 2026-12-27 — The backlog loop closes itself
Claude's own pull requests now merge when their checks and review pass. When the
backlog runs dry, a "Playtest time" issue asks for feedback, and closing it turns
the comments into new items. The backlog is now one ordered list, with plans only
where an item needs one. Timed runs check Claude usage first and skip their turn
once 70% of the plan is used. A run that's cut short saves its work, and the next
one carries on from it.

## 2026-12-27 — Backups carry your metric history
Refs: B-28, plan-4

Settings export now includes the closed-month metric records, and import merges them in without overwriting months you already have, so history survives a browser eviction or a move to a new device.

## 2026-12-26 — Claude can work the backlog on its own
Claude can now build the next backlog item on GitHub's machines and open a pull
request, which gets tested, screenshotted and reviewed by a second Claude session
before you decide whether to merge. Runs start by hand; the timer ships off.

## 2026-12-18 — What-if checks your budgets
Refs: B-15, B-22, plan-7, plan-12

Previewing a tentative event now also says when it would push a time budget to
its floor or below it ("Weekend off falls short this week: 1 → 0 of 1"). The
rail's budget rows also now lead with the soonest week you can still do
something about, not a week that's already lost.

## 2026-12-17 — Time budgets
Refs: B-15, plan-7

You can now set floors for your free time ("at least 3 free evenings a week",
"a clear weekend a month") in Settings → Budgets, and each one becomes a
green/amber/red row in the defense rail, with the days still worth defending
ringed on the calendar. On an amber or red row, Protect places a hold on the
best remaining day, but only after you confirm. This completes Plan 7.

## 2026-12-17 — Filling up fast
Refs: B-16, plan-7

The app now takes a small daily snapshot of how free each upcoming day is, and
warns in the defense rail when a month is being booked clearly faster than
usual ("January filling fast · ~3× the usual pace"), with a jump to that
month. It stays silent until it has two weeks of snapshots to know what usual is.

## 2026-12-17 — History, trends and scarcity countdowns
Refs: B-21, plan-11

Metrics now have a memory: each month's counts are recorded when it ends
(counts only, in IndexedDB), with a "Load past year" backfill, so the defense
rail shows a 12-month sparkline and plain trend ("down 20% vs. 3-mo avg"), and
a Year view behind the month header gives the year-in-review. A new countdown
row frames what's left: "2 free Saturdays left this year". This finishes Plan 11.

## 2026-12-17 — What if I say yes?
Refs: B-22, plan-12

A "What if…" action (idle rail or day card) lets you sketch one tentative
event and see its cost before accepting: free windows taken or trimmed, top
picks lost and promoted, the month's remaining evenings and free weekend days,
and in relationship mode lost time together and date options. The canvas goes
into ghost mode and nothing is written. This finishes Plan 12.

---

## 2026-12-11 — Settings back up & restore
Refs: B-04, plan-4

Settings → Account can now download or copy every preference as one JSON
file and import it on another device or browser, after a confirm. Settings
carry a version number with migrations, and imports are lenient about unknown
or missing keys. Sign-in never travels in the file. Drive sync was deferred
to keep the OAuth scope unchanged. This finishes Plan 4.

---

## 2026-12-11 — Keyboard navigation on the calendar
Refs: B-13, plan-3

The desktop calendar can now be driven from the keyboard. Arrow keys move by
day or week, Home/End jump to the edges of the week, PageUp/PageDown change
the month, and Enter selects the day. A visible focus ring appears only for
keyboard users. This finishes Plan 3.

---

## 2026-12-06 — Linkable views
Refs: B-03, plan-3

The app's view now lives in the URL hash: `#/settings` opens Settings, and the
canvas query rides along as params (`#/?preset=weekend`,
`#/?from=2026-12-20&to=2026-12-27&both=1`). Reloads keep the view, back/forward
step between canvas and Settings, and a range can be bookmarked or linked.

---

## 2026-12-06 — Cold loads paint a calendar skeleton
Refs: B-11, plan-6

On desktop, a cold load (nothing cached yet) now shows a pulsing outline of
the month instead of a "Loading…" line, so the canvas arrives in place without
jumping. The skeleton matches the month's week count. The rails stay empty
rather than faking picks. This finishes Plan 6.

---

## 2026-12-06 — Demo data is labelled
Refs: B-14, plan-6

In mock mode (`?mock=1`) the corner controls now carry an amber "demo data"
chip, on the canvas and in Settings, so the bundled fixtures can't be mistaken
for real calendars when demoing or developing.

---

## 2026-12-06 — First run gets a welcome card
Refs: B-12, plan-6

A new user's first screen used to be a red error banner on an empty page. It
is now a welcome card with the two setup steps and an Open Settings button,
reading "Almost there" once signed in. "No calendars picked" became a setup
state rather than an error, and the card replaces the calendar because an
empty one would show every day as free.

---

## 2026-12-06 — "Both of us" slots get both people's notes
Refs: B-06, plan-5

A re-scope found the mutual-slot engine already live: the query layer runs on
the canvas's loaded horizon, partner and joint streams included. What was
missing was context. "Both of us" results now carry the same notes solo slots
do, for both people: events around a partly-booked window, and next-day early
starts, with the partner's tagged by name. A mock test pins that mutual slots
never land in the partner's busy time.

---

## 2026-12-06 — Quick-block: hold a free slot
Refs: B-07, plan-5

The day card's free slots each get a **Hold** action, solo or in relationship
mode, reusing the date planner's drag window. It starts over the slot's free
stretch, and a title and calendar can be picked inline. It writes through the
same POST-only `createEvent`. The hold is opaque, so the time it protects shows
as busy straight away. Defaults live in a new Holds section under Settings →
Calendars.

---

## 2026-12-06 — "Times that work" composer
Refs: B-18, plan-9

The handoff moment now lives in the app: slots go into a share basket from the
day card, query results ("Share all") or the idle picks ("Share these"), and a
pure engine (`lib/shareText.ts`) phrases them as one pasteable line — merging
back-to-back windows, saying "all day" when it is, and saying "we" only when
every slot came from a "Both of us" query. Copy, the system share sheet and an
.ics of tentative, non-blocking holds are the ways out; nothing is written to
Google.

---

## 2026-07-21 — Retire the tab nav: quiet corner controls
Refs: B-27, plan-14

With Check dissolved into the canvas there was nothing left to navigate, so the
auto-hiding hover nav and the mobile tab bar are gone — replaced by a two-icon
corner cluster (refresh, settings gear) where the refresh glyph also carries the
staleness signal. A naming pass dropped the last "Scheduler" labels and tamed the
oversized ★ pick overlay, completing Plan 14's shell.

---

## 2026-07-20 — Canvas persistence: always render the map; idle rail offers next moves
Refs: B-26, plan-14

The desktop calendar now always renders — zero free days no longer blanks the
page but instead prepends a red-alert row to the defense rail (the moment the
map matters most). The idle left rail's passive "pick a day" placeholder became
a `NextActions` panel: the soonest top picks as one-tap rows plus the overdue-date
nudge as a "Plan →" ritual, giving the canvas its own next moves. (Budget deficits
join later once Plan 7's engine exists.)

---

## 2026-07-20 — Defense rail: split the stat cards into a legend + status column
Refs: B-25, plan-14

The desktop right rail's do-everything stat cards (count + toggle + color picker)
split in two: a quiet `LayersLegend` of overlay toggles, and above it a
`DefenseRail` of number-led stat cards — a big glanceable count, a defensive
label ("free weekend days · left in July"), a layer-color accent, an ambient
scarcity/cadence meter, and a contextual verb (Show/Hide a layer, Plan the next
date). The date cadence is a first-class card leading with urgency instead of a
tooltip; per-metric highlight colors moved to Settings → Appearance. The card
pattern is the surface the vision plans (budgets, rituals, countdowns) build on.

---

## 2026-07-20 — Dissolve Check into a query lens on the canvas
Refs: B-24, plan-14

The standalone "Am I free?" Check page is gone; its controls (preset/month/custom
range, window filter, and a new relationship-mode "Both of us" chip) now live in a
mode bar atop the Free calendar. An active query dims the canvas outside its range,
rings the matching days, and lists the free slots — with a defensive one-line
summary — in the left rail, so answering "when are we free?" never leaves the map.
First step of the Plan 14 shell that the vision track lands on.

---

## 2026-07-18 — Extract busy/overlay engines from FreePage
Refs: B-09, plan-5

FreePage's inlined busy-interval and relationship-overlay computation moved
verbatim into `useBusy` and `useRelationshipOverlays` (page shrank 663 → 520
lines), so the logic is now unit-testable and reusable by the Check view and the
upcoming canvas shell. Pure refactor — no behavior change; the mock regression
suite passes unchanged.

---

## 2026-07-18 — Auth expiry: "sign in again" banner
Refs: B-08, plan-2

An expired session used to fail silent-refresh from a non-gesture code path,
producing a surprise/blocked Google popup or a raw error string. Now a typed
`AuthRequiredError` flows up to a "Session expired — sign in again" banner whose
button re-auths inside the click (a gesture Google honors) and re-fetches, on
both the Scheduler and Check views.

---

## 2026-07-18 — App-level error boundary with recovery
Refs: B-05, plan-2

A render crash used to leave a white screen with no way out; now an
`ErrorBoundary` around the page content catches it and offers "Reload app" and
a "Reset settings" escape hatch (clears corrupted `scheddy.settings`), while the
nav stays mounted so other tabs remain reachable.

---

## 2026-07-18 — UI design review → shell restructure plan
Refs: B-24…B-27, plan-14

A first-principles review of the vision track against the current UI
(distilled into docs/VISION.md) concluded the app should converge on one
persistent canvas + query layer + defense rail, with modes as lenses rather
than tabs. Captured as Plan 14 (B-24 dissolve Check, B-25 defense rail, B-26
canvas persistence, B-27 retire tab nav), surface re-pointing notes in plans
3/5/6/7/8/9/10/11/13, and a re-derived suggested order.

## 2026-07-18 — Event cache + self-refreshing clock
Refs: B-01, B-02, plan-1

Fetched events now flow through a shared cache (`api/eventCache.ts`): per-
calendar keys let FreePage's many `useEvents` streams dedupe overlapping
fetches, warm data paints instantly on mount via IndexedDB then revalidates in
the background, and bookings evict the mutated calendar. `useNow` replaces
FreePage's frozen mount timestamp so a long-open PWA refreshes "now" on tab
focus and every 30 min. B-10 (batch endpoint) deferred — the dedupe already
removes most duplicate traffic and multipart parsing wasn't worth the risk.

## 2026-07-18 — Executable schema for structured docs

BACKLOG.md and JOURNAL.md formats are now enforced by a vitest suite
(tests/docsSchema.test.ts) that validates IDs, priority/effort values, plan
links against real files, status markers, and journal entry headings/order.
Since `npm test` runs on every change, doc drift now fails the same gate as
code regressions.

## 2026-07-17 — Lifecycle skill suite + this journal

Added the **backlog** skill (idea capture, triage, grooming, status
conventions) and the **ship** skill (plan → implement → verify → doc
close-out → commit), completing the development-lifecycle coverage so
sessions can be driven purely by ideas and "do B-nn". Started this journal
as part of ship's close-out step.

## 2026-07-06 — Process foundation
Refs: B-01…B-23, plans 1–13

Full codebase review produced the backlog (14 improvement items) and a
vision-track brainstorm added 9 more, each grouped into plan docs.
Restructured CLAUDE.md, wrote ARCHITECTURE.md, and added the **verify** and
**visual-check** project skills. The concierge plan (B-23) was repointed
from a cloud API to a local model.

## 2026-06-25 — Desktop-first layout overhaul

A week of layout work (June 24–25) made desktop the primary experience:
day-detail left rail + metrics right rail, auto-hiding top nav, wheel-paged
months with the whole month always visible, and depth styling (shadows on
availability fills and top-pick stars). Desktop became the default
media-query branch; mobile was left frozen.

## 2026-06-17 — Initial build burst

The recorded history starts here (June 16–17): rapid iteration on the Free
page (metrics placement, day cards, relationship controls scoped to the
displayed month), the Scheduler taking shape as the calendar-plus-metrics
main view, and Settings gaining graphical controls for every CSS design
token with curated font stacks.
