# Plan 33: A colour wheel for your own gradient and tint

## Goal

Feedback on the B-100 UAT (issue #142). All three cases were marked Good. The user wrote:

> Making my own gradient: works just fine but would prefer color wheel if possible. keep using
> shadcn thank you

Today the Morning, Midday and Evening colours of the Daylight gradient, and the tint's
"Custom color", are a native `<input type="color">` (`src/components/FreeTimeStyle.tsx`). What
that opens depends on the browser and OS, and it is not a wheel. The user wants a colour wheel,
in the same shadcn look as the rest of the app.

## B-116: Colour wheel for gradient and tint colours

- **Swatch, then wheel.** Each colour stays a small swatch button with its hex beside it, as now.
  Clicking it opens a shadcn `Popover` (`src/components/ui/popover.tsx`, already in the app) with:
  - a round wheel: hue goes around, saturation from grey in the centre to full at the edge, with
    a draggable handle on the current colour;
  - a brightness slider under it (dark to full), styled like the other shadcn controls;
  - a hex field (`Input`) that accepts `#rrggbb` or `rrggbb` and reverts on anything invalid.
- **Live.** Dragging the handle or slider updates the calendar and the gradient preview straight
  away, like the native input does now. Closing the popover (click outside or Esc) keeps the
  colour. No OK/Cancel buttons.
- **Keyboard.** The handle and slider are focusable; arrow keys move them (hue/saturation on the
  wheel, brightness on the slider). Each has an aria-label naming the stop, e.g. "Evening color".
- **Same values stored.** It still saves lowercase `#rrggbb`, so presets, Reset, the per-theme
  gradients, export/import and the 4.5:1 free-hours check keep working unchanged. A preset's
  colour opens the wheel at that colour (hex → HSV → hex round-trip must not drift a saved value
  that the user didn't touch).
- **Built in, no new package.** shadcn/ui has no colour picker, so this is one small component,
  `src/components/ui/color-wheel.tsx` (a conic-gradient disc plus pointer maths in
  `src/lib/colorMix.ts`, beside `hexToRgb`), styled with the shadcn tokens.
  Used by both the quick panel and Settings → Appearance, since they share `FreeTimeStyle`.
- Tests: pure tests for hex ↔ HSV and point ↔ hue/saturation; a mock DOM test that opens the
  Evening swatch, types a hex, and sees the stop and gradient change; Reset still restores the
  preset.

### Shipped (2026-12-29)

Built as planned: `ColorWheel` in `src/components/ui/color-wheel.tsx`, maths (`hexToHsv`,
`hsvToHex`, `wheelPoint`, `pointToHueSat`, `parseHex`) in `src/lib/colorMix.ts`. Red sits at the
top and hue runs clockwise. Small choices the plan left open:

- The swatch button carries the stop's name ("Evening color"); the controls inside add what they
  move: "Evening color: hue and saturation", "Evening color: brightness", "Evening color: hex".
- Keys: ←/→ turn the hue 5° and ↑/↓ change saturation 5% on the wheel; arrows, Home and End move
  the brightness slider. Shift makes each step three times bigger.
- The popover opens aligned to the swatch's right edge so it stays inside the side panel.
- The wheel keeps its own hue/saturation while open, so dragging brightness to black doesn't make
  the handle jump to red.
- Screenshots `color-wheel-*` show it open on Evening (both themes) and on Custom color.

Nothing remains for B-116.

## Out of scope

- Marker colours and the other colour fields that use `TokenField` keep their current picker.
  B-107 rebuilds that page and can reuse the wheel if it fits.
- Saved swatches / recent colours, alpha, colour names.
