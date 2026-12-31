---
id: new-today-bars-past
title: Today's day card bars keep the hours already gone readable, not blacked out
status: open
type: fix
size: S
---

From the user's feedback on 2026-12-31 (screenshot of Thu, Dec 31 at about 4pm, mock data,
dark theme): "When I look at 12/31 (today), the availability comparison on the display card
seems to have some issues. Jan 1 looks fine."

What is off: in `src/components/DayTimelineCard.tsx` the part of today before "now" gets an
overlay (`bg-ash-100/70 dark:bg-ash-900/60`) on both the You and partner lanes. In the dark
theme that is almost the card's own colour, so the morning looks like the bar is missing:
You shows a dim gold stub at 8–9am, then nothing until 4pm; Robin's lane is invisible until
4pm even though Robin works 7am–7pm. The two lanes no longer read as a comparison.

Fix: the elapsed part stays visibly the same bar (track, free and busy stretches, ticks all
still there and lined up across both lanes), just muted, in light and dark. A thin "now" line
across both lanes marks where the day is. Free time later today keeps its full colour.
Chips (hours free, together) are out of scope.

Test: a mock DOM test with the clock mid-afternoon checks a now marker is drawn on both
lanes and the elapsed part no longer uses the near-card `ash-900` cover; a screenshot of today's card in dark theme for the reviewer.
