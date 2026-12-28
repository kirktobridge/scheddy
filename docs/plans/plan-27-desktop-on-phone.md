# Plan 27: See the desktop layout on a phone

**Backlog items:** B-61, B-62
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

## Shipped (2026-12-28)

- `src/lib/layoutChoice.ts` holds the choice (`scheddy.layout` in localStorage,
  outside Settings and the export), decides who gets the button, and rewrites the
  viewport tag. `src/main.tsx` applies it before the first render.
- `src/components/LayoutSwitch.tsx` is the button, in `CornerControls` (so on the
  canvas and in Settings). A switch stores the choice and reloads the page, so the
  browser lays it out fresh at the new width.
- Who gets the button: a coarse pointer with no fine one, and a screen whose long
  side is under 1280 px. The long side keeps the answer the same when the phone
  turns sideways.
- Tap size: with the desktop layout on, the button was `44 × 1280 / short side`
  px tall (about 145 px on a 390 px phone). B-62 replaced this with a normal,
  chip-sized button (see below).
- Rule 7's check reads `(min-width: 1280px)`, not `innerWidth`, which can follow
  pinch zoom on iOS.
- Tests: `tests/layoutChoice.mock.test.tsx` covers rules 1-7 with a faked device.
  `scripts/screenshots.cjs` gains five `phone-*` shots in Playwright phone
  emulation that check the layout width and `(min-width: 1280px)`, plus a check
  that no computer shot shows the button. Phone shots also check that the page
  fits the screen: `visualViewport.width` is the layout width and the whole
  button is inside the visual viewport.
- The phone shots store a desktop choice before the first load, the way a phone
  that chose it earlier opens a link. Storing it on a page already shown at the
  phone layout and then reloading brought back that page's 100% zoom in Chromium
  (a reload keeps the old zoom), which left two shots zoomed in. Real phones
  don't reach that state, because the button changes the viewport before its own
  reload. So the viewport tag still has no fixed `initial-scale`. A fixed one
  would be wrong after turning sideways, because it would make the layout
  `screen width / scale` wide.

**Deviation:** in the emulated phone, Playwright's `click` couldn't hit the button
on the shrunk desktop page (its hit test landed on the parent), so phone shots use
`tap`. A real finger tap may behave differently, and only a real phone can show
that. UAT case 2 asks about it.

**Remains:** nothing planned. Browsers inside other apps (GitHub, mail) keep
their own storage, so the choice has to be made once in each of them.

## Follow-up: B-62, a normal-size button (UAT, 2026-12-28)

The UAT for B-61 (issue #82) passed on reading the desktop layout by pinch zoom
and on the choice sticking. Case 2 ("easy to hit, not so big it gets in the way")
was "Not right". In the user's words: "Works well but the button is huge! Make it
normal size pls." Their screenshots show "Mobile layout" as a box several times
taller than the rest of the header, both upright and sideways.

**Rule.** With the desktop layout on, the "Mobile layout" button is the size it
would be on a computer: the same height and text size as the "demo data" chip
beside it (`text-xs`, small padding), in the quiet slate style of the corner
controls. Upright it is small on the real screen, like everything else there; the
user pinch-zooms to use the desktop page anyway, and asked for normal size over a
big tap target.

**Decided without asking.**
- Drop the scaled size (`desktopTapSize` and the `size`-based inline styles) for
  the desktop layout; use plain Tailwind classes. If nothing else uses
  `desktopTapSize`, remove it and its test, and update the "Tap size" note above.
- The "Still narrow" note gets the same normal text size (`text-xs`).
- The "Desktop layout" button in the mobile layout stays as it is (about 44 px):
  it wasn't reported, and the mobile layout is frozen.
- No invisible enlarged hit area: it could swallow taps on the refresh and
  settings icons next to it.

**Check.** `tests/layoutChoice.mock.test.tsx`: with desktop on, the button has no
inline min-height or font-size scaling and uses the chip's size classes. The
`phone-*` Playwright shots still check that the whole button is on screen.

**Out of scope.** Moving the button, or any other change to how the phone shows
the desktop page.

### Shipped (2026-12-28)

- `LayoutSwitch` uses plain Tailwind classes. With the desktop layout on, the
  button is `rounded-full px-2 py-0.5 text-xs`, the "demo data" chip's size, in
  the quiet slate border style; the "Still narrow" note is `text-xs`.
  `desktopTapSize` and its test assertion are gone.
- The mobile layout's "Desktop layout" button keeps its old size, now as
  classes (`min-h-11 px-3 text-base`) instead of inline styles: 44 px tall,
  16 px text, 12 px side padding (was 13 px).
- Check: `tests/layoutChoice.mock.test.tsx` asserts no inline style and the
  chip size classes. The `phone-*` Playwright shots still pass, including the
  whole-button-on-screen check and the `tap` on "Mobile layout".

**Deviation:** none. **Remains:** nothing.
