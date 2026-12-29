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

### B-113: A Today button on the calendar

- A "Today" button in the calendar's month header, beside "Year". Clicking it → the month on
  screen becomes the current month and today is the selected day (the day card shows today).
- It's always shown; on the current month with today already selected it does nothing.
- It doesn't clear a date search, Getaway or What if; it only moves the calendar and selection.
- The top bar already has a "Today" date filter (B-103). To keep the two apart for tests and
  screen readers, this button's accessible name is "Back to today" (visible text "Today").
- Keyboard focus (B-13's roving tabindex) moves to today too.

### B-114: Unbooked evenings shade their free evening hours

The rule from the user: **a layer that covers a whole day gets an icon; a layer that covers part
of a day shades those hours** inside the free-time block, as "Our overlap" already does (B-101).

- Stay icons (whole day): Top picks, Top N this week, Days to protect, Date options,
  [partner] off work, Free weekend days.
- **Unbooked evenings** loses its moon icon. On each unbooked evening, the free evening hours are
  shaded in the Unbooked evenings colour (violet; the colour B-107 lets the user set). Free
  6–10pm in the evening window → 6–10pm shaded, earlier free hours keep the finish.
- Same drawing as the overlap shading (`overlapBusy` path in `FreeCalendar`): every finish, both
  themes, the free-hours number at 4.5:1 on the shading when it reaches the bottom of the day.
- The day's accessible name still lists "Unbooked evening".
- With fewer icons left, the "at most three, then +N" rule stays.
- Feedback: **ask** (whether the day now reads at a glance).
- Open question under Needs you: what a day shows where Our overlap and Unbooked evenings cover
  the same hours.

### B-115: Tracked metrics shade their event's hours

Tracked metrics (the user's own rules: Gym, Date nights, …) come from events, which can cover
part of a day. Today they show a gray icon.

- Open question under Needs you: an event is busy time, so its hours sit in the gap between free
  blocks, not inside one. Shade the event's hours there (gray, all-day events keep the icon), or
  keep the icon for every tracked metric.
- Feedback: **ask**.

## Not included

- Layers remembered across reloads.
- Any change to what a layer counts, or to the Defense rows.
- Mobile layouts (frozen).
