# Plan 34: A lighter default Milky grey

## Goal

Feedback on the B-98 UAT (issue #139). Case 2 (free-hours numbers) and case 3 (calm, not
empty) were Good. Case 1, "You can read your month at a glance" (can you tell free evenings
and open weekends from busy days, or does the grey make it harder?), was **Not right**. The
user wrote:

> Overall great, let's lighten the milky default grey to be about 50% whiter/brighter please

"Default grey" is the Milky finish with tint **None** (`freeTint` = ''). Tinted Milky, Glass
and Daylight are not part of this.

## B-117: Lighter default Milky grey

Today, in `milkyBackground('', theme)` and `milkyBottomColor('', theme)`
(`src/lib/freeFill.ts`):

- Light: `linear-gradient(180deg, #f0f0f0, #d6d6d6)` on the white card.
- Dark: white at 26% at the top and 17% at the bottom, on the `#262626` card.

"About 50% whiter/brighter", applied to both themes:

- **Light:** halve each stop's distance to white: `#f0f0f0` → `#f8f8f8`, `#d6d6d6` → `#ebebeb`.
  `milkyBottomColor('', 'light')` becomes `[0xeb, 0xeb, 0xeb]`.
- **Dark:** 1.5× the white: 26% → 39%, 17% → 26% (`rgba(255,255,255,.39)` →
  `rgba(255,255,255,.26)`). `milkyBottomColor('', 'dark')` blends white at 0.26.
- Keep `MILKY_SHADOW` as it is: in light its 1px inset edge is what keeps a near-white block
  visible on the white card.
- The free-hours number keeps the theme text colour: `#0a0a0a` on `#ebebeb` and `#fafafa` on
  the new dark bottom (about `#5e5e5e`, ~6:1) both clear 4.5:1. `hoursTextColor` already
  checks this; add a test that pins it for the untinted case in both themes.
- Update the expected values in `tests/freeFill.test.ts` and `tests/milkyDays.test.tsx`.
- Check with the visual-check skill: `?mock=1`, both themes, tint None, at 1280 px — free
  blocks still clearly visible against the blank busy time.

## Out of scope

- Tints, Glass (its untinted grey too), Daylight, and the busy-time look.
- A setting for how light the grey is.

## Shipped (2026-12-29)

B-117 shipped as planned, no deviations: light `#f8f8f8 → #ebebeb`, dark white at 39% → 26%,
`MILKY_SHADOW` unchanged. `tests/freeFill.test.ts` pins the untinted bottom colours (light
`#ebebeb`, dark `#5e5e5e`) and that the hours number keeps `#0a0a0a` / `#fafafa` at 4.5:1 or
better. `scripts/screenshots.cjs` gained `home-grey-1280-light` (tint None at 1280 px); with
`home-1280-dark` it shows the free blocks still stand out from blank busy time. Nothing remains.
