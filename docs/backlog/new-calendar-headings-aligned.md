---
id: new-calendar-headings-aligned
title: Calendar settings: section headings start where their tables start
status: open
type: fix
size: S
---

From playtest feedback on 2026-12-31 (screenshot of Settings → Calendars): "Time-Blocking
Calendars" and "Holiday Calendars" should line up horizontally with the start of the tables
under them.

Now: both headings sit at the left edge of the grid, over the row names (You, the partner,
Both), while the tables start in the second column (`GRID` in
`src/pages/settings/CalendarGrid.tsx`: `5.5rem` row names, then the boxes).

Fix: each heading's left edge lines up with the left edge of the first box under it (the You ×
Working Hours box, and the holiday box), at every width from 1280px up. The "See your free time"
button next to the first heading stays at the right. "Not used" and Holds are out of scope.

Test: a mock DOM test checks each heading sits in the boxes' column (placed in grid column 2,
or carrying the same offset as the boxes), and a screenshot of the page for the reviewer.
