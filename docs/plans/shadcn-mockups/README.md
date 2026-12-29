# shadcn/ui overhaul: mockups and brief

Reference for rebuilding Scheddy's interface on real shadcn/ui components. The
pictures show the target look. This file says what was decided, what is still open,
and what is easy to get wrong.

Everything here uses the demo data (`?mock=1`). "Robin" is the demo partner; the app
shows the partner name from settings.

## How to look at it

- `screenshots/`: every view, dark or light. Start here.
- `calendar.html`, `settings.html`, `free-time-options.html`: the same mockups, clickable.
  Open them in a browser, no build needed. Options go in the address:
  - `calendar.html?theme=light&finish=Daylight&panel=Layers&settingsOpen=true`
  - `settings.html?theme=dark&page=You%20and%20Robin`
  - `theme` is dark or light, `finish` is Milky, Glass or Daylight, `panel` is Defense or Layers.
- `support.js` only makes the mockups run.

**Take the look, layout, wording and color values from these files, not the code.** They are
hand-drawn copies of the shadcn style: inline styles, native selects, fixed dates and made-up
logic. Some calendar and top-bar buttons do nothing. Where a mockup and the app's real
behavior differ, keep the app's behavior unless it is listed under Decided.

## Decided by the user

**Foundation**
- Use actual shadcn/ui components, not lookalikes.
- Keep the three-column layout: day and next moves, calendar, Defense and Layers.
- No emoji anywhere in the interface. Use one line-icon set (lucide).
- Color is rare and deliberate. The mockups color the shield (red), star (gold), heart and
  overlap (pink) and moon (violet); other layer icons stay gray.

**Free-time blocks: three finishes, chosen in Appearance**
- **Milky** is the default, with an optional color tint.
- **Glass** has an optional color tint.
- **Daylight** shows a sky gradient through free time and frosts busy time. The gradient is
  configurable: morning, midday, afternoon, evening. Morning is gold, not orange, and must not
  turn muddy on its way to blue. The mockup puts a pale step between the two.
- Values are in `renderVals()` in `calendar.html`: see `P`, `grad`, `fill`, `frost` and `slice`.

**Layers and Defense**
- Layers are grouped: Picks, You and [partner], Free time, Tracked.
- Relationship items sit together in one faintly tinted section, in Layers and in Defense.
- Panels should not feel sterile.

**Settings**
- Panels are sized to their contents: about 380px wide, in up to two columns, with the menu
  and panels centered as a group. Never stretch a row so its control drifts away from its label.

## Proposed in the mockups, seen and not objected to

Confirm these in the interview instead of treating them as settled:

- The day card and "Your next moves" are both visible. Today one replaces the other.
- The date and markers sit above the free/busy block, and each day shows its free hours.
- Free gaps under two hours are hidden in the month view and still counted in the day card. So
  a 9 to 5 workday reads 5h in the month and 6h in the day card.
- Settings pages: Calendars, Availability, Work and PTO, Budgets, Metrics, You and [partner],
  Appearance, Account and backup. All relationship settings move to one page.
- Daylight keeps separate gradients for the dark and light themes.
- The tint colors free time only. The existing Primary accent still colors buttons.
- Metrics use a line-icon picker instead of a text box for an emoji.

## Still open: ask the user

1. **Calendar settings.** The mockup replaces the table of roles with a list and a detail
   panel, so you can't compare every calendar at once. List only, or keep the table as a
   second view?
2. **Calendar search** is missing from the mockup. Keep it?
3. **Fine tuning.** Exact sliders for text size, spacing and corner radius became three choices
   each, and the monospace font choice is gone. OK to drop the exact values?

## Not drawn

These need the same treatment, but have no mockup: Getaway search and results, the What if
card, the share list, plan and hold editing on the day bar, the year view, the welcome card,
banners and errors, the loading skeleton and the frozen mobile layouts. Extend the same style,
and ask for feedback on Getaway, the largest of them.

## Components to use

| In the mockup | shadcn/ui |
|---|---|
| Buttons, icon buttons | Button |
| Panels | Card |
| Defense / Layers, Light / Dark, Onsite / Hybrid / Remote | Tabs for views, Toggle Group for choices |
| Date filters | Toggle Group, plus Popover and Calendar for Pick dates |
| Layer and settings switches | Switch with Label |
| Dropdowns | Select |
| Info buttons in Settings | Popover, or Collapsible for text under the row |
| Quick Appearance panel | Sheet, with no dimming so the calendar stays visible as a preview |
| "Evening held" message | Sonner |
| Import settings (`confirm()` today) | Alert Dialog |
| Free, together and demo labels | Badge |
| Defense bars | Progress |

The calendar grid, the drag-to-book bar and the sparklines have no shadcn equivalent. Keep them
custom, built on the same color variables. The shadcn Calendar is a date picker, not a
replacement for the grid.

## Easy to get wrong

- **Color remapping.** `src/index.css` redefines `emerald-*` and `slate-*`, so `emerald` is really
  the gray accent. shadcn uses its own variables (`--primary`, `--card`, `--border`). Bridge the
  two first, move components over, then remove the remap. Running shadcn's init must not
  overwrite `index.css`.
- **Appearance settings** write to those old variables through `applyTokenVars` in
  `src/lib/designTokens.ts`, including the readable text color on a custom accent (B-86). They must
  still work after every step.
- **Saved settings.** New ones (finish, tint, gradients) and changed ones (metric emoji to icon
  name, exact sizes to choices) need a migration in `src/store/settings.ts`. Export and import of
  older files must keep working. A metric with an emoji that has no matching icon needs a fallback.
- **Recent fixes to keep:** readable faded day numbers (B-81), good news in green (B-87) and
  the day number and what-if rules around them.
- **Day off, windows and roles** drive the calendar. This is a visual change: `src/lib/*` logic
  should barely move.
- **Accessible names.** Many tests find things by role and text. Keep the names where the wording
  isn't meant to change, and update tests on purpose where it is.
- **Contrast.** Text stays at 4.5:1 or better on every finish, in both themes, also with a custom
  tint or gradient.
- **Setup.** There is no `@/` import alias yet. shadcn needs one in `tsconfig.json` and
  `vite.config.ts`. Follow https://ui.shadcn.com/docs/installation/vite, starting from an existing
  Tailwind v4 project.
- **Safety rule.** `createEvent` stays the only calendar write.
- Fonts must work offline, since this is an installable app: bundle Geist, don't link to Google
  Fonts.

## Suggested order

Each step should ship by itself and leave the live app looking whole.

1. **Foundation:** alias, shadcn setup, color variables bridged. No visible change.
2. **Shared controls:** buttons, inputs, selects, switches, messages and dialogs, everywhere.
3. **Free-time finishes:** the setting, the calendar cells and the quick Appearance panel.
4. **Right column:** Defense and grouped Layers, with their icons on the calendar.
5. **Left column and top bar.**
6. **Settings:** the new menu and panel sizes, then page by page.
7. **Icons:** the remaining emoji, including saved metric icons.
8. **Views without a mockup:** Getaway, What if, year view and the rest.
9. **Cleanup:** remove the `emerald` and `slate` remap and unused styles.

Check open backlog items first. B-79 restyles the calendar settings table, which open question 1
may remove. B-80 fixes filter buttons that step 2 replaces.
