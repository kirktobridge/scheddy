# Backlog

<!-- biryani:generated -->
**A script writes this page** from the files in [backlog/](backlog/), so don't edit it.
To change something, tell a chat with Claude.

What's next for Scheddy. Biryani's **backlog** skill adds to this file, its **ship**
skill builds from it, and [AUTOMATION.md](AUTOMATION.md) explains how Claude
works through it unattended.

## Open

Top to bottom is the build order. Size: **S** < half a day, **M** = a day-ish,
**L** = multi-day. A plan is optional. Under Feedback, **ask** means you get
a short UAT as soon as it ships; blank means it just ships. An item with a question
under "Needs you" is skipped until it's answered.

| ID | Title | Size | Plan | Feedback | Needs you |
|----|-------|------|------|----------|-----------|
| B-141 | Plan Vacation lists top picks and a row per month, with every option in a clear stretch | M | [Plan](plans/vacation-year-view.md) | | |
| B-138 | Plan Vacation "When" starts on the next 12 months, and Reset goes back to that | S | [Plan](plans/vacation-year-view.md) | | After B-141 |
| B-142 | Plan Vacation month rows: no second "January" without its year, and no row too short for the trip | S | | | After B-138 |
| B-139 | Plan Vacation "When": pick a season with one click, above the mini calendar | S | [Plan](plans/vacation-year-view.md) | | After B-138 |
| B-140 | Choose in Settings what makes a trip "Best", and see each trip's score | M | [Plan](plans/vacation-year-view.md) | ask | After B-141, B-138, B-139 |

## Done

| ID | Title | Plan | Done |
|----|-------|------|------|
| B-01 | Event data cache with stale-while-revalidate + IndexedDB persistence | [Plan 1](plans/plan-1-data-layer.md) | ✅ 2026-07-18 |
| B-02 | Refresh "now" + data on visibility regain (stale `nowMs` fix) | [Plan 1](plans/plan-1-data-layer.md) | ✅ 2026-07-18 |
| B-05 | App-level error boundary with recovery | [Plan 2](plans/plan-2-resilience-auth.md) | ✅ 2026-07-18 |
| B-08 | Auth expiry UX: "sign in again" banner instead of surprise Google popup | [Plan 2](plans/plan-2-resilience-auth.md) | ✅ 2026-07-18 |
| B-09 | Extract relationship/busy computation out of FreePage into hooks | [Plan 5](plans/plan-5-feature-extensions.md) | ✅ 2026-07-18 |
| B-10 | Batch Google Calendar fetches (one HTTP round trip) | [Plan 1](plans/plan-1-data-layer.md) | ✂️ deferred 2026-07-18 |
| B-24 | Unified canvas: dissolve Check into a query layer over the calendar | [Plan 14](plans/plan-14-shell.md) | ✅ 2026-07-20 |
| B-25 | Defense rail: status+action rows; layer toggles move to a canvas legend | [Plan 14](plans/plan-14-shell.md) | ✅ 2026-07-20 |
| B-26 | Canvas persistence: calendar always renders; idle rail shows next actions | [Plan 14](plans/plan-14-shell.md) | ✅ 2026-07-20 |
| B-27 | Retire tab nav: corner controls + naming/register pass | [Plan 14](plans/plan-14-shell.md) | ✅ 2026-07-21 |
| B-03 | URL state: hash routing for canvas query params + `#/settings` (deep-linkable ranges) | [Plan 3](plans/plan-3-navigation.md) | ✅ 2026-12-06 |
| B-06 | "Both of us" mutual availability: slot notes for both people (engine shipped in B-24) | [Plan 5](plans/plan-5-feature-extensions.md) | ✅ 2026-12-06 |
| B-07 | Quick-block: hold any free slot as an event from the Free view | [Plan 5](plans/plan-5-feature-extensions.md) | ✅ 2026-12-06 |
| B-11 | Loading skeleton for the calendar instead of full-page spinner | [Plan 6](plans/plan-6-ux-polish.md) | ✅ 2026-12-06 |
| B-12 | First-run onboarding state (welcome card, not an error banner) | [Plan 6](plans/plan-6-ux-polish.md) | ✅ 2026-12-06 |
| B-14 | Visible "demo data" badge in mock mode | [Plan 6](plans/plan-6-ux-polish.md) | ✅ 2026-12-06 |
| B-18 | "Times that work" composer: one-tap shareable availability message | [Plan 9](plans/plan-9-share-times.md) | ✅ 2026-12-06 |
| B-04 | Settings export/import (portability across devices) | [Plan 4](plans/plan-4-settings-portability.md) | ✅ 2026-12-11 |
| B-13 | Keyboard navigation on the calendar grid (arrow keys, Enter) | [Plan 3](plans/plan-3-navigation.md) | ✅ 2026-12-11 |
| B-15 | Time budgets: declare free-time floors, app defends them | [Plan 7](plans/plan-7-time-defense.md) | ✅ 2026-12-17 |
| B-16 | Booking velocity: daily snapshots + "filling up fast" warnings | [Plan 7](plans/plan-7-time-defense.md) | ✅ 2026-12-17 |
| B-21 | Metric history: persist monthly metrics, trends + scarcity countdowns | [Plan 11](plans/plan-11-history-trends.md) | ✅ 2026-12-17 |
| B-22 | What-if: preview a tentative event's impact on the week/month | [Plan 12](plans/plan-12-what-if.md) | ✅ 2026-12-17 |
| B-17 | Trip finder: multi-day mutual-free gap search | [Plan 8](plans/plan-8-trip-finder.md) | ✅ 2026-12-27 |
| B-19 | Availability exchange: import a friend's exported free windows, compute overlap locally | [Plan 9](plans/plan-9-share-times.md) | ✂️ dropped by user 2026-12-27 |
| B-20 | Rituals: "3 times a week" rules first, gentle overdue nudge and suggested next slot | [Plan 10](plans/plan-10-rituals.md) | ✅ 2026-12-27 |
| B-23 | Concierge: natural-language queries + drafted coordination messages | [Plan 13](plans/plan-13-concierge.md) | ✂️ deferred by user 2026-12-27 (parked, stops asking) |
| B-28 | Include metric history (B-21 monthly records) in settings export/import | [Plan 4](plans/plan-4-settings-portability.md) | ✅ 2026-12-27 |
| B-29 | Getaway: recurring all-day reminders stop blocking trips; empty result names the blockers | [Plan 15](plans/plan-15-trip-blockers.md) | ✅ 2026-12-27 |
| B-30 | Getaway "Both of us": partner's work-calendar all-day events block trips | [Plan 8](plans/plan-8-trip-finder.md) | ✅ 2026-12-27 |
| B-31 | Getaway: timed work shifts on weekends/holidays block the day | [Plan 8](plans/plan-8-trip-finder.md) | ✅ 2026-12-27 |
| B-32 | "Block all-day events" setting also blocks all-day events marked Free | [Plan 8](plans/plan-8-trip-finder.md) | ✅ 2026-12-27 |
| B-33 | Getaway: picking a trip highlights all its visible days, including other months | | ✅ 2026-12-27 |
| B-34 | Dark theme uses neutral grays instead of blue-tinted slate | | ✅ 2026-12-27 |
| B-35 | Realistic demo data: work 9–5 weekdays, partner works three 12-hour shifts a week | | ✅ 2026-12-27 |
| B-36 | Demo partner gets a made-up first name in mock data, tests and docs | | ✅ 2026-12-27 |
| B-37 | Getaway lists ignored repeating all-day events even when trips are found | [Plan 15](plans/plan-15-trip-blockers.md) | ✅ 2026-12-27 |
| B-38 | Getaway blockers name the event and each time span, e.g. "Work shift, Sat 9–12 and 2–5" | [Plan 15](plans/plan-15-trip-blockers.md) | ✅ 2026-12-27 |
| B-39 | Greyed-out "Sign in with Google" explains it needs a client ID first | | ✅ 2026-12-27 |
| B-40 | Tests: "Both of us" conference blocks a trip; screenshot Availability settings and no-trips view | [Plan 15](plans/plan-15-trip-blockers.md) | ✅ 2026-12-27 |
| B-41 | Leave count: hybrid home days cost no leave; per-day breakdown for each trip | [Plan 16](plans/plan-16-leave-count.md) | ✅ 2026-12-27 |
| B-42 | Leave balance: accrual, planned PTO, balance before/after each trip, shortfall flag | [Plan 17](plans/plan-17-leave-balance.md) | ✅ 2026-12-27 |
| B-43 | Getaway: long "Ignored" note becomes a short "Ignore…" link to Settings → Metrics | [Plan 21](plans/plan-21-getaway-cards-windows.md) | ✅ 2026-12-27 |
| B-44 | Getaway card: cost and balance change in one RPG-style stat block, math on hover | [Plan 21](plans/plan-21-getaway-cards-windows.md) | ✅ 2026-12-28 |
| B-45 | Getaway windows on the calendar: translucent shading, one continuous outline per window | [Plan 21](plans/plan-21-getaway-cards-windows.md) | ✅ 2026-12-28 |
| B-46 | Hovering a Getaway window on the calendar shows its card stats instead of free slots | [Plan 21](plans/plan-21-getaway-cards-windows.md) | ✅ 2026-12-28 |
| B-47 | Availability settings: clearer names (Time off, Pay date, …) and hover explainers | [Plan 18](plans/plan-18-settings-polish.md) | ✅ 2026-12-28 |
| B-48 | Availability settings: equal-size, narrower panels; dropdowns replace sliders | [Plan 18](plans/plan-18-settings-polish.md) | ✅ 2026-12-28 |
| B-49 | Time off balance in hours; carryover expiration picked on a calendar | [Plan 19](plans/plan-19-time-off-hours.md) | ✅ 2026-12-28 |
| B-50 | US bank holidays as a built-in calendar with a "Day off" column, replacing the checkbox | [Plan 20](plans/plan-20-holiday-calendar.md) | ✅ 2026-12-28 |
| B-51 | Getaway "Show days": rest of the app goes grey, window days coloured by kind | [Plan 21](plans/plan-21-getaway-cards-windows.md) | ✅ 2026-12-28 |
| B-52 | Getaway panel shows and sets how far ahead it searches | [Plan 22](plans/plan-22-getaway-search-range.md) | ✅ 2026-12-28 |
| B-53 | Metrics rules: plain labels with hover explainers for Always busy, All-day events, Rhythm | [Plan 23](plans/plan-23-metrics-rule-labels.md) | ✅ 2026-12-28 |
| B-54 | PTO follows the office rules: holidays and PTO days break home-day runs; demo uses home days | [Plan 24](plans/plan-24-pto-office-rules.md) | ✅ 2026-12-28 |
| B-55 | Each day a Getaway window costs PTO carries a "PTO" tag on the calendar, with or without Show days | | ✅ 2026-12-28 |
| B-56 | Getaway "Show days" stops greying out the rest of the app; window days keep their kind colours | [Plan 21](plans/plan-21-getaway-cards-windows.md) | ✅ 2026-12-28 |
| B-57 | White accent (free-time bars, buttons, rings) in dark theme, dark grey in light | | ✅ 2026-12-28 |
| B-58 | Calendar "PTO" tag: white text on the PTO kind's amber, colour linked to it | [Plan 25](plans/plan-25-pto-vocab.md) | ✅ 2026-12-28 |
| B-59 | Say "PTO" everywhere the app says leave or time off | [Plan 25](plans/plan-25-pto-vocab.md) | ✅ 2026-12-28 |
| B-60 | Work location: remote / hybrid / onsite icon toggle; home-day settings only on hybrid; remote costs PTO like onsite | [Plan 26](plans/plan-26-work-location.md) | ✅ 2026-12-28 |
| B-61 | Phone: a button switches to the full desktop layout and remembers it, so UATs work there | [Plan 27](plans/plan-27-desktop-on-phone.md) | ✅ 2026-12-28 |
| B-62 | Phone, desktop layout: "Mobile layout" button is normal size, like the "demo data" chip | [Plan 27](plans/plan-27-desktop-on-phone.md) | ✅ 2026-12-28 |
| B-63 | Getaway windows: day numbers readable, each a solid block, clicked one stands out | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-64 | Greyed next-month days: readable day numbers, only trip highlights drawn there | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-65 | Getaway card PTO math pop-up opens only on hover or keyboard focus | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-66 | Calendar hover card moves up or left so it never runs off screen | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-67 | "Ignore…" link shows a count, e.g. "Ignore… (2)", and names only events from trips on screen | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-68 | PTO settings: "As of Dec 27" balance date, "Mar 31, every year" expiry, home-day toggle hidden at None | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-69 | Carried-over PTO hours clear when a balance is entered in a new year | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-70 | Trip cards say when carried-over hours were lost at New Year | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-71 | A Getaway trip starting on the PTO balance date costs PTO that day | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-72 | Date nights come only from the rule picked in Settings, with a "None" choice | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-73 | Rhythm number box can be cleared to type a new number, capped at the max | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-74 | Rhythm rows on the right-side panel fit on one or two lines | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-75 | "Both of us" trip blockers name whose event; day-filling events read "all day" | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-76 | Pending budget bars and the what-if hatch use neutral grey | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-77 | Demo mode always says "Robin"; Robin never works during the family visit | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-78 | Automatic checks for bank holiday PTO, named trip blockers, demo work schedule | [Plan 28](plans/plan-28-uat-44-polish.md) | ✅ 2026-12-28 |
| B-79 | Calendar settings table: shaded alternate rows, highlight under the mouse, lines visible in dark theme | [Plan 29](plans/plan-29-calendar-table-rows.md) | ✅ 2026-12-29 |
| B-80 | Dark theme: time-of-day filters that are off still look like buttons | [Plan 29](plans/plan-29-calendar-table-rows.md) | ✅ 2026-12-29 |
| B-81 | Faded day numbers (other months, past days) readable in both themes, all faded alike | [Plan 30](plans/plan-30-uat-105-polish.md) | ✅ 2026-12-29 |
| B-82 | The previewed what-if day shows its grey stripes, not a pink wash | [Plan 30](plans/plan-30-uat-105-polish.md) | ✅ 2026-12-29 |
| B-83 | Selected day's outline stays inside the picked Getaway window, no lines poking out | [Plan 30](plans/plan-30-uat-105-polish.md) | ✅ 2026-12-29 |
| B-84 | Clicking a Getaway card closes its PTO math pop-up | [Plan 30](plans/plan-30-uat-105-polish.md) | ✅ 2026-12-29 |
| B-85 | Dark theme main buttons visibly change when the mouse is on them | [Plan 30](plans/plan-30-uat-105-polish.md) | ✅ 2026-12-29 |
| B-86 | Button text turns dark on a light custom accent colour, so it stays readable | [Plan 30](plans/plan-30-uat-105-polish.md) | ✅ 2026-12-29 |
| B-87 | Good-news text is green again: "No PTO", healthy balances, what-if "ok", "booked" | [Plan 30](plans/plan-30-uat-105-polish.md) | ✅ 2026-12-29 |
| B-88 | What-if stops mentioning or marking top picks lost on other days | [Plan 30](plans/plan-30-uat-105-polish.md) | ✅ 2026-12-29 |
| B-89 | Demo mode shows a "DEMO" badge that stays on screen; none outside demo mode | [Plan 30](plans/plan-30-uat-105-polish.md) | ✅ 2026-12-29 |
| B-90 | Picked Getaway window tags each day PTO, HOME, HOL or WKD; "Show days" list and shading removed | [Plan 30](plans/plan-30-uat-105-polish.md) | ✅ 2026-12-29 |
| B-91 | Getaway card cost says "PTO" instead of "days", e.g. "▼ 2 PTO" | [Plan 30](plans/plan-30-uat-105-polish.md) | ✅ 2026-12-29 |
| B-92 | Sort Getaway cards by Best, Least PTO or Soonest; for Best, one PTO day is worth a month of waiting | [Plan 30](plans/plan-30-uat-105-polish.md) | ✅ 2026-12-29 |
| B-93 | Getaway windows on the calendar are green instead of yellow | [Plan 30](plans/plan-30-uat-105-polish.md) | ✅ 2026-12-29 |
| B-94 | shadcn/ui foundation: alias, setup and color variables, with no visible change | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-29 |
| B-95 | Buttons, filters and cards in the new shadcn/ui look, with the Geist font | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-29 |
| B-96 | Switches, dropdowns, inputs, messages and dialogs are shadcn/ui everywhere | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-29 |
| B-97 | Metrics use line icons instead of emoji; new date events are titled Date | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-29 |
| B-98 | Calendar days: Milky free-time blocks with free hours, date and icons above | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-29 |
| B-99 | Glass finish, color tints and a quick Appearance panel beside the calendar | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-29 |
| B-100 | Daylight finish: a sky gradient through free time, with colors you can change | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-29 |
| B-101 | Defense and Layers as tabs, layers grouped and shown as icons on the calendar | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-29 |
| B-102 | Day card and next moves both visible; the card starts on the next top pick | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-29 |
| B-103 | Top bar with separate Appearance and Settings buttons; one Pick dates filter | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-29 |
| B-111 | Picking a Getaway card no longer boxes the first day of its window | [Plan 30](plans/plan-30-uat-105-polish.md) | ✅ 2026-12-29 |
| B-112 | Layers you turn on stay on when you change months | [Plan 32](plans/plan-32-uat-143-layers.md) | ✅ 2026-12-29 |
| B-113 | A Today button on the calendar brings back this month and today | [Plan 32](plans/plan-32-uat-143-layers.md) | ✅ 2026-12-29 |
| B-114 | Unbooked evenings and free weekend days shade their free hours instead of icons | [Plan 32](plans/plan-32-uat-143-layers.md) | ✅ 2026-12-29 |
| B-115 | Tracked metrics like Gym shade their event's hours instead of a gray icon | [Plan 32](plans/plan-32-uat-143-layers.md) | ✂️ dropped by user 2026-12-29 (yes/no goals keep icons; colour setting is B-119) |
| B-116 | Pick your own gradient and tint colours on a colour wheel | [Plan 33](plans/plan-33-color-wheel.md) | ✅ 2026-12-29 |
| B-117 | Default grey free-time blocks are about 50% lighter in both themes | [Plan 34](plans/plan-34-lighter-milky-grey.md) | ✅ 2026-12-29 |
| B-118 | You & Partner: one icon colour, "Planned dates" filled heart, crossed-out briefcase | [Plan 35](plans/plan-35-you-and-partner-icons.md) | ✅ 2026-12-29 |
| B-119 | Tracked-metric icons like Gym take a colour you set in Settings | [Plan 35](plans/plan-35-you-and-partner-icons.md) | ✅ 2026-12-29 |
| B-104 | Settings: new menu, compact panels, all relationship settings on one page | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-30 |
| B-105 | Calendar settings: a searchable list with details replaces the table | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-30 |
| B-106 | Availability, Work and PTO, Budgets, Metrics and Account pages in the new look | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-30 |
| B-107 | Appearance page: free-time style, marker colors and three choices per size | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-30 |
| B-108 | Getaway search, cards and calendar windows in the new look | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-30 |
| B-109 | What if, share list, year view, welcome, errors and loading in the new look | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-30 |
| B-110 | Overhaul cleanup: last emoji, old color remaps and unused styles removed | [Plan 31](plans/plan-31-shadcn-overhaul.md) | ✅ 2026-12-30 |
| B-120 | Free-hours number sits on an even, rounded badge-style chip | [Plan](plans/free-hours-chip.md) | ✅ 2026-12-30 |
| B-121 | Calendar settings: the switches stay in view when you scroll down the list | [Plan](plans/settings-calendar-grid.md) | ✅ 2026-12-30 |
| B-123 | Settings: menu at the left edge, and up to three columns of panels | [Plan](plans/settings-calendar-grid.md) | ✅ 2026-12-30 |
| B-124 | Free-hours number drops its chip and turns black or white to read on its day | [Plan](plans/hours-text-contrast.md) | ✅ 2026-12-30 |
| B-122 | Calendar settings: drop each calendar in a "Who's busy?" grid instead of flipping switches | [Plan](plans/settings-calendar-grid.md) | ✅ 2026-12-31 |
| B-125 | Calendar settings: a dragged calendar follows the cursor, and the box under it is highlighted | [Plan](plans/calendar-grid-polish.md) | ✅ 2026-12-31 |
| B-126 | Calendar settings: sections named "Time-Blocking Calendars" and "Holiday Calendars", columns "Working Hours" and "Social/Other" | [Plan](plans/calendar-grid-polish.md) | ✅ 2026-12-31 |
| B-127 | Calendar settings: boxes and calendars share one shape, rounded trays filled by same-size tiles | [Plan](plans/calendar-grid-polish.md) | ✅ 2026-12-31 |
| B-128 | Demo mode (?mock=1) shows the same layer colours and features as real mode | [Plan](plans/demo-mode-fresh-settings.md) | ✅ 2026-12-31 |
| B-129 | Left day-card column only as wide as it needs; calendar filters fit one line | [Plan](plans/narrow-left-column.md) | ✅ 2026-12-31 |
| B-130 | Travel Planner panel on the left replaces Getaway and the filter bar above the calendar | [Plan](plans/travel-planner.md) | ✅ 2026-12-31 |
| B-131 | Travel Planner "When": pick a date range on a small calendar, and the main calendar follows | [Plan](plans/travel-planner.md) | ✅ 2026-12-31 |
| B-132 | Month header: title on the left, small Today icon and both arrows on the right, year opens the year review | [Plan](plans/month-header.md) | ✅ 2026-12-31 |
| B-133 | Month header year shows an arrow and a "Year In Review" tooltip on hover | [Plan](plans/month-header.md) | ✅ 2026-12-31 |
| B-134 | Travel Planner becomes Plan Vacation, opened by a solid green, centered PLAN VACATION button | [Plan](plans/plan-travel-button.md) | ✅ 2026-12-31 |
| B-135 | Today's day card bars keep the hours already gone readable, not blacked out | | ✅ 2026-12-31 |
| B-136 | Calendar settings: Both row gets its own Working Hours and Social/Other boxes | [Plan](plans/both-two-columns.md) | ✅ 2026-12-31 |
| B-137 | Calendar settings: section headings start where their tables start | | ✅ 2026-12-31 |
