import { addDays, format, isWeekend, startOfDay } from 'date-fns'
import type { GEvent } from '../api/calendar'
import { atTime, mergeIntervals, type BusyInterval } from './availability'
import { buildBusy, matchRule } from './metrics'
import type { MetricRule } from '../store/settings'

/**
 * Trip finder (B-17 / Plan 8): runs of consecutive days that are clear enough
 * to go away. Pure, like availability.ts — callers hand in merged busy
 * intervals (for "Both of us", the merge of both people's busy plus joint).
 */

export interface TripOpts {
  /** Trip length in days (the window each run is scored on). */
  days: number
  /** Waking hours ("HH:mm") — busy time outside them doesn't block a day. */
  waking?: { start: string; end: string }
  /**
   * Lenient mode: busy blocks shorter than this (within waking hours) don't
   * block a day — a dentist visit isn't a trip blocker. 0 = strict (default).
   */
  ignoreUnderMs?: number
  /**
   * Dates blocked outright regardless of timed busy. Trip search treats
   * one-off all-day events as blocking (see allDayDates), independent of the
   * slot-level `blockAllDayEvents` setting.
   */
  blocked?: Set<string>
  /** Public holidays (yyyy-MM-dd) — weekdays that don't cost a leave day. */
  holidays?: Set<string>
}

export interface TripRun {
  /** Maximal clear run, inclusive yyyy-MM-dd. */
  start: string
  end: string
  length: number
  /** Best `days`-long window inside the run (fewest leave days, most slack). */
  best: { start: string; end: string; leaveDays: number }
  /**
   * Clear days on the tighter side of the best window, within the run —
   * breathing room before leaving / after getting back.
   */
  slack: number
}

export const LENIENT_MS = 60 * 60 * 1000
const DEFAULT_WAKING = { start: '08:00', end: '22:00' }

const ymd = (day: Date) => format(day, 'yyyy-MM-dd')
const parse = (date: string) => new Date(date + 'T12:00:00')

/** Each yyyy-MM-dd an all-day event covers (Google's end.date is exclusive). */
function coveredDates(ev: GEvent, out: Set<string>) {
  if (!ev.start?.date || !ev.end?.date) return
  const end = parse(ev.end.date)
  for (let day = parse(ev.start.date); day < end; day = addDays(day, 1)) out.add(ymd(day))
}

const eventKey = (ev: GEvent): string => ev.iCalUID ?? `${ev.calendarId}/${ev.id}`

/** Which all-day events block trip search, by date (see allDayDates). */
export interface AllDayBlockers {
  /** yyyy-MM-dd → titles of the all-day events blocking it. */
  blocking: Map<string, string[]>
  /** yyyy-MM-dd → titles of recurring all-day events skipped there (B-29). */
  skipped: Map<string, string[]>
}

const push = (m: Map<string, string[]>, ev: GEvent) => {
  const dates = new Set<string>()
  coveredDates(ev, dates)
  const title = ev.summary?.trim() || '(untitled)'
  for (const date of dates) {
    const list = m.get(date) ?? []
    if (!list.includes(title)) list.push(title)
    m.set(date, list)
  }
}

/**
 * allDayDates with reasons: the blocking events per date, plus the recurring
 * instances that were skipped (so the empty state can name both).
 */
export function allDayBlockers(events: GEvent[], rules: MetricRule[] = []): AllDayBlockers {
  const freed = new Set<string>()
  const forced = new Set<string>()
  for (const rule of rules) {
    if (!rule.allDay) continue
    for (const ev of matchRule(events, rule)) (rule.allDay === 'free' ? freed : forced).add(eventKey(ev))
  }
  const blocking = new Map<string, string[]>()
  const skipped = new Map<string, string[]>()
  for (const ev of events) {
    if (ev.status === 'cancelled') continue
    const k = eventKey(ev)
    if (forced.has(k)) { push(blocking, ev); continue }
    if (freed.has(k)) continue
    // Recurring all-day instances are reminders ("Trash day"), not trips.
    if (ev.recurringEventId) { push(skipped, ev); continue }
    push(blocking, ev)
  }
  return { blocking, skipped }
}

/**
 * Dates covered by non-cancelled, one-off all-day events. A booked trip or
 * "out of office" is usually all-day, so these block trip search.
 * Transparency is deliberately ignored: Google marks new all-day events "Free"
 * by default, so a real "Trip to Tokyo" is usually transparent. Recurring
 * instances (`recurringEventId`) are skipped: a weekly "Trash day" is a
 * reminder, not a trip (B-29). Keyword rules win both ways: `allDay: 'block'`
 * makes any matched event block (recurring too), `allDay: 'free'` frees a
 * one-off ('block' wins if both match). Rules match the raw events — pass them
 * *before* applyRuleOverrides.
 */
export function allDayDates(events: GEvent[], rules: MetricRule[] = []): Set<string> {
  return new Set(allDayBlockers(events, rules).blocking.keys())
}

/** Event streams feeding Getaway's all-day blockers (see tripAllDayEvents). */
export interface TripAllDayStreams {
  own: GEvent[]
  joint: GEvent[]
  /** Partner's blocking calendars (used only when `mutual`). */
  partner: GEvent[]
  /** Partner's work calendars (used only when `mutual`). */
  partnerWork: GEvent[]
  mutual: boolean
  holidayCalendarIds: string[]
}

/**
 * The raw events whose all-day entries can block a trip: mine, joint, and in
 * "Both of us" the partner's blocking *and* work calendars — a conference on
 * their work calendar blocks a mutual trip even though their timed work
 * doesn't (B-30). Holiday calendars are left out (their dates are days off).
 * Deduped by calendar + id, since one calendar can sit in several roles.
 */
export function tripAllDayEvents(s: TripAllDayStreams): GEvent[] {
  const holidayIds = new Set(s.holidayCalendarIds)
  const seen = new Set<string>()
  const out: GEvent[] = []
  const streams = s.mutual ? [s.own, s.joint, s.partner, s.partnerWork] : [s.own, s.joint]
  for (const stream of streams) {
    for (const ev of stream) {
      if (ev.calendarId && holidayIds.has(ev.calendarId)) continue
      const k = `${ev.calendarId}/${ev.id}`
      if (seen.has(k)) continue
      seen.add(k)
      out.push(ev)
    }
  }
  return out
}

/**
 * Days off from public-holiday calendars. Ignores transparency (Google's
 * holiday calendars return every event as Free) but skips observances
 * (Valentine's Day, Halloween), which Google tags "Observance" in the
 * description — they aren't days off.
 */
export function holidayDates(events: GEvent[]): Set<string> {
  const out = new Set<string>()
  for (const ev of events) {
    if (ev.status === 'cancelled') continue
    if (/^\s*observance\b/i.test(ev.description ?? '')) continue
    coveredDates(ev, out)
  }
  return out
}

/**
 * Timed work that blocks a trip: the parts of shifts that fall on a weekend or
 * a holiday (B-31). Trip search otherwise ignores timed work, because taking
 * leave clears it — but those days cost no leave, so a Saturday shift really
 * is in the way. `workEvents` are raw events from work calendars (mine or the
 * partner's); keyword rules apply as usual. All-day work events are left to
 * allDayDates. `holidays` should be holidayDates() — only configured holiday
 * calendars count, so a shift on an unconfigured holiday is a normal workday.
 * Intervals are clipped to those days, so a Friday night shift that runs past
 * midnight only blocks the Saturday part.
 */
export function workOnDaysOff(workEvents: GEvent[], rules: MetricRule[], holidays: Set<string> = new Set()): BusyInterval[] {
  const timed = workEvents.filter((ev) => ev.start?.dateTime && ev.end?.dateTime)
  const out: BusyInterval[] = []
  for (const b of buildBusy(timed, { rules, allDay: false })) {
    for (let day = startOfDay(b.start); day < b.end; day = addDays(day, 1)) {
      if (!isWeekend(day) && !holidays.has(ymd(day))) continue
      const next = addDays(day, 1)
      const start = b.start > day ? b.start : day
      const end = b.end < next ? b.end : next
      if (start < end) out.push({ start, end })
    }
  }
  return mergeIntervals(out)
}

/** Whether `day`'s waking hours are clear enough for a trip. `busy` must be merged. */
export function isTripDay(busy: BusyInterval[], day: Date, opts: Omit<TripOpts, 'days'> = {}): boolean {
  if (opts.blocked?.has(ymd(day))) return false
  const waking = opts.waking ?? DEFAULT_WAKING
  const from = atTime(day, waking.start).getTime()
  const to = atTime(day, waking.end).getTime()
  const ignore = opts.ignoreUnderMs ?? 0
  for (const b of busy) {
    if (b.end.getTime() <= from) continue
    if (b.start.getTime() >= to) break
    // A block that spills past waking hours (an overnight flight) counts at
    // full length, so lenient mode only forgives genuinely short events.
    if (b.end.getTime() - b.start.getTime() >= ignore) return false
  }
  return true
}

/** Weekdays in [start, end] (inclusive) that aren't holidays. */
export function leaveDaysNeeded(start: string, end: string, holidays?: Set<string>): number {
  let n = 0
  for (let day = parse(start); day <= parse(end); day = addDays(day, 1)) {
    if (!isWeekend(day) && !holidays?.has(ymd(day))) n++
  }
  return n
}

/** Why a day isn't a trip day. */
export type BlockReason =
  | { date: string; kind: 'allDay'; titles: string[] }
  | { date: string; kind: 'busy'; start: Date; end: Date }

/** A clear run shorter than asked, with the blocked days that end it. */
export interface NearMiss {
  start: string
  end: string
  length: number
  blockers: BlockReason[]
  /** Recurring all-day events skipped inside the run (not counted as blockers). */
  skipped: { date: string; titles: string[] }[]
}

/** Why `day` fails isTripDay, or null when it's a trip day. `busy` must be sorted+merged. */
export function blockReason(
  busy: BusyInterval[],
  day: Date,
  opts: Omit<TripOpts, 'days'>,
  allDay?: Map<string, string[]>,
): BlockReason | null {
  const date = ymd(day)
  if (opts.blocked?.has(date)) return { date, kind: 'allDay', titles: allDay?.get(date) ?? [] }
  const waking = opts.waking ?? DEFAULT_WAKING
  const from = atTime(day, waking.start).getTime()
  const to = atTime(day, waking.end).getTime()
  const ignore = opts.ignoreUnderMs ?? 0
  let lo = Infinity
  let hi = -Infinity
  for (const b of busy) {
    if (b.end.getTime() <= from) continue
    if (b.start.getTime() >= to) break
    if (b.end.getTime() - b.start.getTime() < ignore) continue
    lo = Math.min(lo, Math.max(b.start.getTime(), from))
    hi = Math.max(hi, Math.min(b.end.getTime(), to))
  }
  return lo < hi ? { date, kind: 'busy', start: new Date(lo), end: new Date(hi) } : null
}

/**
 * The longest clear runs in [from, to] (any length), for when findFreeRuns
 * finds none: up to `limit`, longest first then earliest, each with the
 * blocked day before and after it and the skipped recurring events inside it.
 */
export function nearMisses(
  busy: BusyInterval[],
  from: Date,
  to: Date,
  opts: Omit<TripOpts, 'days'>,
  allDay?: AllDayBlockers,
  limit = 3,
): NearMiss[] {
  const sorted = [...busy].sort((a, b) => a.start.getTime() - b.start.getTime())
  const first = startOfDay(from)
  const last = startOfDay(to)
  const days: Date[] = []
  for (let day = first; day <= last; day = addDays(day, 1)) days.push(day)
  const reasons = days.map((day) => blockReason(sorted, day, opts, allDay?.blocking))
  const runs: { i: number; length: number }[] = []
  for (let i = 0; i < days.length; ) {
    if (reasons[i]) { i++; continue }
    let j = i
    while (j < days.length && !reasons[j]) j++
    runs.push({ i, length: j - i })
    i = j
  }
  runs.sort((a, b) => b.length - a.length || a.i - b.i)
  return runs.slice(0, limit).map(({ i, length }) => {
    const blockers = [reasons[i - 1], reasons[i + length]].filter((r): r is BlockReason => !!r)
    const skipped: NearMiss['skipped'] = []
    for (let k = i; k < i + length; k++) {
      const titles = allDay?.skipped.get(ymd(days[k]))
      if (titles) skipped.push({ date: ymd(days[k]), titles })
    }
    return { start: ymd(days[i]), end: ymd(days[i + length - 1]), length, blockers, skipped }
  })
}

/**
 * Titles of the recurring all-day events skipped inside any of `runs` (B-37):
 * deduplicated, in date order. These are what would have blocked the found
 * trips had they not repeated, so the results can say "Ignored: Trash day".
 */
export function ignoredInRuns(runs: { start: string; end: string }[], skipped: Map<string, string[]>): string[] {
  const dates = [...skipped.keys()]
    .filter((d) => runs.some((r) => r.start <= d && d <= r.end))
    .sort()
  return [...new Set(dates.flatMap((d) => skipped.get(d) ?? []))]
}

/**
 * Maximal runs of ≥ `opts.days` consecutive trip days in [from, to] (whole
 * days, inclusive), each scored by its best `days`-long window. Ranked: fewest
 * leave days, then most slack, then earliest.
 */
export function findFreeRuns(busy: BusyInterval[], from: Date, to: Date, opts: TripOpts): TripRun[] {
  const n = Math.max(1, Math.floor(opts.days))
  const sorted = [...busy].sort((a, b) => a.start.getTime() - b.start.getTime())
  const raw: { start: Date; length: number }[] = []
  let runStart: Date | null = null
  let len = 0
  const last = startOfDay(to)
  for (let day = startOfDay(from); day <= last; day = addDays(day, 1)) {
    if (isTripDay(sorted, day, opts)) {
      if (!runStart) runStart = day
      len++
    } else {
      if (runStart && len >= n) raw.push({ start: runStart, length: len })
      runStart = null
      len = 0
    }
  }
  if (runStart && len >= n) raw.push({ start: runStart, length: len })

  const runs = raw.map(({ start, length }): TripRun => {
    let best: { offset: number; leaveDays: number; slack: number } | null = null
    for (let offset = 0; offset + n <= length; offset++) {
      const leaveDays = leaveDaysNeeded(ymd(addDays(start, offset)), ymd(addDays(start, offset + n - 1)), opts.holidays)
      const slack = Math.min(offset, length - n - offset)
      if (!best || leaveDays < best.leaveDays || (leaveDays === best.leaveDays && slack > best.slack)) {
        best = { offset, leaveDays, slack }
      }
    }
    const b = best!
    return {
      start: ymd(start),
      end: ymd(addDays(start, length - 1)),
      length,
      best: { start: ymd(addDays(start, b.offset)), end: ymd(addDays(start, b.offset + n - 1)), leaveDays: b.leaveDays },
      slack: b.slack,
    }
  })

  return runs.sort(
    (a, b) => a.best.leaveDays - b.best.leaveDays || b.slack - a.slack || a.best.start.localeCompare(b.best.start),
  )
}

