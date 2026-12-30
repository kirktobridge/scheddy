# Plan: A badge-style chip behind the free-hours number

## Goal

Playtest feedback (Confusing or annoying), with a screenshot of a dark-theme Daylight day
showing "6h" on a dark box that hugs the text:

> I understand we need a dark background beneath the free hours display, but it's currently
> drawn like a box that's exactly the size of its text contents. Instead, we should use a
> consistent sized background, something that has the same design language used by the rest
> of the app, ideally a shadcn component or style.

## Where it comes from

In the Daylight finish, when no text colour reads on every part of the sky,
`FreeCalendar.tsx` sets `--milky-hours-bg-{light,dark}` to `CARD_HEX` (B-100), and
`.milky-hours` in `src/index.css` paints that as the span's background. The span is
`absolute bottom-0 left-1`, `text-[11px] leading-[13px]`, with no padding or rounding, so the
box is exactly the glyphs and sits flush on the bottom edge of the day.

## Approach

- When the chip shows, draw it in the shadcn Badge style (`src/components/ui/badge.tsx`):
  `rounded-md`, a hairline `border-border`, small horizontal padding, the card colour as
  today. Reuse `badgeVariants` or its classes rather than inventing a new look; keep the
  calendar's 11px number size so it still fits a day.
- **Consistent size:** every chip has the same width and height whatever the number, wide
  enough for the longest value `freeHours` can give (one decimal, e.g. "13.5h"), with the
  number centred. "6h" and "10.5h" chips are the same box.
- Lift it off the edges: a small inset from the bottom and left of the day (about 2px), so
  the rounded corners show instead of being cut off by the block.
- Only the chip case changes. When a plain text colour reads (Milky, Glass, Daylight skies
  where `daylightHoursColor` returns a colour) and when the number sits on a layer shade or the
  overlap (`bottomShade`, background `transparent`), keep today's bare number.
- Both themes.

## Tests

- Mock DOM test: with Daylight colours that need the chip, `[data-free-hours]` carries the
  chip classes (rounded, border, fixed width), the same on days with different hour counts.
- Without the chip (default Milky), the number has no border or chip classes.

## What shipped (2026-12-30)

- When a theme's Daylight sky needs the card chip, the number gets `milky-chip-light` /
  `milky-chip-dark`; `src/index.css` draws those in the Badge shape (`--radius-md`, 1px
  `--border`), 2.5rem wide with the number centred, 2px in from the bottom and left. Not on
  layer shades or the overlap, and never on Milky, Glass or a sky plain text reads on.
- **Deviation:** the chip is a CSS rule, not `badgeVariants` classes. A gradient can need the
  chip in one theme only, and the rule has to switch on per theme (`html:not(.dark)` /
  `.dark`), which classes on the span can't do cleanly. It copies the Badge's radius and
  border tokens, so it looks the same.
- The built-in presets all read with plain text, so the chip only shows on custom gradients.
- Tests: `tests/hoursChip.mock.test.tsx`. Screenshots: `hours-chip-1600-{light,dark}`.
- Nothing remains.

## Out of scope

- Changing when the chip is needed, or the Daylight colours themselves.
- The number's position (still bottom-left) and the hover/day-card text.
