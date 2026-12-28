# Plan 26: Work location toggle — remote, hybrid, onsite

**Backlog items:** B-60
**Track:** feature (from the 2026-12-28 UAT of B-54, issue #67)

## Goal

In the user's words:

- "Work location: we should have a toggle between remote-hybrid-onsite. Use
  little icons rather than a bunch of words."
- "Home days can be back to back: this should only appear if toggle is on
  hybrid."

Today Settings → Availability → **Work location** has "Home days per week"
(dropdown 0–5) and "Home days can be back to back" (checkbox), always shown.

## Approach

1. **Setting.** Add `workLocation: 'onsite' | 'hybrid' | 'remote'` to settings
   ([src/store/settings.ts](../../src/store/settings.ts)), included in
   export/import. When loading saved settings without it, derive it:
   `homeDaysPerWeek > 0` → `hybrid`, else `onsite`. Default for new users:
   `onsite` (today's default of 0 home days). Mock settings: `hybrid` (the demo
   keeps 2 home days, not back to back).
2. **Control.** A three-button segmented toggle in the Work location section,
   one icon per option, left to right: onsite (office building), hybrid (house
   and building), remote (house). Inline SVGs, same size as the other controls,
   selected one in the accent colour. Each button has `aria-label` and a hover
   title ("Onsite", "Hybrid", "Remote"), and the row keeps a hover explainer
   (HelpLabel) saying what each one means for PTO. No words on the buttons.
3. **Hybrid only.** "Home days per week" and "Home days can be back to back"
   show only when the toggle is on Hybrid. On Hybrid, the dropdown offers 1–5
   (0 home days is what Onsite means). Switching to Hybrid when
   `homeDaysPerWeek` is 0 sets it to 1. The stored values stay when switching
   away, so going back to Hybrid restores them.
4. **What each one costs.** The leave settings passed to the engine
   ([src/lib/leave.ts](../../src/lib/leave.ts), from
   [FreePage.tsx](../../src/pages/FreePage.tsx)) follow the toggle:
   - Onsite: 0 home days, so every weekday that isn't a day off costs PTO.
   - Hybrid: today's rules, from the two settings.
   - Remote: same as Onsite. The user answered (issue #73): "PTO for every
     weekday away, same as onsite". So a Mon–Fri trip on Remote costs 5 days
     (minus days off), and the engine gets 0 home days, as for Onsite. Remote
     still hides the two home-day settings and keeps their stored values.

   The hover explainer says this plainly: Onsite and Remote count every
   weekday away as PTO; Hybrid doesn't count your home days.

## Example

The user is hybrid with 2 home days a week, not back to back. They open
Settings, see the toggle on Hybrid with both settings below it. Switching to
Onsite hides both; a Wed–Sun trip card then costs 3 PTO days instead of 1.
Switching back to Hybrid shows 2 days, not back to back, again.

## Testing

- Settings load: old settings with `homeDaysPerWeek: 2` load as `hybrid`; with
  0 as `onsite`; export/import keeps `workLocation`.
- Mock DOM test: the home-day controls show only on Hybrid; on Onsite a demo
  trip card's PTO count equals its weekday count (minus days off).
- Mock DOM test: on Remote the home-day controls are hidden and a demo trip
  card's PTO count matches Onsite's.

## Shipped (2026-12-28)

B-60 shipped as planned. `workLocation` lives in settings; `normalize` fills
it in for saved settings and imports that lack it (or have a bad value), so no
settings-version bump. `leaveRules(settings)` in
[src/store/settings.ts](../../src/store/settings.ts) is the one place that
turns the toggle into the engine's home-day rules (0 home days unless Hybrid);
FreePage passes it to the trip search and the balance ledger. The toggle row
is labelled "Where you work", and its explainer says what each choice means
for PTO. On Hybrid the dropdown offers 1–5; a stored 0 still shows as its own
option, but Hybrid with 0 home days only comes from a hand-edited import.

Tests: settings load/derive/export and `leaveRules` in
`tests/settingsPortability.test.ts`; the toggle, hiding and restore in
`tests/availabilitySettings.mock.test.tsx`; Onsite/Remote trip costs in
`tests/tripFinder.mock.test.tsx`. Browser check adds the toggle in both themes
and an Onsite 5-day trip. Nothing remains.

## Out of scope

- Fixed home weekdays, part days (as Plans 16 and 24).
- Any other Availability settings.
