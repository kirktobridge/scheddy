import { addDays, differenceInCalendarDays, format, startOfWeek } from 'date-fns'
import type { GEvent } from '../api/calendar'
import type { Cadence } from '../store/settings'

/**
 * Rituals (B-20): a keyword rule with a target rhythm. Two shapes share the
 * `Cadence` model:
 *  - **quota**: `count` times per `every` weeks ("gym 3× a week"), counted per
 *    calendar period (weeks start Sunday, like weekKey);
 *  - **interval**: once every `every` days/weeks ("call mom every 3 weeks"),
 *    measured from the last match.
 * Pure: callers pass the rule's matched events and a ranked list of free days.
 * Deliberately no streaks or failure states — the most it says is "1 of 3".
 */

export interface QuotaRhythm {
  kind: 'quota'
  target: number
  /** Matches already past in this period. */
  done: number
  /** Matches still ahead in this period (on the calendar, not yet happened). */
  planned: number
  /** Times still unbooked this period: max(0, target − done − planned). */
  open: number
  /** First and last day of the current period (yyyy-MM-dd). */
  periodStart: string
  periodEnd: string
  /** Days left in the period, today included. */
  daysLeft: number
  /** Best free day to book the next one, within the period; null if none needed/available. */
  suggestion: string | null
}

export interface IntervalRhythm {
  kind: 'interval'
  /** Interval length in days. */
  everyDays: number
  last: string | null
  next: string | null
  daysSince: number | null
  /** Days until due (0 = due today); negative when past due. Null with no history. */
  dueIn: number | null
  /** Past due with nothing scheduled — a soft nudge, never a streak break. */
  overdue: boolean
  suggestion: string | null
}

export type Rhythm = QuotaRhythm | IntervalRhythm

/** A cadence is usable when `every` is a positive integer and `count` (if set) too. */
export function validCadence(c: unknown): c is Cadence {
  if (typeof c !== 'object' || c === null) return false
  const { every, unit, count } = c as Record<string, unknown>
  if (typeof every !== 'number' || !Number.isInteger(every) || every < 1) return false
  if (unit !== 'days' && unit !== 'weeks') return false
  if (count !== undefined && (typeof count !== 'number' || !Number.isInteger(count) || count < 1)) return false
  return true
}

/** Quota when a count is set (only meaningful per weeks); interval otherwise. */
export function isQuota(c: Cadence): boolean {
  return c.count !== undefined && c.unit === 'weeks'
}

/** Short human phrase for a cadence: "3× a week", "2× every 2 weeks", "every 3 weeks", "every 10 days". */
export function cadenceLabel(c: Cadence): string {
  if (isQuota(c)) {
    const per = c.every === 1 ? 'a week' : `every ${c.every} weeks`
    return `${c.count}× ${per}`
  }
  if (c.every === 1) return c.unit === 'weeks' ? 'weekly' : 'daily'
  return `every ${c.every} ${c.unit}`
}

function eventStart(ev: GEvent): Date | null {
  if (ev.status === 'cancelled') return null
  const iso = ev.start?.dateTime ?? (ev.start?.date ? ev.start.date + 'T00:00:00' : null)
  return iso ? new Date(iso) : null
}

const ymd = (d: Date) => format(d, 'yyyy-MM-dd')

/**
 * Current period for a quota: weeks start Sunday; multi-week periods are
 * anchored to a fixed Sunday epoch so they don't drift with "now".
 */
export function quotaPeriod(now: Date, everyWeeks: number): { start: Date; end: Date } {
  const week = startOfWeek(now)
  const epoch = startOfWeek(new Date(2024, 0, 7)) // a Sunday
  const weeks = Math.floor(differenceInCalendarDays(week, epoch) / 7)
  const offset = ((weeks % everyWeeks) + everyWeeks) % everyWeeks
  const start = addDays(week, -7 * offset)
  return { start, end: addDays(start, 7 * everyWeeks - 1) }
}

/**
 * The rhythm for one cadenced rule.
 * @param matched events the rule matched (any range; ones outside the period are ignored for quotas)
 * @param freeDays candidate days (yyyy-MM-dd), best first — e.g. rankFreeDays output
 */
export function computeRhythm(cadence: Cadence, matched: GEvent[], now: Date, freeDays: string[] = []): Rhythm | null {
  if (!validCadence(cadence)) return null
  const today = ymd(now)
  const starts = matched.map(eventStart).filter((d): d is Date => d !== null)
  const matchedDays = new Set(starts.map(ymd))
  // A suggestion: the best-ranked free day in [from, to] that doesn't already hold a match.
  const pick = (from: string, to: string | null) =>
    freeDays.find((d) => d >= from && (to === null || d <= to) && !matchedDays.has(d)) ?? null

  if (isQuota(cadence)) {
    const target = cadence.count!
    const { start, end } = quotaPeriod(now, cadence.every)
    const periodStart = ymd(start)
    const periodEnd = ymd(end)
    let done = 0
    let planned = 0
    for (const s of starts) {
      const day = ymd(s)
      if (day < periodStart || day > periodEnd) continue
      if (s.getTime() <= now.getTime()) done++
      else planned++
    }
    const open = Math.max(0, target - done - planned)
    return {
      kind: 'quota',
      target,
      done,
      planned,
      open,
      periodStart,
      periodEnd,
      daysLeft: differenceInCalendarDays(end, now) + 1,
      suggestion: open > 0 ? pick(today, periodEnd) : null,
    }
  }

  const everyDays = cadence.every * (cadence.unit === 'weeks' ? 7 : 1)
  let last: Date | null = null
  let next: Date | null = null
  for (const s of starts) {
    if (s.getTime() <= now.getTime()) {
      if (!last || s > last) last = s
    } else if (!next || s < next) next = s
  }
  const daysSince = last ? differenceInCalendarDays(now, last) : null
  const dueIn = daysSince !== null ? everyDays - daysSince : null
  const overdue = !next && dueIn !== null && dueIn < 0
  // Already booked → no suggestion. Otherwise suggest before it's due, or the
  // soonest good day once past due / with no history.
  let suggestion: string | null = null
  if (!next) {
    const due = dueIn !== null && dueIn >= 0 ? ymd(addDays(now, dueIn)) : null
    suggestion = pick(today, due) ?? (due ? null : pick(today, null))
  }
  return {
    kind: 'interval',
    everyDays,
    last: last ? ymd(last) : null,
    next: next ? ymd(next) : null,
    daysSince,
    dueIn,
    overdue,
    suggestion,
  }
}
