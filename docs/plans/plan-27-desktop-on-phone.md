# Plan 27: See the desktop layout on a phone

**Backlog items:** B-61
**Track:** feature (from a live interview, 2026-12-28)

## Goal

In the user's words: "Right now I can't handle UAT from my phone because I'm
forced to use the mobile layout. I'd like to be able to see the desktop site
from my phone."

UATs judge the desktop layout. The user opens them from a link in the phone's
browser, and what they are asked to judge isn't in the mobile layout. The
browser's own "Desktop site" option didn't help: it usually pretends to be about
980 px wide, and the desktop layout needs 1280 px.

This is a way to do UATs, not a new phone design. It doesn't change the product
vision (the phone is not "a shrunken canvas") or unfreeze the mobile layout: the
button is the only addition to it.

## Rules

1. **Mobile stays the default.** First visit on a phone 390 px wide, nothing
   stored -> mobile layout, with a "Desktop layout" button in the top corner.
2. **The button switches to the full desktop layout.** Tap "Desktop layout" -> the
   page is laid out 1280 px wide, `(min-width: 1280px)` matches, the whole width
   fits the screen, and pinch zoom works. The button now says "Mobile layout".
3. **The choice is remembered.** Desktop chosen, then a reload, turning the phone
   sideways, or opening another link the next day -> still desktop.
4. **Demo and real calendars share the choice.** Desktop chosen on `?mock=1`, then
   open `?mock=0` -> still desktop.
5. **You can go back.** Tap "Mobile layout" -> mobile layout, and still mobile
   after a reload.
6. **Computers are unchanged.** A mouse-driven browser, at 1600 px or in a narrow
   1000 px window -> no button, same layout as before. A stored desktop choice
   has no effect there.
7. **The browser's "Desktop site" option can't fail silently.** Desktop chosen but
   the page is still under 1280 px wide -> a short note says to turn off the
   browser's "Desktop site" option.

## Not included

- Making hover-only things work by touch. The user chose to leave this out, so
  hover steps in a UAT still need a computer.
- Bigger text or a redesign for small screens.
- Any other change to the mobile layout.

## Decided without asking

- The button sits with refresh and settings, on the canvas and in Settings. It is
  big enough to tap without zooming, even when the page is shrunk to fit (a phone
  held upright shows it at about 30%).
- The choice belongs to that browser, so it is not in the settings export.

## Approach

- Change the `viewport` meta tag from `width=device-width` to `width=1280`, with no
  fixed `initial-scale`, so the existing `xl:` classes and `useMediaQuery` checks
  follow by themselves. Don't fork the layout code.
- Apply a stored choice before the first render, as `initMockMode` does in
  `src/main.tsx`, so the mobile layout doesn't flash.
- Keep the choice under its own localStorage key, outside `Settings`: mock mode
  swaps the settings, and export copies them.
- Show the button by touch input and physical screen size, not by viewport width,
  because the width reads 1280 once desktop is on.
- jsdom has no real viewport: unit-test the stored choice, meta tag and button
  there, and check rules 1-3 with Playwright phone emulation (`isMobile`,
  `hasTouch`). Rule 7 can be tested by faking the width; only a real phone shows
  what its browser does.
