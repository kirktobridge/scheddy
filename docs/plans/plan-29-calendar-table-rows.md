# Plan 29: Calendar table rows are easy to follow

## Goal

Settings → Calendars is a wide table: a calendar's name, then 7 to 10 columns
of checkboxes. The user wants banded rows "so that it's easier to read
visually", rows that "highlight under the mouse", and a fix for "any other
instances of this dark mode issue": parts that are the same colour as what is
behind them in the dark theme, so they can't be seen.

## Rules

### B-79: Calendar settings table

- **Every other row is shaded, starting over in each group.** Four calendars
  under "Blocking" → the 1st and 3rd are plain, the 2nd and 4th are shaded. The
  first calendar under "Other roles" is plain, whatever came before it.
- **Shading follows the rows on screen.** A search that leaves the 1st and 3rd of
  those four → the 1st is plain and the 3rd is now shaded.
- **The row under the mouse is highlighted, all the way across.** Pointing at any
  checkbox in the 3rd row → the whole 3rd row is highlighted, including the
  calendar's name. Moving away → it is plain again.
- **The highlight shows on every row.** It is a stronger grey than the shading, so
  a shaded row also changes under the mouse.
- **Group headings don't join in.** Pointing at "Blocking" → no highlight. The
  heading also looks different from a shaded row.
- **Everything shows in the dark theme.** The lines between rows, the line between
  your columns and your partner's, and the tint behind group headings are each a
  different colour from what is behind them.

### B-80: Time-of-day filters

- **A filter that is off still looks like a button.** Dark theme, "This weekend"
  picked above the calendar, "evening" off → "evening" is a dim pill whose shape
  shows against the card.
- **On and off are easy to tell apart.** "evening" on and "morning" off → "evening"
  is clearly the brighter one.

## Not included

- Shading or highlighting in other tables, such as the year review.
- Dark theme parts that are faint but visible.
- Any change to what the checkboxes or filters do.

## Decided without asking

- The exact greys, in both themes.
- Shading starts over in each group and follows the search.
- Group headings don't highlight.

## Approach

Found by reading the code, not by running the app. Check with a screenshot in both
themes.

- The card behind the table and the filters is `dark:bg-slate-800`. In
  `src/pages/settings/CalendarsPanel.tsx` the row border and the partner divider
  are `dark:border-slate-800`, and the group heading is `dark:bg-slate-800/40`, so
  all three vanish. In `src/components/QueryModeBar.tsx` the off state of the
  `winKeys` buttons is `dark:bg-slate-800`.
- The name cell stays put when the table scrolls sideways, and has its own solid
  background. It needs the same shading and highlight as its row, and must stay
  solid so checkboxes don't show through it.

## Shipped

### B-79 (2026-12-29)

- `src/pages/settings/CalendarsPanel.tsx` exports the row colours as
  `ROW_PLAIN`, `ROW_SHADED`, `ROW_HOVER` and `GROUP_HEADING`, all solid. Light:
  white → slate-50 shaded → slate-100 under the mouse; headings slate-200. Dark
  (card is slate-800): plain rows match the card, shaded rows are a step lighter
  (`oklch(32% 0 0)`), the hovered row is slate-700, headings are slate-900 with a
  slate-700 line above. Row lines are slate-700 and the partner divider slate-600.
- The sticky name cell uses `bg-inherit`, so it takes its row's shading and hover
  and stays solid. Shaded rows carry `data-shaded` for tests and screenshots.
- Tests: four "banded rows (B-79)" cases in `tests/calendarSettings.mock.test.tsx`
  cover the plan's examples (restart per group, follows the search, hover on every
  row but not on headings, dark greys differ). Screenshots
  `settings-calendars-hover-1600-{dark,light}` show a hovered row.
- No deviations. B-80 (time-of-day filters) remains.

### B-80 (2026-12-29)

- `src/components/QueryModeBar.tsx` exports the filter pill colours as
  `WINDOW_ON` and `WINDOW_OFF`. Dark: off is a slate-700 pill with slate-400 text
  (was slate-800, the card's own colour); on is slate-500 with white text (was
  slate-600), so it stays clearly brighter. Light is unchanged (slate-300 on,
  slate-100 off).
- Test: "time-of-day filters (B-80)" in `tests/queryMode.mock.test.tsx` turns
  "morning" off under "This weekend" and checks the off pill isn't the card's
  slate-800 and that on is at least two steps brighter. Screenshots
  `home-filters-1600-{dark,light}` show "Morning" off beside "Afternoon" and
  "Evening" on.
- No deviations. Plan 29 is complete.
