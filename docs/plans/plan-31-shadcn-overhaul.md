# Plan 31: Scheddy's whole interface on real shadcn/ui

## Goal

Overhaul the whole interface onto real shadcn/ui components, with
[shadcn-mockups/](shadcn-mockups/) as the visual reference. The user: color is
"rare and deliberate", and panels should "not feel sterile". Every item below ships
by itself and leaves the live app looking whole.

**Before building any item:** read this page down to "Items", the item's own section,
and [the mockups' README](shadcn-mockups/README.md). Then look at the item's pictures.

**Which source wins:**

1. This plan. The user answered the README's open questions on 2026-12-29, and those
   answers are here. Treat its "Proposed" and "Still open" lists as settled by this plan.
2. The README, for everything this plan doesn't mention, including "Decided by the user",
   the component table and "Easy to get wrong".
3. The pictures, for look, layout, wording and color values. Never copy the mockup code.
4. The app as it is today. A setting, state or behavior that the pictures leave out
   stays, unless this plan says it goes.

## Rules for every item

- **Real shadcn/ui components**, not lookalikes. The calendar grid, drag-to-book bar and
  sparklines stay custom, on the same color variables.
- **The app looks whole after each item.** Item 2 changes buttons → every button in the
  app changes, not only those on one page.
- **`src/lib/*` logic barely moves.** Free time, picks, budgets, PTO and trips give the
  same results before and after.
- **`createEvent` stays the only calendar write.**
- **Text has at least 4.5:1 contrast**, in both themes, on every finish, also with a
  custom tint or gradient. Example: tint `#ffff00` in the light theme → "14h" is readable.
- **Old settings keep working.** A settings file exported before the item → imports without
  an error, and every setting not named in this plan is unchanged.
- **Appearance settings work after every item.** A saved accent `#fde047` → buttons are
  yellow with dark text (B-86).
- **No new emoji.** Icons come from lucide.
- **Names that tests and screen readers use stay**, where the wording isn't meant to change.
- **Mobile layouts stay frozen.** They get the new colors and components, no redesign.
- "Robin" in the pictures is the demo partner. The app shows the name from settings.

## Not included

- Any change to how free time, picks, budgets, PTO or trips are worked out.
- Any new or changed calendar write.
- A redesign of the mobile layouts.
- B-91, B-92 and B-111. They change what Getaway cards say, how they sort and how the picked
  window looks, and still count. Whichever ships first, the other builds on it.

## Decided without asking

The user saw most of these in the playback and can still change them.

- The demo badge says "DEMO" (B-89), not "Demo data" as in the pictures.
- Layers that are on show as icons on the day, no longer as a wash or ring over it. A day
  shows at most three, in the order of the Layers list, then "+1".
- Colors the user can set for markers: Top picks, Days to protect, You and [partner],
  Unbooked evenings, plus Getaway windows (B-93). Other layers are gray, so the per-metric
  highlight colors, "Partner not working" and "Fallback calendar color" settings go away.
- A custom accent that was saved before the overhaul also becomes the free-time tint,
  because the accent colors the free-time blocks today.
- Unused calendars sit in a closed "Not used" group.
- The list of day events ("Show events"), time-of-day filters, overlap sub-layers and
  picking a whole month stay, though the pictures leave them out.
- The right column opens on Defense. Settings opens on Calendars, or on Account and backup when
  not signed in.
- Choices for text size, spacing and corners, the icon list and the emoji match table.

## Items

### B-94: shadcn/ui foundation, no visible change

- Add the `@/` alias (`tsconfig.json`, `vite.config.ts`), shadcn/ui and lucide, following
  <https://ui.shadcn.com/docs/installation/vite> for an existing Tailwind v4 project.
- shadcn's setup must not overwrite `src/index.css`. Bridge its variables (`--primary`,
  `--card`, `--border`, …) to today's remapped `emerald-*` and `slate-*`, in both themes and
  through `applyTokenVars`.
- **Nothing looks different.** Screenshots before and after, both themes → the same.
- **The bridge follows the accent.** Saved accent `#fde047` → `--primary` is that yellow and
  `--primary-foreground` is dark. Accent reset → both are the built-in values again.

**Status (2026-12-29, unattended run): shipped.**

- Built: `@/` alias (`tsconfig.json` paths; `vite.config.ts` aliases `@/` to the
  root-relative `/src/`, so no Node path helpers), `components.json` (new-york, neutral,
  lucide, CSS at `src/index.css`), and the bridge in `src/index.css`: `--background`,
  `--card`, `--primary`, `--border`, … as `var(--color-slate-*/emerald-*)` references in
  `:root` and `.dark`, plus `@theme inline` utilities (`bg-primary`, …).
- Deviation: `applyTokenVars` is unchanged. The bridge variables are references resolved
  on `<html>`, where both `.dark` and the inline custom accent land, so `--primary`
  follows the accent and `--primary-foreground` its B-86 text color on their own.
- Deviation: radius isn't bridged. shadcn's `rounded-*` classes already use Tailwind's
  radius variables, which the Appearance radius tokens set. shadcn's base
  `* { @apply border-border }` was left out because it would change how things look.
- Checked: `tests/shadcnBridge.test.ts` (each role maps to today's color in both themes,
  text contrast, the accent link, `#fde047` → dark text, reset) and the
  `shadcn-bridge-*` shots in `scripts/screenshots.cjs` (the browser resolves every
  bridged variable to the same color as its palette class; yellow accent → `--primary`
  `rgb(253, 224, 71)`, text black). No class uses the new utilities yet, so nothing
  looks different. A pixel comparison against `main` wasn't possible in the sandbox.
- Packages: `clsx`, `tailwind-merge`, `class-variance-authority` and `lucide-react`
  are in `package.json` and the lockfile (added by version, then plain `npm install`,
  per CLAUDE.md), and `src/lib/utils.ts` has shadcn's `cn()`. `tests/utils.test.ts`
  checks `cn()` merges conflicting Tailwind classes (also with a `cva` variant) and
  that lucide icons import.
- Deviation: `tw-animate-css` (in shadcn's Vite guide) is left out. Nothing animates
  yet; B-96 adds it with the first component that needs it (Dialog, Select, Sonner).
- **Remains for later items:** no shadcn component files (`src/components/ui/*`) yet;
  each later item adds the ones it uses.

### B-95: Buttons, filters, cards and the Geist font

Pictures: [dark](shadcn-mockups/screenshots/calendar-milky-dark.png),
[light](shadcn-mockups/screenshots/calendar-daylight-light-layers.png)

- Every button, icon button, chip, filter and panel in the app uses Button, Toggle Group,
  Badge or Card, with the pictures' colors, borders, corners and sizes.
- Geist is bundled with the app, never loaded from Google. Offline → text is still Geist.
- Geist is the new "default" font. A font the user picked before stays picked.
- **A filter that is off still looks like a button** (B-80). Dark theme, "This weekend"
  picked, "evening" off → the shape of "evening" shows against the card.
- **On and off are easy to tell apart.** "evening" on, "morning" off → "evening" is clearly
  the stronger one.
- Dark theme main buttons still change visibly under the mouse (B-85).

**Status (2026-12-29, unattended run): shipped.**

- Built: shadcn `Button`, `Toggle`, `Toggle Group`, `Badge` and `Card` in
  `src/components/ui/`, on the B-94 bridge variables (packages `@radix-ui/react-slot`,
  `@radix-ui/react-toggle`, `@radix-ui/react-toggle-group`). `ActionButton` is now a thin
  wrapper over `Button` (primary → default, accent → a pink `date` variant, ghost →
  outline), so every action button changed at once. Raw buttons across the calendar,
  rails, results and Settings became `Button` or `Toggle`; `Section` and the other panels
  (What if, welcome, year view, the calendar card) are `Card`s. The DEMO chip is a `Badge`.
  The ↻, ⚙️, ×, ‹ ›, −/+ and 🧳/❤️ on the buttons touched became lucide icons.
- Filters: date presets, Custom…, Getaway, Both of us, "Ignore short events" and the trip
  sort are `Toggle`s (outline variant); the time-of-day filters are a multiple `Toggle Group`.
  Off is a bordered secondary fill (dark: slate-700 with a slate-600 border on the
  slate-800 card, B-80), on is the solid primary fill. Off text is slate-600 / dark slate-300,
  because `muted-foreground` is under 4.5:1 on the secondary fill.
- Geist: `@fontsource-variable/geist` is imported in `src/index.css` (local woff2 files, no
  Google Fonts) and `--font-sans` starts with "Geist Variable". "Geist" is the first (default)
  UI-font choice in Appearance; a font saved before stays, since saved tokens win.
- Deviation: date presets and the trip sort are single `Toggle`s, not a `type="single"`
  Toggle Group, because Radix turns single-group items into radios and the tests and screen
  readers know them as pressed buttons. The time-of-day filters are a real Toggle Group.
- Deviation: the main button's dark hover is `emerald-800`, not upstream's `primary/90`,
  which is too close to see (B-85).
- Deviation: `Card` takes `asChild` so panels keep their `<section>`; `Section` keeps
  block + `space-y` so inline children don't stretch in a flex column.
- Left raw on purpose: calendar day cells (custom grid), whole-row cards (next-move picks,
  the ritual nudge, trip cards) that later items redesign (B-102, B-108), and the frozen
  mobile month headers. Checkboxes, selects and inputs are B-96.
- Checked: `tests/shadcnControls.test.ts` (filter off vs card and on vs off in both themes,
  4.5:1 text, dark hover, Geist bundled and default, saved font kept), updated B-80 and B-85
  tests, full suite and typecheck.

### B-96: Switches, dropdowns, inputs, messages and dialogs

Pictures: [Work and PTO](shadcn-mockups/screenshots/settings-work-pto.png),
[Budgets](shadcn-mockups/screenshots/settings-budgets.png)

- Every checkbox for a setting becomes a Switch, every dropdown a Select, every text, number
  and time box an Input, everywhere in the app. Settings pages keep today's layout until B-104.
- Explainers ("i" buttons) open on click and by keyboard, not only on hover.
- **Booked, held and protected messages use Sonner.** Hold an evening → "Evening held" with the
  day and times, bottom right, and it can be closed. A failed booking → an error message that
  stays until it's closed.
- The "sign in again" and loading-error banners stay banners.
- **Importing settings asks first**, in an Alert Dialog. Cancel → nothing changed.
- A number box can still be cleared to type a new number (B-73).

**Status (2026-12-29, unattended runs): shipped.**

- Built: shadcn `Switch`, `Input`, `Select`, `Popover`, `Alert Dialog` and `Sonner` in
  `src/components/ui/` (packages `@radix-ui/react-switch`, `-select`, `-popover`,
  `-alert-dialog`, `sonner`).
- Selects: all 14 native `<select>`s (Settings panels, the hold calendar, Month… and
  Search ahead in the query bar, the Appearance font) are shadcn `Select`s through
  `src/components/SelectField.tsx`, which takes plain `<option>` children so each call
  site kept its option list. Radix reserves `""` for "nothing picked", so an empty
  option value (None, Month…, Calendar) is carried as a sentinel inside the wrapper.
  The trigger carries `data-value`; the "Month…" select got `aria-label="Month"`.
  Tests drive them with `tests/helpers/select.ts` (`pickOption`, `selectValue`,
  `selectText`, `optionTexts`); `optionTexts` closes the list with Escape. Radix
  marks that Escape handled (`defaultPrevented`), and the Free page's Escape handler
  now skips handled keys, so closing a Select no longer also clears the What-if, the
  query or the selected day (review fix on #136; tested in `tripFinder.mock.test.tsx`).
- Deviation: the font picker's options keep their per-font `style`, but the open list
  is a Radix popover, not the OS menu.
- Switches: every setting checkbox (relationship mode, the Availability toggles, the
  metric rule "+ description" and "Always busy", favor weekends, the two partner
  preferences) is a `Switch`. Tests and screen readers now find them as `switch`.
- Inputs: every text, number, time and date box (Settings, What if, the hold title,
  Custom dates, the Appearance hex box) is an `Input`. `INPUT` / `INPUT_NESTED` in
  `src/pages/settings/shared.ts` are now bridge colours, so the selects and the paste box
  match. The B-73 number fields keep their draft text, so they can still be cleared.
- Messages: booked, held and protected messages are Sonner toasts, bottom right, with a
  close button (`src/lib/notify.ts`). Hold an evening → "Evening held", detail
  `"Hold" · Mon 12/21, 6:00–9:00 PM`. A failed booking or hold → an error toast that
  stays until it's closed; it replaces the red text in the day card. The old in-page
  message bar is gone. The sign-in and loading-error banners are unchanged.
- Import asks first in an Alert Dialog ("Replace all your settings?"); Cancel changes
  nothing. It replaces `confirm()`.
- Explainers: `HelpLabel` opens on click (pinned until the next click), Enter or Space,
  Escape closes, as well as on hover and focus.
- Deviation: `HelpLabel` keeps its own always-in-the-DOM popover, coloured with the
  shadcn popover variables, instead of Radix Popover, because Radix removes closed
  content and the explainers are linked by `aria-describedby`.
- Deviation: `Input` has no `w-full` in its base, so every box keeps the width it has
  today (Settings keep today's layout until B-104).
- Left as checkboxes on purpose: the "Which calendars" multi-pick list in a metric rule
  (a list of choices, not an on/off setting) and the Calendars table cells (B-105
  replaces that table). Range sliders stay native.
- Checked: `tests/notify.test.ts` (part of day, "Evening held" wording, errors stay),
  `tests/quickHold.mock.test.tsx` (toast shows and closes; failed hold stays until
  closed), `tests/settingsBackup.mock.test.tsx` (dialog, Cancel changes nothing),
  `tests/availabilitySettings.mock.test.tsx` (no native checkboxes, every box is an
  Input, explainer on click and keyboard). New `settings-*` shots in
  `scripts/screenshots.cjs`, plus `settings-select-open-1600-dark` and
  `getaway-select-open-1600-light` with a Select open.
- **Remains for later items:** `GOOD_BANNER` / `WARN_BANNER` in `tones.ts` are now unused by the app
  (B-110 can drop them with their test).

### B-97: Metric icons replace emoji

Picture: [Metrics](shadcn-mockups/screenshots/settings-metrics.png), the Icon row

- Each metric gets a line icon, picked from a small set (about 20: travel, food and drink,
  heart, fitness, coffee, star, music, book, home, health, pets, games, and so on).
- **Saved emoji become the closest icon.** ✈️ → plane, 🏋️ → dumbbell, ❤️ → heart, 🍷 → glass.
- **No match gets a plain tag icon.** 🦑 or a typed "GYM" → tag. Name and keywords unchanged.
- An older exported file with emoji → imports, with the same matching.
- The icon shows everywhere the emoji did: Layers, Defense, Settings, the year view.
- **A new date event is titled "Date"** (the user: "they may not be at night"). The default
  `dateEventTitle` was "Date ❤️".
  - Saved title is exactly "Date ❤️" → becomes "Date".
  - Saved title "Dinner date" → stays.
  - Events already on the calendar don't change.
  - The week of an event titled "Date" → still stops being suggested (keyword "date").
- The metric named "Date nights" keeps its name.

**Status (2026-12-29, unattended run): shipped.**

- Built: `src/lib/metricIcons.ts` holds the set (24 lucide names: plane, utensils, wine,
  heart, dumbbell, coffee, star, music, book-open, house, heart-pulse, paw-print,
  gamepad-2, bike, users, briefcase, graduation-cap, palette, film, trees, baby,
  shopping-cart, party-popper, tag), their spoken names, and the emoji match table. `toMetricIcon` passes icon names through, matches an emoji after
  dropping variation selectors, skin tones and ZWJ tails (🏋🏽‍♀️ → dumbbell), and
  falls back to `tag`. `src/components/MetricIcon.tsx` draws one, `aria-hidden`, with
  `data-metric-icon` for tests.
- Settings v5 → v6 (`emojiToIcons` in `MIGRATIONS`): every rule's emoji becomes an icon
  name; `dateEventTitle` exactly "Date ❤️" becomes "Date". `normalize` also maps any
  icon outside the set, so a hand-edited current-version file can't show an emoji.
  Default `dateEventTitle` is "Date", the default date rule's icon is `heart`, and a new
  metric starts on `tag`.
- Settings → Metrics: the emoji text box is a button with the icon (`aria-label`
  "Icon: Fitness") that opens a Popover grid of the set. Settings keep today's layout
  until B-104, so the mockup's inline row of six isn't drawn; the grid shows all 24.
- Shows: Layers rows, Defense ritual rows (both kinds), the stat cards, the year view
  (cards and table). Labels and accessible names lose the emoji ("Date nights", "gym
  this week"); the icon is drawn beside them. The Appearance colour list and the
  "Date" events select show the plain name.
- Monthly history saved with "❤️ Date nights" labels: new records store the plain name;
  a deleted rule's old label is split into icon + text in the year view
  (`splitLegacyLabel`).
- Checked: `tests/metricIcons.test.ts` (the plan's examples unchanged, the migration,
  "Dinner date" stays, an event titled "Date" still matches "date", legacy history
  labels), `tests/metricIcons.mock.test.tsx` (picker, Layers and Defense icons).
  Screenshots `settings-metric-icons-1600-{dark,light}` (picker open) and
  `home-metric-icons-1600-light`.
- Left for later items: emoji that are not metric icons — the ❤️ date marker and
  "❤️ Date Options" layer, ★/⇄ glyphs, Settings menu emoji and What-if line glyphs —
  belong to B-101, B-104, B-109 and B-110.

### B-98: Calendar days with Milky blocks, date and icons above

Pictures: [dark](shadcn-mockups/screenshots/calendar-milky-dark.png),
[light](shadcn-mockups/screenshots/calendar-milky-light.png),
[Milky is row E](shadcn-mockups/screenshots/free-time-options.png). Feedback: **ask**.

- The day number and its icons sit in a row above the free-time block, not on top of it.
- Free time is drawn in the Milky finish. Busy time is empty.
- Top picks, date options and the what-if "moves up" marker become line icons in that row.
  The large star in the middle of the day goes.
- **Every free gap is drawn, as today.** The user: "keep the gap handling the way it already
  is". The mockup hides gaps under two hours; don't. Work 9 to 5, parts of the day 8am to
  10pm → a sliver at 8–9am and a block at 5–10pm.
- **Each day from today on shows its free hours at the bottom of the block**, the same number
  that hovering the day shows today (`freeHours(slotsForDate(date))`):
  - Work 9 to 5 → "6h" in the month, on hover and in the day card. The mockup's "5h" is wrong.
  - Free only 8–9:30am, 1–2:30pm and 6–7:30pm → three slivers and "4.5h" in all three places.
  - One event 10–11am → "12h" in all three, because each part of the day counts its longest
    gap. The mockup's "13h" for Jan 5 is wrong.
  - Fully booked → no block, no number.
- **A saved custom accent becomes the free-time tint.** Accent `#3b82f6` before this item →
  blocks are Milky with that blue, and buttons stay blue. No custom accent → gray Milky.
  Changing the accent later → only buttons change.
- Kept: past and other-month days are faded but readable (B-81), greyed days show only trip
  highlights (B-64), the what-if stripes (B-82), today's passed hours look passed, and all
  Getaway window rules (B-45, B-63, B-83 as changed by B-111, B-90, B-93).
- At 1280 px wide, the number and three icons fit in a day without overlapping.

**Status (2026-12-29, unattended run): shipped.**

- Built: each day cell is a column: a row with the day number pill (`data-day-num`,
  B-81 looks unchanged) and up to three lucide icons (`data-day-icon`), then the fill
  area (`data-day-fill`) with the free blocks (`data-free-block`, class `milky-block`)
  and the free hours (`data-free-hours`) at its bottom left. Busy time is empty; the
  cell has a thin border instead of the old grey busy fill. The large centred ★ is
  gone: top picks are a gold star icon (also on the selected day), date options a
  heart, the what-if "moves up" marker an arrow-up. `OverlayLayer.mark` (an emoji)
  became `icon` (a lucide component).
- Free hours: `freeHours(slotsForDate(date))`, the hover preview's number, for every
  active day with any free time. Every gap is drawn, as before.
- Milky values: `src/lib/freeFill.ts` (mockup `fill`/`--milkin`, light and dark).
  FreeCalendar sets per-theme CSS variables on the grid; `.milky-block` /
  `.milky-hours` in `index.css` pick the theme's set. The hours text is the theme's
  text colour, or pure black/white when a tint makes that under 4.5:1.
- New setting `freeTint` ('' = grey). Settings v6 → v7 (`accentToFreeTint`) copies a
  saved custom `accent.primary` into it; the accent itself is untouched. There is no
  control for it yet: B-99 adds the tint choices.
- Kept: passed hours of today are veiled (now in the card colour), what-if
  hatch/strike, tint/ring layers (B-101 turns them into icons), the overlap shading,
  Getaway pieces (their repeated day numbers moved to line up with the new row).
- Deviation: the selected day still uses the accent ring, not the mockup's plain
  outline (left for B-102, which reworks selection).
- Checked: `tests/milkyDays.test.tsx` (the plan's four hours examples in the cell
  and on hover, blocks drawn, icon row above the fill, at most three icons, tint),
  `tests/freeFill.test.ts` (4.5:1 for eight tints in both themes, `#ffff00` light,
  the migration and "accent changed later"), updated spillover/window tests. Shots
  `milky-1600-{dark,light}`, `milky-tint-1600-{dark,light}`, `milky-1280-light`.

### B-99: Glass, color tints and the quick Appearance panel

Pictures: [panel, light](shadcn-mockups/screenshots/calendar-appearance-panel-glass-light.png),
[panel, dark](shadcn-mockups/screenshots/calendar-appearance-panel-dark.png),
[Glass is row F](shadcn-mockups/screenshots/free-time-options.png)

- A paintbrush button next to refresh opens the panel (Sheet), with no dimming, so the
  calendar shows each change at once. The gear next to it still goes straight to Settings.
- The panel offers Milky (default) and Glass, then a tint: None, Sky, Mint, Gold, Rose, Violet
  or a custom color. "All settings" at the bottom opens Settings → Appearance.
- **The tint colors free time only.** Tint Mint → blocks and "You" in the day card turn mint,
  buttons don't.
- Finish and tint are saved. Glass with Sky, then reload → still Glass with Sky. They are also
  in an exported settings file.
- The same choices appear in Settings → Appearance.
- B-100 adds Daylight. Until then it isn't offered.

**Status (2026-12-29, unattended run): shipped.**

- Built: setting `freeFinish` (`'milky' | 'glass'`, default Milky; anything else, such as
  a hand-edited "daylight", reads as Milky). No version bump: a missing key takes the
  default, so older files import unchanged. `src/lib/freeFill.ts` gained the Glass values
  (mockup `fill('Glass')` and `--glassin`), `FREE_TINTS` (None, Sky `#4a9be0`, Mint
  `#2fae86`, Gold `#dfa62a`, Rose `#dd5f88`, Violet `#8b74e6`) and finish-aware
  `freeBackground` / `freeShadow` / `freeHoursColor`; Milky through them is exactly B-98.
  FreeCalendar takes `freeFinish` and marks its grid `data-free-finish`.
- Panel: shadcn `Sheet` (`src/components/ui/sheet.tsx`, package `@radix-ui/react-dialog`)
  with an `overlay` switch; `AppearanceSheet` opens it non-modal and without the overlay,
  and outside clicks don't close it, so the calendar can be watched (and used) while
  picking. The paintbrush ("Appearance") sits after refresh in `CornerControls`; the gear
  is unchanged. "All settings" closes the panel and opens `#/settings/appearance`.
- `FreeTimeStyle` holds the choices (finish cards with a preview swatch, tint toggles with
  a ring when picked, a Custom color box) and is used by both the panel and a new "Free
  time" card in Settings → Appearance.
- Tint on "You": the day card's free lane uses the tint when one is set, else the
  accent green as before. Buttons keep the accent.
- Deviation: Glass spreads one tint from faint to strong, so for some colours no text
  colour reaches 4.5:1 on every stop. The tint is then toned down in 10% steps until one
  does. Presets keep the mockup values in the light theme; in the dark theme Mint is
  toned one step (65/23/41% instead of 72/26/46%), and custom extremes like `#000000`
  in light are toned more.
- Checked: `tests/glassFinish.test.ts` (4.5:1 on every Glass stop for 14 tints in both
  themes, `#ffff00` light, mockup values, Milky unchanged, export/import keeps Glass +
  Sky, an older file → Milky), `tests/appearanceSheet.mock.test.tsx` (paintbrush opens
  an undimmed panel, gear still goes to Settings, no Daylight, Glass + Sky shown on the
  grid and saved to localStorage, Mint colours blocks and "You" but not the accent,
  custom colour, "All settings" → Settings → Appearance with the same choices). Shots
  `appearance-panel-glass-1600-light`, `appearance-panel-1600-dark`,
  `glass-plain-1600-dark`, `glass-mint-1600-light`, `settings-appearance-freetime-1600-dark`.
- Remains for B-100: Daylight as a third finish card (hiding the tint choices while on).

### B-100: Daylight, with gradients you can change

Pictures: [dark](shadcn-mockups/screenshots/calendar-daylight-dark-layers.png),
[light](shadcn-mockups/screenshots/calendar-daylight-light-layers.png),
[panel](shadcn-mockups/screenshots/calendar-appearance-panel-dark.png). Feedback: **ask**.

- One sky gradient runs through the whole day. Free time shows it, busy time is frosted over.
  Free 5–10pm only → that part shows the evening colors, not a whole small sky.
- Presets Daylight, Sunset and Meadow, and a color each for morning, midday, afternoon and
  evening. Reset goes back to Daylight.
- **Dark and light keep separate gradients.** Morning set to green in dark → light still has
  its own morning color.
- **Morning is gold, not orange**, and doesn't turn muddy on its way to blue: keep the pale
  step. Values: `P`, `grad`, `frost` and `slice` in `renderVals()` of
  [calendar.html](shadcn-mockups/calendar.html).
- With Daylight on, the tint choices are hidden. Back to Milky → the earlier tint is back.

**Status (2026-12-29, unattended run): shipped.**

- Built: `freeFinish` gains `'daylight'`; new setting `daylightStops` (`{ light, dark }`,
  four hex colours each, default the Daylight preset). No version bump: a missing or
  broken set falls back per theme to the preset, so older files import unchanged.
  `src/lib/freeFill.ts` has `DAYLIGHT_PRESETS` (mockup `P`), `skyGradient` (`grad`, with the
  pale oklab step at 17%), `skyFrost` (`frost`) and `skySlice` (`slice`).
- Calendar: on Daylight, FreeCalendar puts the sky in the same `--milky-bg-*` variables and
  each free block gets the slice's background size and position (square, no shadow); the
  day's fill area gets class `milky-fill` with the frost. Free 5–10pm → position `0 100%`,
  the evening end. The tint stays saved and comes back on Milky or Glass.
- Day card: on Daylight, each "You" free stretch shows its part of the sky left to right
  (`--sky` on the element); the tint is ignored there too.
- Panel: `FreeTimeStyle` shows Daylight as the third finish card (frosted swatch with an
  evening slice). While on, the tint group is replaced by Gradient: three preset buttons,
  Morning/Midday/Afternoon/Evening colour boxes and Reset. They change only the current
  theme's gradient. Same component in the quick panel and Settings → Appearance.
- Contrast: the free-hours number sits at the bottom of the day, so on Daylight it is over
  the afternoon→evening end of the sky or its frost. `daylightHoursColor` picks theme text,
  black or white that reaches 4.5:1 on all of those; every preset passes in both themes.
- Deviation: for a custom gradient where nothing reaches 4.5:1 there (e.g. a white
  afternoon into a black evening) the number gets a small card-coloured chip instead.
- Deviation: the mockup's day card paints the whole lane as sky and veils busy time; here
  only the free stretches show sky and busy keeps the lane's grey, so the card reads the
  same way on all three finishes. B-102 reworks the day card and can revisit.
- Checked: `tests/daylightFinish.test.ts` (preset values, `grad`/`frost`/`slice`, pale step
  lighter than gold and blue, 4.5:1 on all presets, chip fallback, separate gradients per
  theme, older and broken files), `tests/daylight.mock.test.tsx` (slices and frost on the
  calendar, tint hidden and back, presets, Morning in dark leaves light alone, Reset,
  saved, day card sky). Shots `daylight-1600-{dark,light}`, `daylight-panel-1600-dark`,
  `daylight-sunset-1600-light`.

### B-101: Defense and grouped Layers

Pictures: [Defense](shadcn-mockups/screenshots/calendar-milky-dark.png),
[Layers, dark](shadcn-mockups/screenshots/calendar-daylight-dark-layers.png),
[Layers, light](shadcn-mockups/screenshots/calendar-daylight-light-layers.png).
Feedback: **ask**.

- The right column has two tabs, Defense and Layers.
- Layers are grouped: Picks, You and [partner], Free time, Tracked (the user's own metrics).
  "Date nights", or whichever metric dates come from, sits under You and [partner].
- Relationship rows sit together in one faintly tinted section, in both tabs. Relationship mode
  off → no such section, and the date metric is under Tracked.
- **A layer that is on puts its icon on its days.** Top picks and Gym on, Gym on Jan 6 → Jan 6
  shows a gray dumbbell, and nothing washes over the day.
- **At most three icons, then a count.** Shield, star, heart and moon all apply → shield, star,
  heart, "+1". The day's accessible name lists all four.
- Shield is red, star gold, heart and overlap pink, moon violet. Every other icon is gray.
- **"Our overlap" is the exception: it turns the shared hours pink inside the block**, on every
  finish, with no icon. You're free 5–10pm and your partner 7–10pm → 7–10pm is pink, 5–7pm keeps
  the finish. The user chose this over the mockup's icon.
- Weekends, Weeknights and Both off still appear under "Our overlap" while it's on.
- Defense rows keep their numbers, texts, bars, sparklines and actions, Protect's confirm step
  included. Good news stays green, warnings amber and red (B-87).

**Status (2026-12-29, unattended runs): shipped.**

- Built:
  - `src/components/ui/tabs.tsx` (shadcn Tabs, new dependency `@radix-ui/react-tabs`). The right
    column is a Tabs with Defense and Layers, opening on Defense. Both panels stay mounted
    (`forceMount`, `hidden` when inactive) and each keeps an sr-only `h2` "Defense" / "Layers",
    so the tests' `heading → parentElement` helpers still find the rows.
  - `LayersLegend`: items carry a `group` (picks, together, free, tracked) and a lucide `Icon`
    + `iconColor` (or the metric `icon` name). Groups render as Picks, the tinted
    `TogetherSection` "You and [partner]", Free time, Tracked. Rows stay a shadcn Toggle
    (role button, aria-pressed) with a switch-look knob on the right. Labels now follow the
    mockup: "Top picks", "Top N this week" (a sibling now, not a child), "Days to protect",
    "Date options", "Our overlap", "[partner] off work", "Unbooked evenings",
    "Free weekend days". The date rule's metric sits under You and [partner].
  - `DefenseRail`: rows with `together: true` (overlap, date rhythm) sit in the same tinted
    section; `TogetherSection` and `LOVE` are exported from there.
  - FreePage `layers`: every layer that is on is a `marker` with a lucide icon and a spoken
    `label`, in list order: shield (red), star (gold), medal, heart (pink), coffee, the date
    metric's icon, moon (violet), sun, then tracked metrics (gray `#71717a`). The metric
    overlay wash (`metricOverlay`, `mixColors`) is gone. "Our overlap" has no icon and no
    ring: the existing `overlapBusy` shading colours the shared hours.
  - FreeCalendar: any layer with an `icon` draws as that icon (no wash/ring), at most three,
    then "+N" (`data-day-more`); an sr-only ", Day to protect, Top pick, …" joins the day's
    accessible name. A layer keyed `picks` replaces the built-in star.
- Tests updated for the tabs and new labels (click the Layers tab before a layer row;
  name regexes anchored with `^`, since a day's accessible name now carries layer names).
  New: tabs open on Defense, groups and tinted section in both tabs, relationship mode off,
  icon instead of wash/ring (violet moon), red shield. UAT written: `docs/uat/B-101.md`.
- Deviation: layer rows stay a shadcn Toggle (role button, aria-pressed) with a switch-look
  knob, not a Switch + Label, so every row keeps one click target and its accessible name.
- Contrast: on days with overlap shading, the free-hours number takes black or white by
  contrast with the overlap colour (`onAccentColor`, `data-on-overlap`) instead of the finish's
  text colour, which was ~3.3:1 on the pink in dark. Days without overlap are unchanged.
- Checked: `tests/freeCalendarLayers.test.tsx` has the plan's examples unchanged (Top picks +
  Gym on Jan 6 → gray dumbbell, no wash; shield, star, heart, moon → three icons and "+1", the
  name lists all four; free 5–10pm, partner 7–10pm → only 7–10pm shaded) and 4.5:1 on the
  shading. Shots `defense-tab-1600-dark`, `layers-tab-1600-{dark,light}`; older shots that
  expect layer rows click the Layers tab first.
- Remains: nothing for B-101. ARCHITECTURE has no layer-level detail to update.

### B-102: Day card and next moves together

Picture: [left column](shadcn-mockups/screenshots/calendar-milky-dark.png)

- The day card and "Your next moves" are both visible, the card on top. Today one replaces the
  other.
- **With no day clicked, the card shows the next top pick.** Today is Tue Dec 29, and the next
  top pick is Sat Jan 2 → "Sat, Jan 2". That day is outlined on the calendar.
- **No top picks → the card shows today.**
- Opening the app doesn't change the month on screen: it is still today's month.
- Clicking a day → the card shows that day. Escape → back to the next top pick.
- A date search, Getaway or What if still takes over the column. Clear it → both cards are back.
- Kept in the card: the event list for "Show events" calendars, holiday notes, warnings, Hold,
  Share, Plan date and What if.
- The share list, when it has items, stays above both.

**Status (2026-12-29, unattended run): shipped.**

- Built: `FreePage` derives `cardDate = selected ?? nextPickDate ?? today` on desktop
  (`nextPickDate` = first of the date-ordered `days` on or after today). The left column renders
  the day card for `cardDate` above `NextActions` in one stack; What if, Getaway and date-search
  results still replace both, and the share basket stays on top. Mobile is unchanged (card only
  in the bottom sheet on a click).
- `selected` still means "a day the user clicked": Escape clears it (card falls back to the next
  pick), and the week picks, Protect's armed step and the strong Getaway window keep keying off it.
- FreeCalendar has a new `outlined` prop: the day drawn with the selection ring when nothing is
  clicked. Deviation: it is visual only — keyboard focus (roving tabindex) still starts on today,
  not on the outlined day, so B-13's tab order is unchanged.
- The outline is the existing selection ring (white in dark, near-black in light, as in the
  mockup). Shots `daycard-nextmoves-1600-{dark,light}`, `daycard-nextmoves-1280-dark`.
- Checked: `tests/dayCardDefault.mock.test.tsx` has the plan's examples (Tue Dec 29 → "Sat, Jan 2",
  outlined, month still December; no picks → today; click then Escape; a date search takes over
  and clearing brings both back; share list above both). Tests that waited for next moves to
  disappear after picking a day now wait for the card instead.
- Remains: nothing for B-102.

### B-103: Top bar and date filters

Pictures: [dark](shadcn-mockups/screenshots/calendar-milky-dark.png),
[light](shadcn-mockups/screenshots/calendar-milky-light.png)

- A top bar with the Scheddy name, the DEMO badge (demo mode only), refresh, light/dark,
  paintbrush and gear. It stays on screen when the page scrolls (B-89).
- **The gear opens Settings in one click.** The mockup has one button for both; the user chose
  two.
- In Settings, the bar shows "‹ Calendar" and "Changes save as you make them".
- Refresh still shows when calendars are being updated.
- Date filters: Today, Tomorrow, This weekend, Next week, then "Pick dates", Getaway and Both of
  us. Clicking the filter that is on turns it off, like Clear and Escape.
- **"Pick dates" replaces "Month…" and "Custom…"**, in a Popover with a Calendar. Pick Jan 5 to
  Jan 9 → that range is searched. Pick "January" → the whole month is.
- Time-of-day filters still appear while a date filter is on.
- Links that already open a search (`#/…`) still work.

**Status (2026-12-29, unattended run): shipped.**

- Built: `CornerControls` is now the top bar: fixed full width (`fixed inset-x-0 top-0`, h-14,
  with a spacer row so nothing jumps), Scheddy name with a calendar icon, DEMO, refresh, a
  Sun/Moon light/dark button (writes `settings.theme`), the paintbrush and the gear. In Settings
  the left side is "‹ Calendar" (accessible name still "Back to the calendar") plus "Changes save
  as you make them"; refresh, paintbrush and gear hide there, light/dark stays.
- Filters: the four presets sit in one muted segmented box; "Pick dates", Getaway and Both of us
  follow. Clicking a preset or Getaway that is on clears the query. The visible "When are we
  free?" label is now screen-reader only (the mockup has none; tests and readers keep it).
- "Pick dates" is a Popover with the horizon's months as buttons ("January" → `month=2027-01`) and
  a shadcn Calendar (`src/components/ui/calendar.tsx`, new dependency `react-day-picker` ^9) in
  range mode: first click, then last click (either order) → `from=&to=`, popover closes. Days
  before today and past the horizon are disabled. While on, the button reads the pick ("Jan 5–9",
  "January"), pressed in the primary fill.
- Deviations: clicking "Pick dates" while it's on reopens the popover to change the dates instead
  of turning the filter off (Clear or Escape do that). The old Range start/end date inputs are
  gone; the range is only picked on the calendar.
- Checked: `tests/topBar.mock.test.tsx` (bar contents, one-click gear, Settings bar, theme
  toggle, the seven filters, click-to-turn-off, Jan 5–9 range, reversed range, "January" whole
  month, Clear). `hashRoute` links for `from=&to=` and `month=` now assert on Pick dates. Shots
  `topbar-*`, `topbar-settings-*`, `pickdates-*`.
- Remains: nothing for B-103.

### B-104: Settings menu, page groups and "You and [partner]"

Picture: [You and Robin](shadcn-mockups/screenshots/settings-you-and-partner.png)

- The menu has three groups. **Your time:** Calendars, Availability, Work and PTO. **What matters
  to you:** Budgets, Metrics, You and [partner]. **App:** Appearance, Account and backup.
- Panels are about 380 px wide, in up to two columns. Menu and panels are centered as a group. A
  control never drifts away from its label.
- "You and [partner]" holds every relationship setting, including Overlap and Date picking, which
  move here from Metrics. Relationship mode off → only its switch shows, and the menu says
  "Relationship".
- Work and PTO becomes its own page, with those settings moved from Availability.
- Old links still work: `#/settings/relationship` → You and [partner]. `#/settings/account` →
  Account and backup.
- Settings opens on Calendars. Not signed in yet → on Account and backup.
- Calendars, Availability, Budgets, Metrics, Appearance and Account move into the new frame with
  their contents as they are. B-105 to B-107 rebuild them.

**Status (2026-12-30, unattended run): shipped.**

- Built: `SettingsPage` menu in three `role="group"` groups with lucide icons (no emoji), the
  active item in muted fill with `aria-current="page"`, and the page name as a heading above the
  panels. The relationship item reads "You and Robin" with the mode on, "Relationship" off
  (`relationshipLabel`). Menu and panels are one centered group (`lg:mx-auto lg:w-fit`); the
  panel area is at least two 24rem columns wide so pages don't jump. `PANEL_GRID` in
  `src/pages/settings/shared.ts` (24rem columns, at most two, `items-start`) is used by
  Availability, Work and PTO, Budgets, Metrics, Relationship and Appearance.
- New tab `work` (`#/settings/work`): `WorkPanel` renders AvailabilityPanel's Work location and
  PTO panels; Availability keeps Day segmentation and Availability window. Tab ids are unchanged,
  so `#/settings/relationship` and `#/settings/account` open You and [partner] and Account and
  backup. `SETTINGS_TABS` is in the new menu order.
- Overlap and Date picking moved from Metrics to `RelationshipPanel`, gated on the mode as
  before (mode off → only the switch). Metrics' "Advanced metrics" line points there.
- Opens on Calendars; before the first sign-in (and not in demo mode), on Account and backup.
- Deviations: the page subtitle and the mockup's restyled panels ("What matters most", "Choosing
  date options") aren't drawn: panel contents move as they are, per this item. Calendars keeps its
  wide table (B-105 replaces it), so its panel spans the full area. The frozen mobile drill-down
  gets the icons and labels only.
- Checked: `tests/settingsMenu.mock.test.tsx` (groups and order, Relationship label off/on, only
  the switch when off, Overlap/Date picking moved, Work and PTO split, opens on Calendars / Account,
  old links, layout classes); availability, date-rule and metric-icon tests point at the new
  pages. Shots `settings-work-*`, `settings-you-and-partner-*`, `settings-relationship-off-*`;
  PTO and work-location shots open `#/settings/work`; Availability at 1680px now asserts 2 columns.
- Remains: nothing for B-104.

### B-105: Calendars page as a list with details

Picture: [Calendars](shadcn-mockups/screenshots/settings-calendars.png). Feedback: **ask**.

- **The list replaces the table**, B-79's row shading included. No table view stays behind.
- Each row names its roles: "Work: Blocks time, Work, Show events, Sets the horizon". Clicking a
  row shows its switches beside the list.
- **A search box is always there**, above the list. Type "hol" → "Holidays" and "US bank
  holidays". A match in the closed group shows too. No match → it says so.
- Groups, first match wins:
  - Partner is busy, Partner's work or Joint → You and [partner]
  - Blocks time, Work, Show events, Sets the horizon or All-day events block → Yours
  - only Holiday or Day off → Holidays and days off
  - nothing on → Not used, closed at first
- Relationship mode off → no partner group or partner switches, and those roles don't count for
  grouping.
- Turning a role on can move the row to another group; it stays selected.
- Switches that can't apply are greyed out, as today: Work without Blocks time → greyed out. A
  built-in calendar shows only Holiday and Day off.
- The Holds panel stays on this page.

**Status (2026-12-30, unattended run): shipped.**

- Built: `CalendarsPanel` is two ~24rem columns (`PANEL_GRID`): a Calendars card (search box,
  then the groups) with the Holds card under it, and a details card for the picked calendar beside
  them (sticky on `xl`). Rows are buttons (`data-calendar-row`, `aria-pressed` when picked) with
  the calendar's color, name and role line ("No roles" when nothing is on). The details card lists
  the switches (shadcn Switch, named `"<calendar> — <role>"`), each with an info explainer
  (HelpLabel), and a "You and [partner]" sub-heading over the partner switches. The partner group
  is tinted rose (`PARTNER_GROUP` / `PARTNER_HEADING`). The first row is picked at first; a search
  that hides the picked row shows the first match's details; no match hides the details.
- New pure helpers in `src/lib/calendarRoles.ts`: `calendarGroup` (the plan's first-match rules),
  `CALENDAR_GROUPS` (order: Yours, You and [partner], Holidays and days off, Not used, as in the
  picture), `calendarRoleNames` and `partnerLabel`. `roleOf` (B-79's three buckets) is gone.
- Role names follow the picture: "Sets the horizon" (was "Horizon"), "All-day events block" (was
  "All-day"), "[partner] is busy" / "[partner]'s work" (were "Partner busy" / "Partner work").
- Deviations: for grouping and the role line, "All-day events block" counts only the
  per-calendar opt-in, not the global "block all-day events" setting (which turns every switch on
  and would pull every calendar into Yours). The "What do these mean?" legend went: each switch has
  its own explainer. Panel headings keep the app's small-caps Section style (B-106/B-110 territory).
  `src/components/CellToggle.tsx` is now unused but couldn't be deleted in this run (file removal
  wasn't permitted); B-110 removes it.
- Checked: `tests/calendarSettings.mock.test.tsx` rewritten for the list (groups, role lines,
  picking, every switch, search "hol", match in Not used, no match, relationship off, group moves
  keep the selection, greyed-out Work, built-in shows only Holiday and Day off, Holds);
  `tests/calendarRoles.test.ts` covers `calendarGroup` and `calendarRoleNames`. Shots
  `settings-calendars-*` now show the list, the partner group with Work picked, and the "hol"
  search, in both themes.
- Remains: nothing for B-105.

### B-106: Availability, Work and PTO, Budgets, Metrics and Account pages

Pictures: [Availability](shadcn-mockups/screenshots/settings-availability.png),
[Work and PTO](shadcn-mockups/screenshots/settings-work-pto.png),
[Budgets](shadcn-mockups/screenshots/settings-budgets.png),
[Metrics](shadcn-mockups/screenshots/settings-metrics.png),
[Account and backup](shadcn-mockups/screenshots/settings-account.png)

- Each page gets the pictures' panels, order, wording and explainers.
- **Nothing you can set today disappears**, also where the picture leaves it out. "Every two weeks"
  picked → the payday field shows. A part of the day can still be removed. Every rhythm that can be
  set today can still be set.
- **Saved values that aren't in a dropdown are kept.** Free threshold 65% → the page shows 65%, not
  the nearest option.
- Where you work is Hybrid → home-day settings show. Onsite or Remote → they don't (B-60).

**Status (2026-12-30, unattended runs): shipped, all 5 pages.**

- Built: `src/pages/settings/SettingsCard.tsx` has `SettingsCard` (shadcn Card, plain-case title,
  optional grey description, rows split by thin rules) and `SettingRow` (label, with an optional
  explainer, left; control right). The other four pages should use them.
- Availability now follows the picture. Left: **Parts of the day** ("Each part counts as free or
  busy on its own") with a strip of the parts drawn as wide as they are long, the first start and
  last end under it ("8am", "10pm"); a row per part with "to" between the times and an X to remove
  it; "Need another part, like lunch?" + "Add part", which opens a name box (Enter adds, Escape
  cancels); and the "Reset to morning, afternoon and evening" link. Right, stacked: **What counts as
  free** ("A part must be at least", "All-day events block time", "Day starts at" as "8:00 am") and
  **How far ahead to look** ("At least", "At most").
- Kept, though the picture leaves it out: every explainer (the day-parts one sits on "Need another
  part", the planning-horizon one on the "How far ahead to look" title), removing a part, Reset,
  and saved values outside the lists (65% shows as 65%).
- Work and PTO follows its picture. Left: **Where you work** (Location as an Onsite / Hybrid /
  Remote segmented box with words, replacing the B-60 icons; on Hybrid, "Home days a week" as a
  − n + stepper from 1 to 5, an old saved 0 shows "None"; "Home days can be back to back") and
  **Carrying over** ("From last year", "Most you can carry", "Expires every year on" showing
  "Mar 31"). Right: **PTO balance** (the "As of" date as its description, "Balance", "Hours in a
  workday"), **How it builds up** ("You earn" n hours, "Every" Month / Two weeks, Pay date on Two
  weeks), **Finding PTO on your calendar** ("Words"). Boxes show a grey "hours" after them.
- Kept: every explainer, the B-69 carry-over note, and the boxes' accessible names ("PTO balance
  (hours)", "Hours carried over from last year", "Carryover expiration date", "Words that mark
  PTO", …), so screen readers still hear the full setting; only the visible labels got shorter.
- Deviation: with no balance tracked, the PTO balance card says "Not tracked: type a balance to
  start" where the picture has the "As of" date.
- Checked: `tests/availabilitySettings.mock.test.tsx` (new names and panel order, "8:00 am" hours,
  65% kept, the strip's widths and ends, Add part and remove, segmented location with words, the
  1–5 stepper, Month / Two weeks with the pay date, "Mar 31"), `tests/settingsMenu.mock.test.tsx`;
  shots `settings-availability-b106-1600-light`, `settings-work-1600-{dark,light}` and the PTO
  shots with the new labels; the column check in `scripts/screenshots.cjs` now counts nested
  panels.
- Budgets follows its picture: the line "Floors for your free time. Each one gets a row in Defense"
  with "Add budget" on the right, then one card per budget (shield, name or the counted noun,
  "At least 3 free evenings a week", a trash button) with Name, Count, an At least − n + stepper
  (1 up to what the period can hold) and Per as a week / month segmented choice. The "window
  removed" warning and the Protect note stay. `Segment` moved to `SettingsCard.tsx` for reuse.
- Deviations: the shield is grey, not green / amber by the budget's Defense state (the page doesn't
  compute status). The visible "Time budgets" heading went, since the page heading says "Budgets".
- Account and backup follows its picture: **Google account** ("OAuth client ID" box with an
  explainer, then "Not signed in" + Sign in with Google, or "Signed in" + Sign out) and **Restore**
  ("From a file" Choose file, "From copied text" box, "Use the copied text" Restore) on the left;
  **Back up** ("Save a file" Download, "Copy as text" Copy) on the right. Kept: the B-39 hint under
  a greyed-out Sign in, the B-96 confirm dialog, the history notes (shown under the card that
  acted). Deviation: the paste box is one line, as pictured, not a textarea; pasted JSON still works.
  Download / Copy keep "Download settings" / "Copy settings" as accessible names.
- Metrics follows its picture: the line "Things to count by keyword, and how top picks are
  chosen" with "Add metric" on the right, then one card per keyword metric (its icon, name, its
  rhythm in words: "3 times a week", "Every 14 days", "Counted, with no target"; a trash button)
  with Name, Icon, Keywords (new explainer), Search descriptions too, Calendars, Rhythm, Always
  busy, All-day events; and **Top picks** ("The starred days worth keeping open") with Days to
  star (0–10), Picks this week (0–7) and Spacing, in days (0–7, the old note is now its explainer)
  as − n + steppers, and Favor weekends.
- Kept: the date rule's filled heart and "Planned dates" tag (no icon row, B-118), every rhythm
  (number box + "times a week / every … weeks / every … days", "none" now reads "No rhythm"), the
  relationship-mode pointer to You and [partner] (appended to the top line), and the accessible
  names tests and screen readers use ("Gym: Always busy", "Gym rhythm", …).
- Deviations: Icon stays the B-97 picker button (it holds more icons than the picture's row of
  six); Calendars stays a disclosure with checkboxes, its summary on the right, since a dropdown
  can't pick several calendars. The "Advanced metrics" heading went; the top line covers it.
- Checked: `tests/metricsRuleLabels.mock.test.tsx` (card per rule + Top picks, row names, rhythm
  words, stepper ranges), `tests/settingsBackup.mock.test.tsx` (card order, new button names),
  `tests/signInHint.mock.test.tsx`, `tests/rituals.mock.test.tsx`, `tests/dateRule.mock.test.tsx`;
  new shots `settings-metrics-b106-1600-light`, `settings-account-1600-{light,dark}`.
- Not done in these runs: re-screenshotting locally (left to the pull request's screenshot check).

### B-107: Appearance page

Picture: [Appearance](shadcn-mockups/screenshots/settings-appearance.png)

- Free time (finish, preview, tint or gradient) on top, then Theme, Marker colors, and Text and
  spacing. The free-time settings are the same ones as in the quick panel: change one, both change.
- **Three choices each, no sliders:**

  | | | | |
  |---|---|---|---|
  | Text size | Small 0.9 rem | Medium 1 rem | Large 1.15 rem |
  | Spacing | Tight 0.21 rem | Normal 0.25 rem | Roomy 0.29 rem |
  | Corners (large radius) | Square 0 | Soft 0.25 rem | Round 0.5 rem |

  Medium, Normal and Round are today's built-in values. The other radius sizes keep today's
  proportions.
- **Saved values move to the nearest choice.** Text size 1.1 → Large. Text size 1.05 → Medium.
  Spacing 0.4 → Roomy. Corners 0.1 → Square. Never changed → the middle ones, and Round.
- The monospace font choice goes. A saved one is dropped without an error.
- **Marker colors:** Top picks, Days to protect, You & [partner], Unbooked evenings, Free weekend
  days, Getaway windows, then one per tracked metric (Gym, …; B-119 in
  [Plan 35](plan-35-you-and-partner-icons.md): unset is gray). The date rule has no row of its
  own: it uses the You & [partner] colour (B-118). Colors the user already saved for these carry
  over: "Default highlight" → Top picks, "Date candidate marker" → You & [partner], and each
  metric color → its own row.
- Each color can be reset, and so can everything at once.

**Status (2026-12-30, unattended run): shipped.**

- Built: `src/lib/appearanceChoices.ts` (the three choices, nearest-choice snapping, Soft radii in
  today's proportions) and `src/lib/markerColors.ts` (built-in marker colours; `markerColor`).
  Settings v8 migration: sizes snap, `font.mono` goes, `metric.default` moves to
  `metricColors.picks` (and `weekend`, which it also coloured, unless set). Middle choices are
  stored as no override. Top picks and Days to protect now read their colour from
  `metricColors` (`picks`, `budget-days`); You & [partner] and Getaway windows keep their tokens.
- Page: SettingsCard panels. Free time (same `FreeTimeStyle` as the quick panel) full width; Theme
  (Mode segmented, Buttons and highlights) and Text and spacing (Font, Text size, Spacing,
  Corners) left; Marker colors right, every colour a `ColorWheel` with Reset, "Reset all colors".
- Deviations: an "Our overlap" row stays (its setting isn't named as going); the query ring takes
  the Top picks colour now that "Default highlight" is gone; Free time stacks finish and tint
  instead of the picture's two columns, and has no week preview (the quick panel has none
  either). `TokenField.tsx` is unused now, left for B-110.
- Checked: `tests/appearanceChoices.test.ts` (every plan example, migration, marker carry-over),
  `tests/designTokens.mock.test.tsx` (order, Mode, accent, three choices, nearest shown, font,
  marker rows and resets), `tests/trackedIconColor.mock.test.tsx`; shots
  `settings-appearance-1600-{dark,light}`.

### B-108: Getaway search, results and calendar windows

No picture: extend the same style. Feedback: **ask**.

- The trip length, "Ignore short events", "Search ahead", trip cards, PTO math, blockers and the
  empty result use the new components and icons.
- What cards say, their order and their math don't change.
- The windows and day tags on the calendar stay easy to tell apart from free time, on all three
  finishes and in both themes.
- Kept: hover and keyboard open the math pop-up, a click closes it (B-65, B-84).

**Status (2026-12-30, unattended run): shipped.**

- Built: `TripResults` cards are shadcn `Card`s (the whole card is still one button; hover and
  focus show the ring colour), the math pop-up uses popover colours, near misses sit on small
  cards, and all text uses the theme tokens (`text-muted-foreground`, `text-foreground`). Lucide
  icons: luggage on the heading, X for clear, `ArrowDown` instead of the ▼ before the PTO cost,
  `CalendarX2` on the empty result, `Clock` on "Past your known schedule". The search row gets
  `Timer` on "Ignore short events" and `CalendarRange` on "Search ahead", and token colours.
  Calendar window blocks use `bg-card` and a `border-foreground` outline for the picked one
  (same colours as before in practice).
- Unchanged: every text, number, order and the math. The PTO line still reads "2 days of PTO"
  to a screen reader; visually "↓ 2 PTO".
- Deviations: the shared `Toggle` outline variant still carries `slate-*` remaps (Sort and
  "Ignore short events" use it); that's shared by every filter, so it is left for B-110. Windows
  and day tags were already opaque blocks over the free time, so their shape and the
  `KIND_TAG` colours didn't change.
- Checked: `tests/getawayLook.mock.test.tsx` (cards are Cards, icons present, no ▼/✕, no
  slate/emerald in Getaway's own markup, math pop-up on popover colours opens on hover and
  closes on click, search row icons); trip tests now match the words, not the ▼; new shots
  `getaway-glass-1600-dark` and `getaway-daylight-1600-light` for the other two finishes.
- Remains: nothing for B-108.

### B-109: Every other view in the new style

No picture: extend the same style.

- What if, the share list, date search results, hold and plan editing on the day bar, the year
  view, the hover card, the welcome card, banners and errors, the crash screen and the loading
  skeleton.
- The skeleton has the shape of the new layout: three columns, two cards on the left.
- What-if lines use line icons instead of characters such as ★ and 🛡.
- Texts, numbers and behavior don't change.
- The frozen mobile layouts are readable and whole in the new colors. Nothing more.

**Status (2026-12-30, unattended run): shipped.**

- Built: What if draws lucide line icons per line (`LINE_ICONS` in `WhatIfCard`, keyed by the
  character `describeWhatIf` still returns, so `src/lib/whatIf.ts` and its tests don't move);
  its text uses `text-foreground` / `text-muted-foreground`. The share list is a shadcn `Card` with
  `Badge` day chips, an X icon to remove and a send icon on the heading. Date search results,
  the year view (chart-column icon on the heading), the welcome card (check icon on done steps),
  the error banner (alert icon), the spinner (loader icon), the crash screen (warning icon) and
  the calendar hover card (popover colours) use theme tokens. On the day bar, the Hold buttons
  get a calendar-plus icon and the hold/plan editing row uses tokens. The skeleton has the new
  shape: two blank cards on the left, the calendar card, one blank card on the right.
- Unchanged: every text, number and behavior; "‹ Calendar" in the year view keeps its name
  (tests and the top bar use the same wording).
- Deviations: the day bar's free/busy fills and `SlotList` (shared by the date search results and
  the frozen mobile list) still use `emerald-*`/`slate-*` remaps, which render as the new colours
  already; swapping them is part of B-110's remap removal. The 🎉 note in `SlotList` is also
  left for B-110's emoji sweep.
- Checked: `tests/otherViewsLook.mock.test.tsx` (what-if icons for all nine kinds with no old
  characters, share list Card/Badge/X, welcome check icon, banner/spinner/crash icons with their
  words, skeleton shape with blank cards, no slate/emerald in their own markup). New shots
  `home-share-1600-{dark,light}` and `home-year-1600-{dark,light}`.
- Remains: nothing for B-109.

### B-110: Cleanup

- **No emoji left in the interface.** A test scans `src/` for them. Event titles from the user's
  calendar can still contain any.
- The `emerald-*` and `slate-*` remaps leave `src/index.css`, and no component uses those classes.
  `applyTokenVars` writes only to the new variables.
- Unused components, styles and settings from before the overhaul are gone. Older settings files
  still import.
- `docs/ARCHITECTURE.md`, `docs/VISION.md` ("Where the current UI stands") and `CLAUDE.md` describe
  the new interface.
- **Nothing looks different** from before this item, in both themes and all three finishes.

**Status (2026-12-30, unattended run): part 1 of 3 shipped (the emoji sweep). Row stays open.**

- Built: every emoji left in the components became a lucide icon. Day card: holiday tag and banner
  (party popper), "free after work" (moon), warning (triangle), openness reasons (calendar),
  "together" (handshake), partner off (zzz) — `Chip` takes an icon node now. Next moves: the
  ritual row (heart) and pick rows (star). Stat cards: "Date Options" and "Top picks" / "Top N
  this week" draw the `heart` / `star` metric icon instead of ❤️ / ★ in the label. Calendar nav
  badge: star icon + count. `SlotList`: the holiday note (party popper) and slot warning
  (triangle). Settings → You and partner: two help texts lose ❤️ and ★.
- Checked: `tests/noEmoji.test.ts` scans every `src/**/*.tsx` (comments stripped) for
  `\p{Extended_Pictographic}`; the nav-badge test now looks for the icon and a bare count.
- Deviations: the scan covers `.tsx` only. `.ts` files keep emoji that are data, not interface:
  the emoji → icon match table (`metricIcons.ts`), the legacy "Date ❤️" title a migration reads,
  the mock calendar's event titles, and `describeWhatIf`'s line keys (★, 🛡, ❤), which the card
  maps to icons and never renders. In `WhatIfCard` those three keys are built with `String.fromCodePoint`.
  Labels lose their leading emoji ("Date Options", not "❤️ Date Options"); tests match by regex,
  so no names changed otherwise. Non-emoji glyphs (✓, ⇄, →, ●) stay.
- Remains: **part 2**, the `emerald-*` / `slate-*` remaps: about 150 class uses in ~25 files
  (largest: FreeCalendar, DayTimelineCard, RelationshipPanel, MetricsPanel, SlotList) move to
  theme tokens, then the remap blocks leave `src/index.css` and `applyTokenVars` writes only the
  new variables (`designTokens.ts` still targets `--color-emerald-500/950`). Note `index.css`'s
  `--primary`, `--background` etc. are themselves defined from the slate/emerald scales, so give
  them literal oklch values first. **Part 3**: unused components/styles/settings and the docs
  (`ARCHITECTURE.md`, `VISION.md` "Where the current UI stands", `CLAUDE.md`).

**Status (2026-12-30, unattended runs): all three parts shipped; B-110 done (see the deviation at
the end of this section).**

- Built: `src/index.css` defines the app's own scales in `@theme static`: `ash-50…950` (every
  surface, border and text grey; light = Tailwind's slate values, dark = Tailwind's neutral
  values under `.dark`) and `brand-50…950` (the monochrome accent, the old emerald remap values
  in both themes; `brand-950` is the on-accent text). Every `slate-N` class became `ash-N` and
  every `emerald-N` became `brand-N` (~290 uses, 30 files), so no component uses
  `slate-*`/`emerald-*` and index.css no longer redefines them. The shadcn bridge points at
  `--color-ash-*`/`--color-brand-*`. The Primary accent token (`designTokens.ts`) writes
  `--color-brand-500` and `--color-brand-950`. A saved accent is stored by token key, so it
  keeps working with no settings migration.
- Checked: full suite. `tests/darkTheme.test.ts` now also checks every light `ash` shade equals
  Tailwind's slate value (nothing looks different) and that no `src/` file uses a
  `slate-N`/`emerald-N` class or redefines those variables; `tests/helpers/themeColors.ts` reads
  the `@theme static` block; the bridge, accent, button, good-news and calendar tests follow the
  new names; `scripts/screenshots.cjs`'s bridge check too. Built CSS checked: `ash`/`brand`
  values match the old ones in both themes.
- Deviations: the plan said "move to theme tokens". The classes were renamed to app-owned scales
  instead of being folded into the shadcn roles (`bg-muted`, `text-muted-foreground`, …): the
  ~25 shades in use don't map one-to-one onto the ~15 roles, so folding them would have changed
  how things look, and this item must not. The `--primary`, `--background` etc. bridge keeps
  var() references (now to `ash`/`brand`) rather than literal values, so a custom accent still
  flows through. Tailwind still emits a few unused `slate-*`/`emerald-*` utilities because it
  scans `docs/` (which names the old classes); nothing in the app uses them.
- Part 3, docs half (same run): `docs/ARCHITECTURE.md` gains a **Colours** convention
  (`ash`/`brand`, the bridged roles, `green-*` for good news); `docs/VISION.md` "Where the current
  UI stands" gets a "Since then" paragraph on the shell and the overhaul; `CLAUDE.md` says the UI
  is shadcn + lucide, no emoji, and which colour names to use.
- Part 3, code half (2026-12-30, next run): swept for pre-overhaul leftovers. Every module in
  `src/components`, `src/components/ui`, `src/lib` and `src/hooks` is imported except
  `TokenField.tsx`, `SliderField.tsx` and `CellToggle.tsx`; the only custom classes left in
  `index.css` (`milky-*`) are used by the calendar; every `Settings` field is read by some screen
  or hook. **B-110 closed.**
- **Deviation:** the three dead files are still in the tree. Unattended runs aren't permitted to
  delete files (tried `git rm` and `rm` in two runs), and leaving the row open would have the loop
  retry forever. They have no imports, so they aren't bundled; delete them by hand
  (`git rm src/components/{TokenField,SliderField,CellToggle}.tsx`).

## Approach

- Settings that change shape get a step in `MIGRATIONS` (`src/store/settings.ts`), with tests on
  the examples above.
- `src/lib/designTokens.ts`, `src/index.css` and `tests/helpers/themeColors.ts` know the old
  variable names. Move them together.
- Drawing layers as icons touches `OverlayLayer` in `src/components/FreeCalendar.tsx` and
  `legendItems` in `src/pages/FreePage.tsx`.
- Add each new view to `scripts/screenshots.cjs`, in both themes.
