import { addDays, differenceInCalendarDays, endOfMonth, format, isWeekend, startOfDay, startOfMonth, startOfWeek } from 'date-fns'
import type { GEvent } from '../api/calendar'
import { DATE_RANK_FACTORS, type DateRankFactor, type MetricRule, type Settings } from '../store/settings'
import {
  atTime,
  blockedDates,
  dayIsolation,
  daySpan,
  freeGaps,
  mergeIntervals,
  type BusyInterval,
  type WindowKey,
  type Windows,
} from './availability'

/** yyyy-MM-dd for every day in [start, end] (inclusive). */
export function datesInRange(start: Date, end: Date): string[] {
  const out: string[] = []
  for (let d = startOfDay(start); d.getTime() <= end.getTime(); d = addDays(d, 1)) {
    out.push(format(d, 'yyyy-MM-dd'))
  }
  return out
}

/** Longest interval in a list, in ms (0 when empty). */
export function longestGapMs(gaps: BusyInterval[]): number {
  let max = 0
  for (const g of gaps) max = Math.max(max, g.end.getTime() - g.start.getTime())
  return max
}

/**
 * Free stretches both partners share within [from, to). A moment is free for
 * both iff it is busy for neither, so the mutual-free time is exactly the free
 * gaps of the union of both busy sets.
 */
export function overlapFreeGaps(
  myBusy: BusyInterval[],
  partnerBusy: BusyInterval[],
  from: Date,
  to: Date,
): BusyInterval[] {
  return freeGaps(mergeIntervals([...myBusy, ...partnerBusy]), from, to)
}

/** Longest mutual free stretch (ms) for a date, measured over its waking-day span. */
export function overlapLongestMs(
  myBusy: BusyInterval[],
  partnerBusy: BusyInterval[],
  windows: Windows,
  date: string,
  dayStart?: string,
): number {
  const span = daySpan(windows, date, dayStart)
  if (!span) return 0
  return longestGapMs(overlapFreeGaps(myBusy, partnerBusy, span.start, span.end))
}

/** Longest mutual free stretch (ms) inside one named window on a date (0 if the window is missing). */
export function overlapInWindowMs(
  myBusy: BusyInterval[],
  partnerBusy: BusyInterval[],
  windows: Windows,
  windowKey: WindowKey,
  date: string,
): number {
  const win = windows[windowKey]
  if (!win) return 0
  const day = new Date(date + 'T00:00:00')
  return longestGapMs(overlapFreeGaps(myBusy, partnerBusy, atTime(day, win.start), atTime(day, win.end)))
}

/** Map of date → longest mutual free stretch (ms), for each requested date. */
export function overlapByDate(
  myBusy: BusyInterval[],
  partnerBusy: BusyInterval[],
  windows: Windows,
  dates: string[],
  dayStart?: string,
): Map<string, number> {
  const out = new Map<string, number>()
  for (const date of dates) {
    out.set(date, overlapLongestMs(myBusy, partnerBusy, windows, date, dayStart))
  }
  return out
}

/** Dates from `overlap` whose longest mutual free stretch is at least `minMs`. */
export function overlapDates(overlap: Map<string, number>, minMs: number): Set<string> {
  const out = new Set<string>()
  for (const [date, ms] of overlap) if (ms + 1e-9 >= minMs) out.add(date)
  return out
}

/** Active dates where the partner isn't working (no work-calendar event that day). */
export function notWorkingDates(partnerWorkBusy: BusyInterval[], dates: string[]): Set<string> {
  const working = blockedDates(partnerWorkBusy)
  return new Set(dates.filter((d) => !working.has(d)))
}

/** Week bucket (the week's Sunday, yyyy-MM-dd) a date falls in. */
export function weekKey(date: string): string {
  return format(startOfWeek(new Date(date + 'T12:00:00')), 'yyyy-MM-dd')
}

/**
 * The metric rule used for date detection (B-72): the rule picked in Settings.
 * An empty id means "None": nothing counts as a date. When the picked id is
 * missing (e.g. the rule was recreated with a new id while dateRuleId still
 * points at the deleted default), fall back to a rule that looks date-related
 * by name or keyword. There's no first-rule fallback: that rule ("Call mom",
 * "Gym") isn't about dates, so it would nag as an overdue date.
 */
export function resolveDateRule(rules: MetricRule[], dateRuleId: string): MetricRule | undefined {
  if (!dateRuleId) return undefined
  return rules.find((r) => r.id === dateRuleId) ?? rules.find((r) => /date/i.test(r.name) || /date/i.test(r.keyword))
}

/** An event's start as a Date (timed or all-day), or null if it has no start. */
function eventStart(ev: GEvent): Date | null {
  if (ev.status === 'cancelled') return null
  const iso = ev.start?.dateTime ?? (ev.start?.date ? ev.start.date + 'T00:00:00' : null)
  return iso ? new Date(iso) : null
}

/** Week buckets that already contain at least one scheduled date event. */
export function weeksWithDateEvent(dateEvents: GEvent[]): Set<string> {
  const out = new Set<string>()
  for (const ev of dateEvents) {
    const start = eventStart(ev)
    if (!start) continue
    out.add(format(startOfWeek(start), 'yyyy-MM-dd'))
  }
  return out
}

/** Most recent date event at or before `now` (yyyy-MM-dd), or null if none. */
export function lastDateEvent(dateEvents: GEvent[], now: Date): string | null {
  let best: Date | null = null
  for (const ev of dateEvents) {
    const start = eventStart(ev)
    if (!start || start.getTime() > now.getTime()) continue
    if (!best || start.getTime() > best.getTime()) best = start
  }
  return best ? format(best, 'yyyy-MM-dd') : null
}

/** Soonest date event strictly after `now` (yyyy-MM-dd), or null if none. */
export function nextDateEvent(dateEvents: GEvent[], now: Date): string | null {
  let best: Date | null = null
  for (const ev of dateEvents) {
    const start = eventStart(ev)
    if (!start || start.getTime() <= now.getTime()) continue
    if (!best || start.getTime() < best.getTime()) best = start
  }
  return best ? format(best, 'yyyy-MM-dd') : null
}

export interface DateRankOpts {
  count: number
  isolationWindow: number
  /** Day-type bias: prefer weekends, prefer weekdays, or treat both equally. */
  preference: 'weekend' | 'weekday' | 'either'
  /** When true, days the partner is off work rank above days they work. */
  favorPartnerOff?: boolean
  /** Dates (yyyy-MM-dd) the partner isn't working — used when favorPartnerOff. */
  partnerOff?: Set<string>
  /** Precedence of the ranking factors (highest first). Defaults to the canonical order. */
  order?: DateRankFactor[]
}

/** Valid factors, de-duped, in the given order, with any missing ones appended. */
export function normalizeRankOrder(order?: DateRankFactor[]): DateRankFactor[] {
  const seen = new Set<DateRankFactor>()
  const out: DateRankFactor[] = []
  for (const f of order ?? []) if (DATE_RANK_FACTORS.includes(f) && !seen.has(f)) (seen.add(f), out.push(f))
  for (const f of DATE_RANK_FACTORS) if (!seen.has(f)) out.push(f)
  return out
}

/**
 * Picks date candidates, at most one per week and never on back-to-back days.
 * Candidates are first ranked lexicographically — partner's days off first (when
 * favorPartnerOff), then most isolated from any blocking event (distance from
 * either partner's commitments), then the configured day-type bias, then most
 * mutual free time, then earliest — and then walked best-first: a day is taken
 * only if its week has no pick yet and it isn't adjacent to one already taken. So
 * each week contributes its single best day, spaced out. Returns up to `count`.
 */
export function rankDateCandidates(
  eligible: string[],
  overlap: Map<string, number>,
  blocked: Set<string>,
  opts: DateRankOpts,
): string[] {
  const isWknd = (date: string) => (isWeekend(new Date(date + 'T12:00:00')) ? 1 : 0)
  // +1 to a day in the preferred bucket so it sorts ahead; 0 when no preference.
  const dayBias = (date: string) =>
    opts.preference === 'weekend' ? isWknd(date) : opts.preference === 'weekday' ? 1 - isWknd(date) : 0
  const score: Record<DateRankFactor, (date: string) => number> = {
    partnerOff: (date) => (opts.favorPartnerOff && opts.partnerOff?.has(date) ? 1 : 0),
    isolation: (date) => dayIsolation(date, blocked, opts.isolationWindow),
    dayType: dayBias,
    overlap: (date) => overlap.get(date) ?? 0,
  }
  const factors = normalizeRankOrder(opts.order)
  const ranked = [...eligible].sort((a, b) => {
    for (const f of factors) {
      const diff = score[f](b) - score[f](a)
      if (diff) return diff
    }
    return a.localeCompare(b)
  })

  const picked: string[] = []
  const usedWeeks = new Set<string>()
  const adjacent = (a: string, b: string) =>
    Math.abs(differenceInCalendarDays(new Date(a + 'T12:00:00'), new Date(b + 'T12:00:00'))) <= 1
  for (const date of ranked) {
    if (picked.length >= opts.count) break
    if (usedWeeks.has(weekKey(date))) continue
    if (picked.some((p) => adjacent(p, date))) continue
    picked.push(date)
    usedWeeks.add(weekKey(date))
  }
  return picked
}

/** Settings the relationship overlays read. */
export type OverlaySettings = Pick<
  Settings,
  | 'windows'
  | 'dayStart'
  | 'overlapMinHours'
  | 'dateMinHours'
  | 'dateCandidateCount'
  | 'isolationWindowDays'
  | 'datePreference'
  | 'dateFavorPartnerOff'
  | 'dateRankOrder'
>

export interface OverlayInputs {
  /** My merged busy, work included. */
  combinedBusy: BusyInterval[]
  /** My work busy (for "both off" days). */
  workBusy: BusyInterval[]
  /** Joint-calendar busy — blocks both of us. */
  jointBusy: BusyInterval[]
  /** Partner busy with joint already folded in. */
  partnerBusy: BusyInterval[]
  partnerWorkBusy: BusyInterval[]
  /** Existing date events (booked weeks are skipped for candidates). */
  dateMatches: GEvent[]
  /** Horizon: [startMs, startMs + lookahead days]. */
  startMs: number
  lookahead: number
  /** Month whose days are scored (clamped to the horizon). */
  month: Date
  /** No date rule picked ("None", B-72): no date candidates at all. */
  noDateRule?: boolean
}

export interface RelationshipOverlays {
  notWorkingSet: Set<string>
  overlapSet: Set<string>
  overlapWeekendSet: Set<string>
  overlapWeeknightSet: Set<string>
  bothOffSet: Set<string>
  dateSet: Set<string>
  dateReasons: Map<string, string[]>
  overlapBusy: BusyInterval[]
  partnerBusy: BusyInterval[]
}

export function emptyOverlays(): RelationshipOverlays {
  return {
    notWorkingSet: new Set(),
    overlapSet: new Set(),
    overlapWeekendSet: new Set(),
    overlapWeeknightSet: new Set(),
    bothOffSet: new Set(),
    dateSet: new Set(),
    dateReasons: new Map(),
    overlapBusy: [],
    partnerBusy: [],
  }
}

/**
 * The partner's non-working days, days with enough mutual free time (and its
 * weekend / weeknight / both-off subsets), and the top date-night candidates
 * with human-readable reasons, for one month. Pure: the Free view's overlays
 * and the what-if simulation (B-22) both run it.
 */
export function computeRelationshipOverlays(
  input: OverlayInputs,
  s: OverlaySettings,
  partnerName: string,
): RelationshipOverlays {
  const HOUR = 60 * 60 * 1000
  const { combinedBusy, workBusy, jointBusy, partnerBusy, partnerWorkBusy, dateMatches, startMs, lookahead, month, noDateRule } = input
  const myBusy = mergeIntervals([...combinedBusy, ...jointBusy])
  // Count only the given month, clamped to the valid horizon (today → lookahead).
  const from = Math.max(startOfMonth(month).getTime(), startMs)
  const to = Math.min(endOfMonth(month).getTime(), addDays(new Date(startMs), lookahead).getTime())
  const dates = to >= from ? datesInRange(new Date(from), new Date(to)) : []

  const overlap = overlapByDate(myBusy, partnerBusy, s.windows, dates, s.dayStart)
  const notWorkingSet = notWorkingDates(partnerWorkBusy, dates)
  const overlapSet = overlapDates(overlap, s.overlapMinHours * HOUR)

  // Overlap subsets the highlight can be scoped to:
  const minMs = s.overlapMinHours * HOUR
  const isWknd = (d: string) => isWeekend(new Date(d + 'T12:00:00'))
  const myOff = notWorkingDates(workBusy, dates)
  const overlapWeekendSet = new Set(dates.filter((d) => isWknd(d) && overlapSet.has(d)))
  const overlapWeeknightSet = new Set(
    dates.filter((d) => !isWknd(d) && overlapInWindowMs(myBusy, partnerBusy, s.windows, 'evening', d) + 1e-9 >= minMs),
  )
  const bothOffSet = new Set(dates.filter((d) => myOff.has(d) && notWorkingSet.has(d)))

  // Date candidates: days with enough mutual free time, in weeks that don't
  // already have a date booked, ranked by isolation from either partner's
  // commitments, then weekends, then most mutual free time.
  const eligible = [...overlapDates(overlap, s.dateMinHours * HOUR)]
  const bookedWeeks = weeksWithDateEvent(dateMatches)
  const candidates = eligible.filter((d) => !bookedWeeks.has(weekKey(d)))
  const overlapBusy = mergeIntervals([...myBusy, ...partnerBusy])
  const blocked = blockedDates(overlapBusy)
  const dateSet = new Set(
    rankDateCandidates(candidates, overlap, blocked, {
      count: noDateRule ? 0 : s.dateCandidateCount,
      isolationWindow: s.isolationWindowDays,
      preference: s.datePreference,
      favorPartnerOff: s.dateFavorPartnerOff,
      partnerOff: notWorkingSet,
      order: s.dateRankOrder,
    }),
  )

  // Human-readable reasons a day was picked, shown as chips on the detail card.
  const dateReasons = new Map<string, string[]>()
  for (const dstr of dateSet) {
    const reasons: string[] = []
    if (s.dateFavorPartnerOff && notWorkingSet.has(dstr)) reasons.push(`${partnerName} off`)
    if (isWknd(dstr)) reasons.push('Weekend')
    const hrs = (overlap.get(dstr) ?? 0) / HOUR
    if (hrs > 0) reasons.push(`${Math.round(hrs * 10) / 10}h free together`)
    const iso = dayIsolation(dstr, blocked, s.isolationWindowDays)
    if (iso > 0) reasons.push(`${iso}+ day${iso === 1 ? '' : 's'} clear`)
    dateReasons.set(dstr, reasons)
  }
  return {
    notWorkingSet,
    overlapSet,
    overlapWeekendSet,
    overlapWeeknightSet,
    bothOffSet,
    dateSet,
    dateReasons,
    overlapBusy,
    partnerBusy,
  }
}
