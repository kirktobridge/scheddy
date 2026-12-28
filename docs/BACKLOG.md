# Backlog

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
| B-57 | White is the default accent (free-time bars, buttons, rings) instead of green | S | | | You switched the accent to white and liked it, but white buttons and free-time bars would vanish on the light theme's white background. Options: white in dark theme, dark grey in light theme (recommended); white in both themes; white in dark theme, green kept in light theme |
| B-60 | Work location: remote / hybrid / onsite icon toggle; home-day settings only on hybrid | M | [Plan 26](plans/plan-26-work-location.md) | ask | When you pick Remote, should a trip cost any PTO? Home days cost none today, so Remote could mean every weekday is a home day. Example: a Mon–Fri trip on Remote costs 0 days, or 5. Options: no PTO for trips, but days you mark PTO on your calendar still count (recommended); no PTO at all, every weekday is a home day; PTO for every weekday away, same as onsite |

## Done

| ID | Title | Plan | Done |
|----|-------|------|------|
| B-01 | Event data cache with stale-while-revalidate + IndexedDB persistence | [Plan 1](plans/plan-1-data-layer.md) | ✅ 2026-07-18 |
| B-02 | Refresh "now" + data on visibility regain (stale `nowMs` fix) | [Plan 1](plans/plan-1-data-layer.md) | ✅ 2026-07-18 |
| B-03 | URL state: hash routing for canvas query params + `#/settings` (deep-linkable ranges) | [Plan 3](plans/plan-3-navigation.md) | ✅ 2026-12-06 |
| B-04 | Settings export/import (portability across devices) | [Plan 4](plans/plan-4-settings-portability.md) | ✅ 2026-12-11 |
| B-05 | App-level error boundary with recovery | [Plan 2](plans/plan-2-resilience-auth.md) | ✅ 2026-07-18 |
| B-06 | "Both of us" mutual availability: slot notes for both people (engine shipped in B-24) | [Plan 5](plans/plan-5-feature-extensions.md) | ✅ 2026-12-06 |
| B-07 | Quick-block: hold any free slot as an event from the Free view | [Plan 5](plans/plan-5-feature-extensions.md) | ✅ 2026-12-06 |
| B-08 | Auth expiry UX: "sign in again" banner instead of surprise Google popup | [Plan 2](plans/plan-2-resilience-auth.md) | ✅ 2026-07-18 |
| B-09 | Extract relationship/busy computation out of FreePage into hooks | [Plan 5](plans/plan-5-feature-extensions.md) | ✅ 2026-07-18 |
| B-10 | Batch Google Calendar fetches (one HTTP round trip) | [Plan 1](plans/plan-1-data-layer.md) | ✂️ deferred 2026-07-18 |
| B-11 | Loading skeleton for the calendar instead of full-page spinner | [Plan 6](plans/plan-6-ux-polish.md) | ✅ 2026-12-06 |
| B-12 | First-run onboarding state (welcome card, not an error banner) | [Plan 6](plans/plan-6-ux-polish.md) | ✅ 2026-12-06 |
| B-13 | Keyboard navigation on the calendar grid (arrow keys, Enter) | [Plan 3](plans/plan-3-navigation.md) | ✅ 2026-12-11 |
| B-14 | Visible "demo data" badge in mock mode | [Plan 6](plans/plan-6-ux-polish.md) | ✅ 2026-12-06 |
| B-15 | Time budgets: declare free-time floors, app defends them | [Plan 7](plans/plan-7-time-defense.md) | ✅ 2026-12-17 |
| B-16 | Booking velocity: daily snapshots + "filling up fast" warnings | [Plan 7](plans/plan-7-time-defense.md) | ✅ 2026-12-17 |
| B-17 | Trip finder: multi-day mutual-free gap search | [Plan 8](plans/plan-8-trip-finder.md) | ✅ 2026-12-27 |
| B-18 | "Times that work" composer: one-tap shareable availability message | [Plan 9](plans/plan-9-share-times.md) | ✅ 2026-12-06 |
| B-20 | Rituals: "3 times a week" rules first, gentle overdue nudge and suggested next slot | [Plan 10](plans/plan-10-rituals.md) | ✅ 2026-12-27 |
| B-21 | Metric history: persist monthly metrics, trends + scarcity countdowns | [Plan 11](plans/plan-11-history-trends.md) | ✅ 2026-12-17 |
| B-22 | What-if: preview a tentative event's impact on the week/month | [Plan 12](plans/plan-12-what-if.md) | ✅ 2026-12-17 |
| B-24 | Unified canvas: dissolve Check into a query layer over the calendar | [Plan 14](plans/plan-14-shell.md) | ✅ 2026-07-20 |
| B-25 | Defense rail: status+action rows; layer toggles move to a canvas legend | [Plan 14](plans/plan-14-shell.md) | ✅ 2026-07-20 |
| B-26 | Canvas persistence: calendar always renders; idle rail shows next actions | [Plan 14](plans/plan-14-shell.md) | ✅ 2026-07-20 |
| B-27 | Retire tab nav: corner controls + naming/register pass | [Plan 14](plans/plan-14-shell.md) | ✅ 2026-07-21 |
| B-28 | Include metric history (B-21 monthly records) in settings export/import | [Plan 4](plans/plan-4-settings-portability.md) | ✅ 2026-12-27 |
| B-29 | Getaway: recurring all-day reminders stop blocking trips; empty result names the blockers | [Plan 15](plans/plan-15-trip-blockers.md) | ✅ 2026-12-27 |
| B-30 | Getaway "Both of us": partner's work-calendar all-day events block trips | [Plan 8](plans/plan-8-trip-finder.md) | ✅ 2026-12-27 |
| B-31 | Getaway: timed work shifts on weekends/holidays block the day | [Plan 8](plans/plan-8-trip-finder.md) | ✅ 2026-12-27 |
| B-32 | "Block all-day events" setting also blocks all-day events marked Free | [Plan 8](plans/plan-8-trip-finder.md) | ✅ 2026-12-27 |
| B-33 | Getaway: picking a trip highlights all its visible days, including other months |  | ✅ 2026-12-27 |
| B-34 | Dark theme uses neutral grays instead of blue-tinted slate |  | ✅ 2026-12-27 |
| B-35 | Realistic demo data: work 9–5 weekdays, partner works three 12-hour shifts a week |  | ✅ 2026-12-27 |
| B-36 | Demo partner gets a made-up first name in mock data, tests and docs |  | ✅ 2026-12-27 |
| B-37 | Getaway lists ignored repeating all-day events even when trips are found | [Plan 15](plans/plan-15-trip-blockers.md) | ✅ 2026-12-27 |
| B-38 | Getaway blockers name the event and each time span, e.g. "Work shift, Sat 9–12 and 2–5" | [Plan 15](plans/plan-15-trip-blockers.md) | ✅ 2026-12-27 |
| B-39 | Greyed-out "Sign in with Google" explains it needs a client ID first |  | ✅ 2026-12-27 |
| B-40 | Tests: "Both of us" conference blocks a trip; screenshot Availability settings and no-trips view | [Plan 15](plans/plan-15-trip-blockers.md) | ✅ 2026-12-27 |
| B-41 | Leave count: hybrid home days cost no leave; per-day breakdown for each trip | [Plan 16](plans/plan-16-leave-count.md) | ✅ 2026-12-27 |
| B-42 | Leave balance: accrual, planned PTO, balance before/after each trip, shortfall flag | [Plan 17](plans/plan-17-leave-balance.md) | ✅ 2026-12-27 |
| B-43 | Getaway: long "Ignored" note becomes a short "Ignore…" link to Settings → Metrics | [Plan 21](plans/plan-21-getaway-cards-windows.md) | ✅ 2026-12-27 |
| B-44 | Getaway card: cost and balance change in one RPG-style stat block, math on hover | [Plan 21](plans/plan-21-getaway-cards-windows.md) | ✅ 2026-12-28 |
| B-45 | Getaway windows on the calendar: translucent shading, one continuous outline per window | [Plan 21](plans/plan-21-getaway-cards-windows.md) | ✅ 2026-12-28 |
| B-46 | Hovering a Getaway window on the calendar shows its card stats instead of free slots | [Plan 21](plans/plan-21-getaway-cards-windows.md) | ✅ 2026-12-28 |
| B-51 | Getaway "Show days": rest of the app goes grey, window days coloured by kind | [Plan 21](plans/plan-21-getaway-cards-windows.md) | ✅ 2026-12-28 |
| B-52 | Getaway panel shows and sets how far ahead it searches | [Plan 22](plans/plan-22-getaway-search-range.md) | ✅ 2026-12-28 |
| B-47 | Availability settings: clearer names (Time off, Pay date, …) and hover explainers | [Plan 18](plans/plan-18-settings-polish.md) | ✅ 2026-12-28 |
| B-53 | Metrics rules: plain labels with hover explainers for Always busy, All-day events, Rhythm | [Plan 23](plans/plan-23-metrics-rule-labels.md) | ✅ 2026-12-28 |
| B-48 | Availability settings: equal-size, narrower panels; dropdowns replace sliders | [Plan 18](plans/plan-18-settings-polish.md) | ✅ 2026-12-28 |
| B-49 | Time off balance in hours; carryover expiration picked on a calendar | [Plan 19](plans/plan-19-time-off-hours.md) | ✅ 2026-12-28 |
| B-54 | PTO follows the office rules: holidays and PTO days break home-day runs; demo uses home days | [Plan 24](plans/plan-24-pto-office-rules.md) | ✅ 2026-12-28 |
| B-55 | Each day a Getaway window costs PTO carries a "PTO" tag on the calendar, with or without Show days |  | ✅ 2026-12-28 |
| B-56 | Getaway "Show days" stops greying out the rest of the app; window days keep their kind colours | [Plan 21](plans/plan-21-getaway-cards-windows.md) | ✅ 2026-12-28 |
| B-50 | US bank holidays as a built-in calendar with a "Day off" column, replacing the checkbox | [Plan 20](plans/plan-20-holiday-calendar.md) | ✅ 2026-12-28 |
| B-58 | Calendar "PTO" tag: white text on the PTO kind's amber, colour linked to it | [Plan 25](plans/plan-25-pto-vocab.md) | ✅ 2026-12-28 |
| B-59 | Say "PTO" everywhere the app says leave or time off | [Plan 25](plans/plan-25-pto-vocab.md) | ✅ 2026-12-28 |
| B-19 | Availability exchange: import a friend's exported free windows, compute overlap locally | [Plan 9](plans/plan-9-share-times.md) | ✂️ dropped by user 2026-12-27 |
| B-23 | Concierge: natural-language queries + drafted coordination messages | [Plan 13](plans/plan-13-concierge.md) | ✂️ deferred by user 2026-12-27 (parked, stops asking) |
