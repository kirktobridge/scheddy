---
id: new-second-january
title: Plan Vacation month rows: no second "January" without its year, and no row too short for the trip
status: open
type: fix
size: S
depends_on: B-138
---

A window of 12 months from today ends in the month it starts in, a year later. On Jan 1, 2027 it runs
Jan 2, 2027 – Jan 1, 2028, so the month list has two rows called "January", and the last one covers a
single day and always says "No trips".

It waits for B-138, which brings in the 12-month window. It adds to the month rows in the
[plan](../plans/vacation-year-view.md), part 1. The plan itself is left as it is on purpose, so that
the items being built from it aren't sent back.

Rules:

- A row in a later year than today's says its year when the same month is in the list twice. On
  Mar 10, 2027 -> "March" first, "March 2028" last. The other rows have no year.
- The last row is left out if the window has fewer days in that month than the trip is long. On
  Jan 1, 2027, 5 days -> the list ends with December. On Mar 10, 2027, 5 days -> the window ends
  Mar 9, 2028, so "March 2028" stays.
- If a trip does start in that month, its row always stays.
- Only the last row: a month in between without trips stays, faded, with "No trips".
