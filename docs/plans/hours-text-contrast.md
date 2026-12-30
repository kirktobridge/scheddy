# Plan: Free-hours number without a chip, black or white per day

## Goal

UAT of B-120 (the badge-style chip behind the free-hours number). "The chip looks like the rest of
the app": Good. "The chip doesn't crowd the day": **Not right**, with this comment:

> Chip with number just feels too large. Maybe we drop the chip and just dynamically set the text
> color to black or white based on what would produce the optimal contrast against the colors
> beneath the text (which will change depending on what Appearance the user sets).
>
> Developers typically handle dynamic black-or-white text contrast using either WCAG relative
> luminance calculations in JavaScript or modern relative color syntax in pure CSS, but I'll leave
> it up to you to determine the proper way to implement this.

## Where it comes from

Under Daylight, `daylightHoursColor` (`src/lib/freeFill.ts`) picks one text colour per theme
that has to reach 4.5:1 on *every* backdrop the number could sit on, on any day: the sky from the
afternoon stop to the evening stop, plus its busy frost. On a custom gradient whose evening end
mixes a very light and a very dark colour, no colour does. `FreeCalendar.tsx` then gives every
number the card chip (`--milky-hours-bg-*`, and `milky-chip-{light,dark}` in `src/index.css`).

## Approach

- **Drop the chip.** Remove the `milky-chip-*` classes and their CSS rule, `--milky-hours-bg-*`,
  the `hoursChip` memo, and `CARD_HEX` if nothing else uses it. The number is always bare text
  in its current place (`bottom-0 left-1`, 11px).
- **Pick the colour per day, in JS (WCAG relative luminance).** Don't use CSS relative colour or
  `contrast-color()`: the background is a slice of a gradient plus frost, which CSS can't measure,
  and the WCAG helpers already exist (`contrastRatio` and `bestText` in `freeFill.ts`).
  - For each day, find what is under the number. The bottom of the day is either free (the
    evening end of the sky) or busy (its frost). The day's timeline already tells you which: use
    the same `segments.some(s => s.kind === 'free' && s.endFrac >= 0.999)` test that
    `bottomShade` uses.
  - Sample the colours in the strip the number covers (about the bottom 15% of the day; the sky
    stops sit at fixed fractions of the day, see `skyGradient`), for the free case or the busy
    case.
  - The text is **black or white**, whichever has the higher worst-case WCAG contrast over those
    samples. If theme text (`HOURS_TEXT`) already reaches 4.5:1 there, keep it, as today, so the
    built-in skies look unchanged. Never fall back to a chip, even when neither reaches 4.5:1.
  - Per theme, because the sky differs in light and dark: set two per-day CSS variables
    (`--milky-hours-light` and `--milky-hours-dark` in the number's `style`). The existing
    `.milky-hours` and `.dark .milky-hours` rules then switch it without re-rendering when the
    theme changes.
- Put the sampling in a pure function in `src/lib/freeFill.ts`, for example
  `daylightDayHoursColor(stops, theme, bottomFree: boolean)`.
- Unchanged: Milky and Glass, which already pick a readable colour for their one backdrop, and
  numbers on a layer shade or the overlap (`bottomShade`, `onAccentColor`).

## Tests

- Pure: with the B-120 test gradient (`#ffd76a, #cbe5fb, #ffffff, #000000`) in light, a day that
  is free to its end gets white text and a day that is busy at its end gets black. The default
  skies still return theme text.
- Mock DOM: replace `tests/hoursChip.mock.test.tsx`. With that gradient, no `[data-free-hours]`
  has a chip class, border or background, and numbers on free-ending and busy-ending days have
  different colours. Default Milky is unchanged.

## Out of scope

- The number's size, weight or position.
- The Daylight colours themselves, and the Milky and Glass text colours.

## Shipped (2026-12-30)

- `daylightDayBackdrops` and `daylightDayHoursColor(stops, theme, bottomFree)` in
  `src/lib/freeFill.ts` sample the bottom 15% of the day (`HOURS_STRIP`) of the sky or its
  frost and return theme text, else black or white; never null.
- `FreeCalendar.tsx` sets `--milky-hours-light/-dark` on each number that isn't on a layer
  shade, and marks it `data-on-sky="free|busy"`. The chip CSS, `--milky-hours-bg-*`, the
  `hoursChip` memo and `CARD_HEX` are gone.
- `daylightHoursColor` stays as the any-day check the presets are held to
  (`tests/daylightFinish.test.ts`); the calendar no longer calls it.
- Tests: `tests/hoursChip.mock.test.tsx` (kept its name, contents replaced). The DOM case
  renders `FreeCalendar` directly with one free-ending and one busy-ending day rather than the
  full mock app, so both cases are sure to be on screen. Screenshots renamed
  `hours-contrast-1600-{light,dark}`.
- Deviation: on a busy-ending light day of the test gradient the text is theme text
  (`#0a0a0a`, near-black) rather than pure `#000000`, because theme text already reaches 4.5:1
  there, which is the plan's own "keep theme text" rule.
- Nothing remains.
