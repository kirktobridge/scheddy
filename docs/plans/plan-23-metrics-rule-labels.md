# Plan 23: Metrics rule labels: plain words, hover explainers

**Backlog items:** B-53 (after B-47's `HelpLabel`, [Plan 18](plan-18-settings-polish.md))
**Track:** polish (from the 2026-12-28 playtest of B-20, issue #43)

## Goal

In the user's words, about each keyword rule in Settings → Metrics:

- "Some of the language is unclear."
- "'Matching events block time (even if marked "Free")' - what does this mean?
  make it simpler and shorter."
- "'All-day matches' - what does this mean?"
- "the answers should be tooltips on hover"
- "rhythm needs tooltip too. not clear to user what it means, keep it plain and
  short and sweet"

## Approach

Reuse the `HelpLabel` component B-47 adds (dotted underline, `cursor: help`,
styled popover on hover and on keyboard focus). Labels only: the rule's stored
fields (`blocking`, `allDay`, `cadence`) and export/import stay the same.

| Today | New label | Hover explainer |
|-------|-----------|-----------------|
| Matching events block time (even if marked "Free") | **Always busy** | Timed events this rule finds count as busy, even ones Google shows as Free. All-day events follow the setting below. |
| All-day matches | **All-day events** | Whether all-day events this rule finds make that day busy or leave it free. |
| (its options) Use global setting / Always block time / Never block time | Use my all-day setting / Busy / Free | (no extra text; the label's explainer covers them) |
| Rhythm: | **Rhythm** | How often you want this, like 3 times a week. Scheddy shows how you're doing and suggests a free time. |

"Use my all-day setting" means today's behaviour for that option: the
Availability "All-day events block time" setting plus the per-calendar All-day
pill. If B-50 has shipped by then, keep the wording true to what it does.

The Date picking paragraph that says "How often you'd like a date is that rule's
**Rhythm** above" stays; it already points at the label.

## Testing

- Mock DOM test (Settings → Metrics): the three new labels render with
  `cursor-help`; hovering or focusing each shows its explainer; the old long
  label text is gone; toggling "Always busy" and changing "All-day events" still
  set `blocking` and `allDay` as before.

## Out of scope

- Other Metrics sections (Top picks, Overlap, Date picking) and other settings
  tabs; the feedback named these three labels.
- Changing what the settings do.

## Shipped (2026-12-28)

B-53 shipped as planned: the three labels, the new option names and the
explainers in [MetricsPanel.tsx](../../src/pages/settings/MetricsPanel.tsx),
covered by [tests/metricsRuleLabels.mock.test.tsx](../../tests/metricsRuleLabels.mock.test.tsx)
and a `settings-metrics-help-1280-light` browser-check shot with the "Always
busy" explainer open.

One small deviation: the `<label>` wrappers became plain rows (as B-47's
`CheckRow` does), with the checkbox and select named by `aria-label`
("Gym: Always busy", "Gym: All-day events"). A `<label>` around the
`HelpLabel` would put the explainer text into the control's name and make
clicking the label toggle the box. So clicking the words no longer ticks the
box; the box itself does. Nothing remains.
