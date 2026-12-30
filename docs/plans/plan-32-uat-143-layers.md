# Plan 32: Layers after the B-101 UAT

## Goal

Feedback on the B-101 UAT (issue #144). The user marked "The icons on your days are readable" as
**Not right** and wrote:

> Seems inconsistent that "our overlap" shades actual time while many other layers don't.
>
> Icons make sense for layers/ideas that apply to an entire day, e.g. top picks, days to protect.
> But shading the actual time makes sense for our overlap, unbooked evenings, and anything else
> that does/can describe only part of a day.
>
> We should have a Today button - a button on the calendar that I can click that will bring the
> view back to current month and selection to current day.
>
> Layer sliders turn off when I scroll months - they should stay on, keeping toggle status until
> they are changed by user.

The tabs (Defense / Layers) and the tinted "You and [partner]" section were marked Good: keep them.

## Items

### B-112: Layers stay on when you change months

A bug. Today `useMetrics` (`src/hooks/useMetrics.ts`) clears `activeKeys` whenever the month
changes, so Unbooked evenings, Free weekend days and every tracked metric (Gym, Date nights, …)
switch off on ‹ ›. Top picks, Days to protect, Our overlap and the other FreePage layers already
stay on.

- Turn on Unbooked evenings in December, click › → January shows its unbooked evenings, and the
  row is still on. Click ‹ → still on.
- A layer changes only when the user clicks it (in Layers, or Show/Hide on Defense).
- Not stored across reloads: opening the app starts with layers off, as today.
- Test: a mock test that turns on a metric layer, changes month both ways, and checks the row is
  still pressed and the new month's days carry the layer.

**Shipped 2026-12-29.** Removed the month-change reset in `useMetrics`; overlay keys
(`evenings`, `weekend`, `rule:<id>`) don't depend on the month and `dateSets` recomputes, so the
new month's days light up. Covered by `tests/layersStayOn.mock.test.tsx` (Unbooked evenings both
ways plus turning off with a click; Gym stays pressed). No deviations.

### B-113: A Today button on the calendar

- A "Today" button in the calendar's month header, beside "Year". Clicking it → the month on
  screen becomes the current month and today is the selected day (the day card shows today).
- It's always shown; on the current month with today already selected it does nothing.
- It doesn't clear a date search, Getaway or What if; it only moves the calendar and selection.
- The top bar already has a "Today" date filter (B-103). To keep the two apart for tests and
  screen readers, this button's accessible name is "Back to today" (visible text "Today").
- Keyboard focus (B-13's roving tabindex) moves to today too.

**Shipped 2026-12-29.** A secondary "Today" button (accessible name "Back to today") sits after
"Year" in `FreeCalendar`'s single-month header. It pages to the current month, selects today
and moves keyboard focus to today's cell. FreePage passes a new `onSelectToday` prop (a plain
`setSelected`). That way the button doesn't go through `onSelectDay`, which would move a What if
event to today. Covered by `tests/todayButton.mock.test.tsx`. No deviations.

### B-114: Unbooked evenings and Free weekend days shade their free hours

The rule from the user, refined in issue #148: **icons are for goals with a yes/no outcome**
(did I go to the gym enough, do we have dates planned); **shading is for questions about how much
time there really is**, like unbooked evenings and free weekend days. Shading goes inside the
free-time block, as "Our overlap" already does (B-101).

> The time shading should only be for questions where we want to get a sense of how much time
> there really is, like unbooked evenings, even free weekend days.

- Stay icons: Top picks, Top N this week, Days to protect, Date options, Planned dates,
  [partner] off work, and every tracked metric (Gym, …).
- **Unbooked evenings** loses its moon icon. On each unbooked evening, the free evening hours are
  shaded in the Unbooked evenings colour (violet; the colour B-107 lets the user set). Free
  6–10pm in the evening window → 6–10pm shaded, earlier free hours keep the finish.
- **Free weekend days** loses its sun icon. On each free weekend day, the day's free hours are
  shaded in the Free weekend days colour (its colour in Settings → Appearance; unset → the
  `metric.default` amber `#fbbf24`).
- **Where layers cover the same hours, one colour wins.** The user's answer: Our overlap pink
  wins over Unbooked evenings. Decided here to match: pink also wins over Free weekend days, and
  Unbooked evenings violet wins over Free weekend days. E.g. you are both free 7–10pm on an
  unbooked Saturday evening with all three on → 7–10pm pink, the day's other free hours amber.
- Same drawing as the overlap shading (`overlapBusy` path in `FreeCalendar`): every finish, both
  themes, the free-hours number at 4.5:1 on the shading when it reaches the bottom of the day.
- The day's accessible name still lists "Unbooked evening" and "Free weekend day".
- The Layers list keeps the moon and sun beside the row names, coloured as the shading, as the
  key to the colours.
- With fewer icons left, the "at most three, then +N" rule stays.
- Feedback: **ask** (whether the day now reads at a glance).

**Shipped 2026-12-29.** `FreeCalendar` takes a new `shades` prop (`DayShade[]`, lowest priority
first); each shade is drawn like the overlap inside the free-time block, and the overlap is the
last pass so pink always wins. FreePage passes Free weekend days (amber, `metricColors.weekend`
or `metric.default`) then Unbooked evenings (violet `#8b5cf6` unless `metricColors.evenings` is
set). The evening shade uses the new `busyOutsideWindow` helper (`src/lib/availability.ts`) so
only free hours inside the evening window are shaded. The hours number takes black or white by
contrast on whichever shade reaches the bottom of the day (`data-on-shade`; `data-on-overlap` is
kept for the overlap). Shades are drawn on the month's own days only, like the other layers. The
Layers list's moon and sun take the shading colours. Covered by `tests/freeCalendarLayers.test.tsx`
(placement, priority order, 4.5:1 on violet and amber) and the updated `defenseRail` and
`layersStayOn` mock tests.

Deviation: the plan's example ("7–10pm pink, the day's other free hours amber") leaves out the
evening rule. With all three on, a free 5–7pm stays violet, since violet beats amber; only the
hours before the evening window are amber. The Defense rows' accent colours are unchanged (out
of scope), so the Unbooked evenings row still uses its own colour there.

**UAT (#164), 2026-12-30:** all three cases Good. The user confirmed the order pink, then violet,
then amber, and why: "our overlap is a very pointed question that would have a smaller result
set than 'which evenings are unbooked.' That's what should determine the precedence/priority for
shading." Rule for any future shading layer: the narrower question (fewer hours shaded) draws on
top.

### B-115: dropped

Tracked metrics keep their icon (issue #148): "No, tracked metrics shouldn't always shade
hours. For gym, because the intention is simply to track the fact that the user went to the gym,
an icon is good." Their icon colour becomes a setting in B-119
([Plan 35](plan-35-you-and-partner-icons.md)).

## Not included

- Layers remembered across reloads.
- Any change to what a layer counts, or to the Defense rows.
- Mobile layouts (frozen).
