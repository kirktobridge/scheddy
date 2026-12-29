# Plan 35: You & Partner icons and icon colours

## Goal

Feedback on the B-114/B-115 questions (issue #148). The user wrote:

> For the "You and Partner" section, a few changes:
>
> - "You and Partner" -> "You & Partner"
> - "Date nights" -> "Planned Dates", dates don't have to be in the night
> - Date options can be the current icon, Planned dates should use a filled version of the icon
>   same color
> - Off work icon: change from coffee cup to crossed out briefcase with x
>
> All of these icons should use the same color
>
> For those metrics for which we show icons, the icon color should be configurable as a setting.

The icon-or-shading rule behind it is in [Plan 32](plan-32-uat-143-layers.md) (B-114): icons are
for yes/no goals, shading is for "how much time is there".

## Items

### B-118: You & Partner: one colour, Planned dates, crossed-out briefcase

- **Section title** "You and [partner]" → "You & [partner]" in the Layers list and the Defense
  tab (`LayersLegend`, `DefenseRail`), with the partner's name; no name → "You & Partner".
- **"Date nights" → "Planned dates"** (sentence case, like "Date options" and "Our overlap"):
  - The built-in default rule (`src/store/settings.ts`) and the mock rule are named
    "Planned dates". The rule id `date-nights` stays, so saved settings and history keep working.
  - A saved rule whose name is exactly "Date nights" (the untouched default) is renamed to
    "Planned dates" when settings load. Any other name the user typed is left alone.
  - The pink tag on the date rule in Settings → Metrics reads "Planned dates".
  - Closed months in history keep the label they were saved with.
- **Icons in the You & Partner section, all one colour**, the "You and [partner]" marker colour
  (today `relationship.dateMarker`, pink `#ec4899`; B-107 makes it settable):
  - Date options: the heart outline, as today.
  - Planned dates: the same heart, **filled**. It's always the filled heart, whatever icon the rule
    has saved; the icon picker on that rule in Settings → Metrics is hidden while it is the date
    rule (it comes back if another rule, or None, is picked as the date rule).
  - [partner] off work: a **briefcase with an X over it** instead of the coffee cup. Lucide has no
    such icon, so draw Lucide's `Briefcase` with a small X across it as one component, same size
    and stroke as the other icons.
  - Our overlap keeps its icon in the Layers list, same pink (its shading is unchanged).
- The same icons and colour show on calendar days, in the Layers list and on the Defense tab
  (the heart before "Planned dates" there becomes the filled one).
- Tests: a mock test checks the section title text, the "Planned dates" row, that the date-rule
  and off-work markers on a day carry the marker colour, and the rename of a saved
  "Date nights" rule (a renamed "Our dates" rule stays as is).

**Shipped 2026-12-29.** As planned, with these notes:

- The icons live in `src/components/RelationshipIcons.tsx` (`FilledHeart`, `BriefcaseX`), built
  with Lucide's `createLucideIcon`. The briefcase's handle is trimmed to the lid so the X sits on
  a clear body.
- The rename runs in `normalize`, so it covers both load and import, and any rule named exactly
  "Date nights" (not only the date rule).
- The Defense date row still has no icon of its own (it never had a heart before its label);
  only the section heading heart shows there, unchanged.
- The test covers the date-rule icon and colour in the Layers list, but not the date-rule marker
  on a calendar day: the mock has no planned date in the viewed month. It goes through the same
  `mark()` path as the off-work and date-option markers, which are tested.
- Mock history labels stay "Date nights" (closed months keep their saved label).

### B-119: Tracked-metric icons use a colour you set

"For those metrics for which we show icons, the icon color should be configurable as a setting."

- Settings → Appearance already has a colour per metric (`settings.metricColors`, the
  "Metric highlight colors" list), but the calendar icons ignore it and draw gray. Make the
  icon on calendar days and in the Layers list use that colour.
- Unset → today's gray, so nothing changes until the user picks one. Reset → gray again.
  The swatch for an unset tracked metric shows that gray too (today it shows the amber default
  highlight), so the swatch always matches the calendar. The note under the section title says
  so: "Unset tracked metrics are gray."
- Applies to every tracked metric (Gym, Trips, …). The date rule is not in this list any more: it
  takes the You & Partner colour (B-118).
- Unbooked evenings and Free weekend days stay in the list; their colour is the shading colour
  (B-114).
- B-107's rebuilt Appearance page keeps these per-metric colours under Marker colors (see
  [Plan 31](plan-31-shadcn-overhaul.md)).
- Test: a mock test sets Gym's colour and checks the Gym marker on its day and in the Layers list
  uses it; unset shows gray.

**Shipped 2026-12-29.** As planned, with these notes:

- Only tracked rules changed. Unbooked evenings (violet moon) and Free weekend days (gray sun)
  keep their icon colours until B-114 turns them into shading; their swatches still show the
  default highlight.
- The date rule is left out of the Appearance list only in relationship mode, where it takes the
  You & Partner colour. With relationship mode off it is an ordinary tracked metric, so it stays.
- In Layers, an unset icon keeps the legend's theme gray class (lighter in dark mode); only a
  set colour adds an inline style. On calendar days unset is `LAYER_GRAY`, as before.
- The Defense rail's ritual-row accent still falls back to the default highlight; the plan only
  covers icons on days and in Layers.
- Tests: `tests/trackedIconColor.mock.test.tsx`; browser check shots `tracked-icon-color-1600-dark`
  and `settings-metric-colors-1600-light`.

## Not included

- Shading for tracked metrics (B-115, dropped: they keep icons).
- Per-icon colours inside the You & Partner section: it is one colour by the user's request.
- Mobile layouts (frozen).
