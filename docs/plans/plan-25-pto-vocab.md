# Plan 25: One word for time off — PTO

**Backlog items:** B-58, B-59
**Track:** tweak (from the 2026-12-28 UAT of B-54, issue #67)

## Goal

In the user's words:

- "The little 'PTO' chip that shows up on the PTO day, let's have the text white
  and the pill color match the color for 'Leave' (currently some orange). Keep
  that color linked."
- "We need to standardize vocab. PTO is personal time off, basically same thing
  as vacation. Leave is basically PTO as well. Let's just call everything PTO
  since it's short and simple."

## B-58: PTO tag in the PTO colour

The calendar tag (`PtoTag` in [FreeCalendar.tsx](../../src/components/FreeCalendar.tsx))
is dark slate with white text today. The day-list chip for that kind
(`KIND_CHIP.leave` in [dayKinds.ts](../../src/components/dayKinds.ts)) is pale
amber with dark amber text.

- Add `KIND_TAG: Record<DayKind, string>` to `dayKinds.ts`, next to `KIND_CHIP`
  and `KIND_SHADE`, so all of one kind's colours sit in one place. The leave
  entry is a solid amber that white text reads on: `bg-amber-600 text-white`
  in both themes (amber-600 also stands out on the amber-300/700 window shade
  from Show days). Add a comment saying the tag, chip and shade must keep the
  same hue.
- `PtoTag` uses `KIND_TAG.leave` in place of its own colours. Shape, size and
  position don't change.
- "Linked" means one place to change: if the leave hue moves later, the chip,
  shade and tag move together. A test checks that `KIND_TAG.leave` and
  `KIND_CHIP.leave` use the same colour family (both contain `amber-`, or
  whatever the hue is), so they can't drift apart without a failing test.

## B-59: Call it PTO everywhere

Only text the user sees changes. Internal names (`leave*` settings keys,
`DayKind 'leave'`, `leave.ts`) stay, so saved settings and exports keep working.

Change these to say PTO:

- Day-list chip: `KIND_LABEL.leave` "Leave" → "PTO".
- Trip card stat block ([TripResults.tsx](../../src/components/TripResults.tsx)):
  "No leave" → "No PTO"; the screen-reader text "of leave" → "of PTO";
  "Lowest later (planned leave)" → "Lowest later (planned PTO)"; "Planned time
  off during the trip" → "Planned PTO during the trip".
- Settings → Availability ([AvailabilityPanel.tsx](../../src/pages/settings/AvailabilityPanel.tsx)):
  section "Time off" → "PTO"; "Words that mark time off" → "Words that mark
  PTO"; help texts say "PTO day" / "PTO" wherever they say "leave day", "leave"
  (the noun) or "time off".
- Calendars help ([CalendarsPanel.tsx](../../src/pages/settings/CalendarsPanel.tsx)):
  "doesn't count them as leave" → "doesn't count them as PTO".
- Any other on-screen "leave" or "time off" meaning PTO (grep `src/` for
  `leave` and `time off` inside strings and JSX text). The verb ("Leave blank")
  stays.
- The default "Words that mark PTO" value stays `PTO, OOO, vacation, trip`:
  those are words found in event titles, not app vocabulary.
- Update tests that look for the old words.

Docs: in docs/ARCHITECTURE.md and docs/VISION.md, write PTO where they describe
what the user sees. Code comments can stay.

## Status

- **B-58 shipped 2026-12-28.** `KIND_TAG` added to `dayKinds.ts` with
  `leave: 'bg-amber-600 text-white'`; `PtoTag` uses it. Small extension: the
  other kinds got tag entries too (sky/violet/emerald-600, white text) so the
  record is complete and the hue test (`tests/dayKinds.test.ts`) checks tag,
  chip *and* shade share one hue for every kind, not just leave. Only the
  leave tag is drawn today. The B-55 DOM test also asserts the tag carries
  `KIND_TAG.leave`.
- **B-59 shipped 2026-12-28.** Every string listed above changed as planned.
  One addition the grep turned up: the math popover's trip line "(2 already
  planned off)" now reads "(2 already planned as PTO)". The verb "leave" stays
  ("Leave blank", "leave you short", "leave it free"). A new DOM test checks the
  whole Availability panel, explainers included, has no "time off" and no
  noun "leave"; the browser-check shots expect "PTO" and "Words that mark PTO".
  VISION.md had no user-facing "leave"; ARCHITECTURE.md gained a note that the
  code says "leave" and the UI says "PTO".
- **Remaining:** nothing.

## Out of scope

- Renaming settings keys, types or files (`leave*`), which would need a
  migration for saved settings and exports.
- Any change to how PTO is counted.
