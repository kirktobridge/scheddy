import { addDays, differenceInCalendarDays, format, isWeekend, startOfDay } from 'date-fns'
import type { GEvent } from '../api/calendar'
import { eventStart, fmtTime } from './format'

/** A window's name doubles as its identity and display label. */
export type WindowKey = string

export interface TimeWindow {
  /** "HH:mm" */
  start: string
  end: string
}

export type Windows = Record<WindowKey, TimeWindow>

export const DEFAULT_WINDOWS: Windows = {
  morning: { start: '08:00', end: '12:00' },
  afternoon: { start: '12:00', end: '17:00' },
  evening: { start: '17:00', end: '22:00' },
}

/** Window names ordered by start time (then name) for stable display. */
export function windowKeys(windows: Windows): WindowKey[] {
  return Object.keys(windows).sort(
    (a, b) => windows[a].start.localeCompare(windows[b].start) || a.localeCompare(b),
  )
}

export interface BusyInterval {
  start: Date
  end: Date
}

export interface Slot {
  /** yyyy-MM-dd */
  date: string
  window: WindowKey
  /** Longest contiguous free stretch within the window. */
  freeFrom: Date
  freeTo: Date
  fullyFree: boolean
  /** Longest free stretch as a fraction of the full window length. */
  freeRatio: number
  /** Set when a work event trims the front of the free stretch (see adjustForWork). */
  freeAfterWork?: boolean
}

/** Total free hours across a day's slots, rounded to one decimal (for display). */
export function freeHours(slots: Slot[]): number {
  const ms = slots.reduce((sum, s) => sum + (s.freeTo.getTime() - s.freeFrom.getTime()), 0)
  return Math.round((ms / 3_600_000) * 10) / 10
}

export function mergeIntervals(intervals: BusyInterval[]): BusyInterval[] {
  const sorted = [...intervals].sort((a, b) => a.start.getTime() - b.start.getTime())
  const merged: BusyInterval[] = []
  for (const cur of sorted) {
    const last = merged[merged.length - 1]
    if (last && cur.start.getTime() <= last.end.getTime()) {
      if (cur.end.getTime() > last.end.getTime()) last.end = cur.end
    } else {
      merged.push({ start: cur.start, end: cur.end })
    }
  }
  return merged
}

/**
 * Converts calendar events to merged busy intervals. Cancelled events never
 * block; transparent ("Free") timed events don't either. All-day events (bill
 * reminders etc.) block when `opts.allDay` is set globally OR the event's
 * calendar is listed in `opts.allDayCalendarIds` (the per-calendar opt-in),
 * whether marked Busy or Free — Google marks new all-day events Free by
 * default, so honoring that would make the setting a no-op (B-32). A keyword
 * rule with all-day "free" (`ruleFreed`, see applyRuleOverrides) still exempts.
 */
export function eventsToBusy(
  events: GEvent[],
  opts: { allDay?: boolean; allDayCalendarIds?: Set<string> } = {},
): BusyInterval[] {
  const busy: BusyInterval[] = []
  const allDayBlocks = (ev: GEvent) =>
    opts.allDay || (ev.calendarId != null && (opts.allDayCalendarIds?.has(ev.calendarId) ?? false))
  for (const ev of events) {
    if (ev.status === 'cancelled') continue
    if (ev.start?.dateTime && ev.end?.dateTime) {
      if (ev.transparency === 'transparent') continue
      const start = new Date(ev.start.dateTime)
      const end = new Date(ev.end.dateTime)
      if (end.getTime() <= start.getTime()) continue
      busy.push({ start, end })
    } else if (!ev.ruleFreed && allDayBlocks(ev) && ev.start?.date && ev.end?.date) {
      // Google encodes all-day end.date as exclusive (next midnight).
      const start = new Date(ev.start.date + 'T00:00:00')
      const end = new Date(ev.end.date + 'T00:00:00')
      if (end.getTime() <= start.getTime()) continue
      busy.push({ start, end })
    }
  }
  return mergeIntervals(busy)
}

export function atTime(day: Date, hm: string): Date {
  const [h, m] = hm.split(':').map(Number)
  const out = new Date(day)
  out.setHours(h, m, 0, 0)
  return out
}

/**
 * `busy` plus everything on `date` outside window `key` (B-114), so the free
 * time left is only the window's: the Unbooked evenings shading uses it to
 * shade just the free evening hours. An unknown window leaves `busy` as is.
 */
export function busyOutsideWindow(busy: BusyInterval[], windows: Windows, key: WindowKey, date: string): BusyInterval[] {
  const w = windows[key]
  if (!w) return busy
  const day = new Date(date + 'T00:00:00')
  const start = atTime(day, w.start)
  const end = atTime(day, w.end)
  if (end.getTime() <= start.getTime()) end.setDate(end.getDate() + 1)
  const before = new Date(day)
  before.setDate(before.getDate() - 1)
  const after = new Date(day)
  after.setDate(after.getDate() + 2)
  return mergeIntervals([...busy, { start: before, end: start }, { start: end, end: after }])
}

/** Free sub-intervals of [from, to) after removing merged busy intervals. */
export function freeGaps(busy: BusyInterval[], from: Date, to: Date): BusyInterval[] {
  const gaps: BusyInterval[] = []
  let cursor = from
  for (const b of busy) {
    if (b.end.getTime() <= cursor.getTime()) continue
    if (b.start.getTime() >= to.getTime()) break
    if (b.start.getTime() > cursor.getTime()) {
      gaps.push({ start: cursor, end: b.start })
    }
    if (b.end.getTime() > cursor.getTime()) cursor = b.end
  }
  if (cursor.getTime() < to.getTime()) gaps.push({ start: cursor, end: to })
  return gaps
}

export interface FindOpts {
  /** Fraction of the window that must be contiguously free. Default 0.75. */
  threshold?: number
  /** Slots (or parts of slots) before this moment don't count. */
  now?: Date
  windowFilter?: WindowKey[]
}

/**
 * Scans each day in [rangeStart, rangeEnd] and returns the window slots
 * (morning/afternoon/evening) whose longest contiguous free stretch is at
 * least `threshold` of the window. `busy` must be merged (use eventsToBusy).
 */
export function findFreeSlots(
  busy: BusyInterval[],
  windows: Windows,
  rangeStart: Date,
  rangeEnd: Date,
  opts: FindOpts = {},
): Slot[] {
  const threshold = opts.threshold ?? 0.75
  const now = opts.now ?? rangeStart
  const keys = opts.windowFilter ?? windowKeys(windows)
  const slots: Slot[] = []

  for (let day = startOfDay(rangeStart); day.getTime() <= rangeEnd.getTime(); day = addDays(day, 1)) {
    for (const key of keys) {
      const win = windows[key]
      if (!win) continue
      const ws = atTime(day, win.start)
      const we = atTime(day, win.end)
      const windowLen = we.getTime() - ws.getTime()
      if (windowLen <= 0) continue

      const effStart = new Date(Math.max(ws.getTime(), now.getTime(), rangeStart.getTime()))
      const effEnd = new Date(Math.min(we.getTime(), rangeEnd.getTime()))
      if (effEnd.getTime() <= effStart.getTime()) continue

      const gaps = freeGaps(busy, effStart, effEnd)
      if (gaps.length === 0) continue
      const longest = gaps.reduce((a, b) =>
        b.end.getTime() - b.start.getTime() > a.end.getTime() - a.start.getTime() ? b : a,
      )
      const longestLen = longest.end.getTime() - longest.start.getTime()
      const freeRatio = longestLen / windowLen
      if (freeRatio + 1e-9 < threshold) continue

      slots.push({
        date: format(day, 'yyyy-MM-dd'),
        window: key,
        freeFrom: longest.start,
        freeTo: longest.end,
        fullyFree: longest.start.getTime() === ws.getTime() && longest.end.getTime() === we.getTime(),
        freeRatio,
      })
    }
  }
  return slots
}

/** Every yyyy-MM-dd touched by a busy interval (all-day spans cover each day). */
export function blockedDates(busy: BusyInterval[]): Set<string> {
  const dates = new Set<string>()
  for (const b of busy) {
    for (let day = startOfDay(b.start); day.getTime() < b.end.getTime(); day = addDays(day, 1)) {
      dates.add(format(day, 'yyyy-MM-dd'))
    }
  }
  return dates
}

/**
 * How far (in days) the nearest blocking event sits from `date`, looking up to
 * `n` days each way and taking the smaller side. Each direction defaults to `n`
 * when nothing's blocked within the window (the "max window of concern"), so a
 * day with clear calendar on both sides scores `n`. `n <= 0` disables it (0).
 */
export function dayIsolation(date: string, blocked: Set<string>, n: number): number {
  if (n <= 0) return 0
  const base = new Date(date + 'T12:00:00')
  const reach = (dir: 1 | -1): number => {
    for (let k = 1; k <= n; k++) {
      if (blocked.has(format(addDays(base, dir * k), 'yyyy-MM-dd'))) return k
    }
    return n
  }
  return Math.min(reach(-1), reach(1))
}

/** Milliseconds of merged `busy` that fall within [from, to). */
export function busyOverlapMs(busy: BusyInterval[], from: Date, to: Date): number {
  const span = to.getTime() - from.getTime()
  if (span <= 0) return 0
  const free = freeGaps(busy, from, to).reduce((sum, g) => sum + (g.end.getTime() - g.start.getTime()), 0)
  return span - free
}

export interface RankOpts {
  count: number
  isolationWindow: number
  favorWeekends: boolean
  /**
   * When set, days where the partner is busy during the user's free windows are
   * preferred (so solo time lands while the partner is occupied, keeping shared-
   * free time open). Soft tiebreaker only — ranks below isolation and free time.
   */
  partnerBusy?: BusyInterval[]
  /**
   * A slot only counts toward the partner-busy factor when the partner covers at
   * least this fraction of its free stretch. Default 0.5. Ignored unless
   * `partnerBusy` is set.
   */
  partnerBusyMinRatio?: number
}

/**
 * Ranks free days for the "top N" picks, lexicographically: most isolated from
 * other blocking events first, then most total free time (bucketed to 30 min so
 * weekends can still break realistic ties), then (optionally) days the partner is
 * busy during the free windows, then weekends. Returns the top `count`, re-sorted
 * by date for calendar display.
 */
export function rankFreeDays(
  entries: [string, Slot[]][],
  blocked: Set<string>,
  opts: RankOpts,
): [string, Slot[]][] {
  return orderFreeDays(entries, blocked, opts)
    .slice(0, opts.count)
    .sort(([da], [db]) => da.localeCompare(db))
}

/** Every day in rankFreeDays' order, best first, uncapped (rituals' suggested slot, B-20). */
export function orderFreeDays(
  entries: [string, Slot[]][],
  blocked: Set<string>,
  opts: Omit<RankOpts, 'count'>,
): [string, Slot[]][] {
  const freeMs = (s: Slot[]) => s.reduce((sum, x) => sum + (x.freeTo.getTime() - x.freeFrom.getTime()), 0)
  const HALF_HOUR = 30 * 60 * 1000
  const freeBucket = (s: Slot[]) => Math.round(freeMs(s) / HALF_HOUR)
  const weekendRank = (date: string) => (isWeekend(new Date(date + 'T12:00:00')) ? 1 : 0)
  // Sum of partner-busy minutes across slots whose coverage clears the threshold,
  // bucketed to 30 min so a marginal advantage can't flip a clearly-better day.
  const minRatio = opts.partnerBusyMinRatio ?? 0.5
  const partnerBusyBucket = (s: Slot[]) => {
    if (!opts.partnerBusy) return 0
    let ms = 0
    for (const slot of s) {
      const len = slot.freeTo.getTime() - slot.freeFrom.getTime()
      if (len <= 0) continue
      const overlap = busyOverlapMs(opts.partnerBusy, slot.freeFrom, slot.freeTo)
      if (overlap / len + 1e-9 >= minRatio) ms += overlap
    }
    return Math.round(ms / HALF_HOUR)
  }
  return [...entries]
    .sort(([da, sa], [db, sb]) => {
      return (
        dayIsolation(db, blocked, opts.isolationWindow) - dayIsolation(da, blocked, opts.isolationWindow) ||
        freeBucket(sb) - freeBucket(sa) ||
        partnerBusyBucket(sb) - partnerBusyBucket(sa) ||
        (opts.favorWeekends ? weekendRank(db) - weekendRank(da) : 0) ||
        da.localeCompare(db)
      )
    })
}

/**
 * The waking-day span for a date: from `dayStart` (falling back to the first
 * window's start) to the last window's end. `dayStart` both extends the span
 * earlier and clips it later — availability before it is never shown. Returns
 * null when there are no windows or the span is empty (dayStart at/after the
 * last window's end).
 */
export function daySpan(
  windows: Windows,
  date: string,
  dayStart?: string,
): { start: Date; end: Date } | null {
  const keys = windowKeys(windows)
  if (keys.length === 0) return null
  const day = new Date(date + 'T00:00:00')
  const firstStart = windows[keys[0]].start
  const startHM = dayStart ?? firstStart
  const start = atTime(day, startHM)
  const end = atTime(day, windows[keys[keys.length - 1]].end)
  if (end.getTime() <= start.getTime()) return null
  return { start, end }
}

export interface TimelineSeg {
  kind: 'free' | 'busy'
  /** Position within the day span, 0–1. */
  startFrac: number
  endFrac: number
}

export interface DayTimeline {
  /** Ordered, non-overlapping segments covering [0, 1] of the day span. */
  segments: TimelineSeg[]
  /** Fraction already past (0 unless `now` falls inside today's span). */
  nowFrac: number
  /** Window-boundary times for the axis, e.g. 8a / 12p / 5p / 10p. */
  ticks: { frac: number; label: string }[]
}

/**
 * Builds the availability-bar geometry for one day: free vs busy stretches
 * across the span from the earliest window start to the latest window end.
 * `busy` should be the combined merged busy (non-work ∪ work) — work counts
 * as busy so "free after work" evenings render as busy-then-free.
 */
export function dayTimeline(
  busy: BusyInterval[],
  windows: Windows,
  date: string,
  now?: Date,
  /** Clock time ("HH:mm") the bar starts at; hides any availability before it. */
  dayStart?: string,
): DayTimeline {
  const keys = windowKeys(windows)
  const day = new Date(date + 'T00:00:00')
  const empty: DayTimeline = { segments: [], nowFrac: 0, ticks: [] }
  const span = daySpan(windows, date, dayStart)
  if (!span) return empty

  const { start: spanStart, end: spanEnd } = span
  const spanLen = spanEnd.getTime() - spanStart.getTime()

  const frac = (d: Date) => Math.min(1, Math.max(0, (d.getTime() - spanStart.getTime()) / spanLen))

  // Free stretches → emit alternating busy/free segments covering the span.
  const free = freeGaps(busy, spanStart, spanEnd)
  const segments: TimelineSeg[] = []
  let cursor = 0
  for (const gap of free) {
    const s = frac(gap.start)
    const e = frac(gap.end)
    if (s > cursor) segments.push({ kind: 'busy', startFrac: cursor, endFrac: s })
    if (e > s) segments.push({ kind: 'free', startFrac: s, endFrac: e })
    cursor = e
  }
  if (cursor < 1) segments.push({ kind: 'busy', startFrac: cursor, endFrac: 1 })

  const nowFrac = now ? frac(now) : 0

  // Tick at the span start, each window start that falls inside the span, then span end.
  const ticks: { frac: number; label: string }[] = [{ frac: 0, label: fmtTime(spanStart) }]
  for (const k of keys) {
    const t = atTime(day, windows[k].start)
    if (t.getTime() <= spanStart.getTime() || t.getTime() >= spanEnd.getTime()) continue
    ticks.push({ frac: frac(t), label: fmtTime(t) })
  }
  ticks.push({ frac: 1, label: fmtTime(spanEnd) })

  return { segments, nowFrac, ticks }
}

/** Latest event start across the given events, or null if none (cancelled skipped). */
export function lastEventDate(events: GEvent[]): Date | null {
  let latest: Date | null = null
  for (const ev of events) {
    if (ev.status === 'cancelled') continue
    const start = eventStart(ev)
    if (Number.isNaN(start.getTime())) continue
    if (!latest || start.getTime() > latest.getTime()) latest = start
  }
  return latest
}

/**
 * Resolve the Free view horizon: clamp(min, last_event_anchor, max) in days.
 * Ceiling always wins when min > max (misconfig-safe). A null anchor (no horizon
 * calendars, no events, or only past events) collapses to the floor.
 */
export function resolveHorizonDays(
  anchor: Date | null,
  now: Date,
  minDays: number,
  maxDays: number,
): number {
  const floor = Math.max(1, minDays)
  const ceil = Math.max(1, maxDays)
  if (!anchor) return Math.min(ceil, floor)
  const anchorDays = differenceInCalendarDays(startOfDay(anchor), startOfDay(now))
  return Math.min(ceil, Math.max(floor, anchorDays))
}
