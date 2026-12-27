# Backlog

What's next for Scheddy. The **backlog** skill adds to this file, the **ship**
skill builds from it, and [AUTOMATION.md](AUTOMATION.md) explains how Claude
works through it unattended.

## Open

Top to bottom is the build order. Size: **S** < half a day, **M** = a day-ish,
**L** = multi-day. A plan is optional. Under Feedback, **ask** means you're asked
to try it as soon as it ships; blank means it just ships. An item with a question
under "Needs you" is skipped until it's answered.

| ID | Title | Size | Plan | Feedback | Needs you |
|----|-------|------|------|----------|-----------|
| B-32 | "Block all-day events" setting should also block all-day events marked Free (today it skips them) | S | [Plan 8](plans/plan-8-trip-finder.md) | | |
| B-20 | Rituals: per-rule cadence targets with suggested next slot | L | [Plan 10](plans/plan-10-rituals.md) | ask | OK to build? You'd give a rule a rhythm, like "friends every 3 weeks", and see when it's overdue plus a suggested day. Which 2 or 3 things would you really use it for? Risk: it turns into nagging. |
| B-19 | Availability exchange: import a friend's exported free windows, compute overlap locally | L | [Plan 9](plans/plan-9-share-times.md) | ask | OK to build? A friend sends you a file or link of their free time and Scheddy finds the overlap. It only helps if they use Scheddy too. Who would, or should this be dropped? |
| B-23 | Concierge: natural-language queries + drafted coordination messages | L | [Plan 13](plans/plan-13-concierge.md) | ask | OK to build? You'd type "when can we do dinner with my parents?" and get slots plus a drafted message. It needs a local AI model (Ollama) running on the computer you use. Is that worth it to you? |

B-23 uses B-17, B-18 and B-22 as its tools, so it stays last.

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
