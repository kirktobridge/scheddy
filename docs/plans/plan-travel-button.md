# Plan Vacation: a button that stands out, and one name everywhere

## Goal

The user, after trying the [Travel Planner](travel-planner.md): "I think the travel planner button
should be colored or have some kind of visual weight that draws a little more attention to it as a
feature. I also think the text should change from "Travel Planner" to "PLAN TRAVEL"." After seeing the
mock-ups: "can we change it to PLAN VACATION". That is the name to use.

They picked the **centered** version, the bottom row of
[this mock-up](plan-travel-button-mockup/arrow-and-centered.png). The top row, on the left with an
arrow, was turned down, and so were a softer green and the app's accent colour.

## Rules

**The button** (closed planner, above the day card)

- It reads **PLAN VACATION**, bold, in capitals, with the suitcase icon just left of it. Icon and text
  are centered together. No arrow.
- Solid fill in the "Travel windows" colour (`getaway.window`), the same in both themes. Nothing
  changed in Settings -> green `#6ee7b7` with dark text and icon.
- The user sets Travel windows to a dark blue, `#1e3a8a` -> the button is that blue, with white text
  and icon. Set to a light orange, `#fdba74` -> orange with dark text.
- Same place, width, height and corners as now. Hover and keyboard focus stay visible.
- Clicking it does what it does now.

**The name**

- "Plan Vacation" replaces "Travel Planner" wherever the user can read it: the panel's heading,
  Settings (the Appearance section and the help texts) and the screen-reader labels.
- Only the button shows capitals. Panel open -> its heading reads "Plan Vacation", and the ✕ is
  labelled "Close Plan Vacation".
- A screen reader hears "Plan Vacation" for the button, not capitals.
- In sentences, reword where the new name reads oddly as a subject. "Travel Planner counts each
  weekday of a trip as a PTO day" -> "Plan Vacation counts each weekday of a trip as a PTO day" is fine.

## Not included

- How trips are found, costed or sorted, and anything else in the panel.
- "Travel windows" in Settings keeps its name.

## Decided without asking

- The button follows the Travel windows setting instead of having a colour of its own.
- Capitals on the button only.

## Approach

- `TravelPlannerButton` in `src/components/TravelPlanner.tsx`. Write "Plan Vacation" in the markup and
  capitalise with CSS (`uppercase`), so tests and screen readers get the normal name.
- `src/lib/designTokens.ts` already picks readable text for a fill: `onAccentColor`. Reuse it.
- Internal names (`TravelPlanner`, `data-travel-planner*`, `getaway.*`) stay, so saved settings and
  colours keep working. Old plans and journal entries keep the old name.
- Many tests find the button and panel by "Travel Planner": update them. Update
  `scripts/screenshots.cjs` if it does too, and `docs/ARCHITECTURE.md` and `docs/VISION.md`.

## Shipped (2026-12-31)

- `TravelPlannerButton` takes the `getaway.window` colour from FreePage and fills with it inline;
  text and icon colour come from `onAccentColor` (in `src/lib/colorMix.ts`, not `designTokens.ts`).
  Hover darkens the fill slightly (`brightness-95`); focus keeps the ring.
- Renamed on screen: panel heading, region label, "Close Plan Vacation", the Appearance token group
  title and two help texts in Settings → Availability. The token group description now also says it
  colours the button.
- Tests: `tests/queryMode.mock.test.tsx` checks the three colour examples above (default green,
  `#1e3a8a` with white text, `#fdba74` with dark text), the centering, capitals by CSS, and no arrow.
- No deviations. Nothing remains.
