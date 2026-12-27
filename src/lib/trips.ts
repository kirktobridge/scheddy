import { addDays, format, isWeekend, startOfDay } from 'date-fns'
import type { GEvent } from '../api/calendar'
import { atTime, type BusyInterval } from './availability'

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
   * Dates blocked outright regardless of timed busy. Trip search always treats
   * all-day events as blocking (see allDayDates), independent of the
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

/**
 * Dates covered by opaque, non-cancelled all-day events (Google's end.date is
 * exclusive). A booked trip or "out of office" is usually all-day, so these
 * always block trip search.
 */
export function allDayDates(events: GEvent[]): Set<string> {
  const out = new Set<string>()
  for (const ev of events) {
    if (ev.status === 'cancelled' || ev.transparency === 'transparent') continue
    if (!ev.start?.date || !ev.end?.date) continue
    const end = parse(ev.end.date)
    for (let day = parse(ev.start.date); day < end; day = addDays(day, 1)) out.add(ymd(day))
  }
  return out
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

