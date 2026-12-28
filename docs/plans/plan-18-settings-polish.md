# Plan 18: Availability settings: names, explainers, layout

**Backlog items:** B-47 (names + hover explainers), B-48 (layout + dropdowns); B-53 reuses B-47's `HelpLabel` on the Metrics tab ([Plan 23](plan-23-metrics-rule-labels.md))
**Track:** polish (from the 2026-12-27 playtest of B-42, issue #40)

## Goal

In the user's words (screenshot of Settings → Availability at ~1680px):

- "these panels should all be the same size and they are too wide. I think the
  sliders are annoying, dropdowns would use less space."
- "Most of these terms should have an explainer that appears on hover, include a
  mouse pointer with question mark effect."
- Renames, listed below.

## B-47: names and explainers

Renames (labels only; setting keys stay the same so saved settings and
export/import don't change):

| Today | New |
|-------|-----|
| Time windows (section) | Day segmentation |
| Availability window (section) | unchanged |
| Show availability from | Day starts at |
| Leave (section) | Work location |
| Leave balance (section) | Time off |
| A payday it accrues on | Pay date |
| Carried-over days expire on | Carryover expiration date |

"Show availability from" -> "something smoother": we picked **Day starts at**.
Other labels in these sections ("Leave days" wording on the Getaway cards, the
"Leave" chip in a trip's day list) stay as they are; the user asked about the
settings terms only.

Explainers: each setting label in Availability (all four sections) gets a short
explanation that appears on hover, with `cursor: help` (the arrow-with-question-mark
pointer) on the label. A dotted underline marks the label as hoverable. Use a
small shared component (e.g. `HelpLabel`) with a styled popover, not only the
native `title`, and keep it keyboard-reachable (focusable, shows on focus).

The long grey paragraphs under each section move into these explainers, one
sentence or two per setting, so the panels get shorter. Nothing the paragraphs
say today is dropped; it moves next to the setting it explains.

Fields in the Time off section keep "days" wording until B-49 switches them to
hours.

### Shipped (B-47, 2026-12-28)

- All renames above. `HelpLabel` ([src/components/HelpLabel.tsx](../../src/components/HelpLabel.tsx)):
  dotted underline, `cursor-help`, focusable, popover (`role="tooltip"`, linked by
  `aria-describedby`) on hover and on focus, Escape closes it.
- Every setting label in the four sections has one, including the section title
  "Day segmentation" (it has no per-row settings to explain) and the "Planning
  horizon" subheading. The grey paragraphs are gone; each sentence lives in the
  explainer of the setting it describes. The "As of …" note under the balance stays,
  since it's a status, not an explanation.
- Deviation: labels are no longer `<label>` wrappers. The label text is a separate
  focusable `HelpLabel` and each control gets an `aria-label` with the same name, so
  the explainer never becomes part of the control's accessible name. Clicking a label
  no longer toggles its checkbox. `Section` titles and `SliderField` labels now accept
  rich content (`SliderField` gains `ariaLabel`, and its range input is named).
- Tests: [tests/availabilitySettings.mock.test.tsx](../../tests/availabilitySettings.mock.test.tsx);
  browser-check shots `settings-availability-help-*` show an explainer open. The
  Settings page also renders a hidden narrow-layout copy first, so those shots hover
  the first `:visible` label; browser-check hovers now time out after 10s instead of
  hanging.
- Remains: B-48 (layout + dropdowns).

## B-48: layout and dropdowns

- **Same size:** every panel in Settings → Availability has the same width, and
  panels in one row stretch to the same height (`items-stretch`).
- **Not too wide:** panels get a fixed max width (about 28rem) in a grid that fits
  as many columns as the window allows (at 1280px: two; at ~1680px: three),
  left-aligned like the rest of the page. Inputs inside sit right-aligned next to
  their label, as today.
- **Dropdowns instead of sliders** (`<select>`), same values as today:
  - Day starts at: 00:00 … 23:00, hourly.
  - Minimum horizon / Maximum horizon: 7, 14, 21, 30, 45, 60, 90, 120, 180, 270,
    365 days, minimum always below maximum (options that would break that are
    hidden). A saved value not in the list shows as its own option, so nothing
    jumps.
  - How open must a window be?: 0–100% in steps of 5.
  - Home days per week: None, 1–5.
- `SliderField` stays for any other page that uses it; only Availability moves
  off it.

### Shipped (B-48, 2026-12-28)

- The four panels sit in a `repeat(auto-fill, minmax(min(100%, 27rem), 27rem))`
  grid: one width, left-aligned, two columns at 1280px and three at 1680px. Grid
  rows stretch by default, so panels in a row share a height (`items-start` is gone).
- Day starts at, Minimum/Maximum horizon, How open must a window be? and Home days
  per week are `<select>`s (a local `SelectRow` with the same `HelpLabel`), with the
  values listed above and the same stored values. Minimum lists only values below
  the maximum and vice versa; a saved value off the list shows as its own option.
- Deviation: **27rem, not 28rem.** The Settings pane at 1680px is ~1360px wide;
  three 28rem panels plus gaps need 1384px, so 28rem gave only two columns. 27rem
  is the widest that fits three.
- `SliderField` is untouched; Metrics and Budgets still use it.
- Tests: the dropdown and layout cases in
  [tests/availabilitySettings.mock.test.tsx](../../tests/availabilitySettings.mock.test.tsx).
  Browser check: new shot `settings-availability-1680-dark`; that shot and
  `settings-availability-help-1280-light` now assert the panel column count (3 and
  2) and that all panels have one width (`columns` in `scripts/screenshots.cjs`).
- Remains: nothing for this plan.

## Testing

- Mock DOM test: new labels render; hovering or focusing a label shows its
  explainer; labels have `cursor-help`.
- Mock DOM test: each former slider is a `<select>` and changing it updates the
  setting (same stored value as the slider gave).
- Screenshot check of the Availability tab at 1280px and ~1680px.

## Out of scope

- Other settings tabs (Calendars, Metrics, …). The feedback was about this page.
- Mobile layout (frozen).
