import { addDays, differenceInCalendarDays, endOfMonth, format, getDay, startOfDay } from 'date-fns'
import { findFreeSlots, type BusyInterval, type Windows } from './availability'
import type { DailySnapshot } from './snapshots'

/**
 * Booking velocity (B-16): how fast future free time is being booked, from the
 * daily snapshots. Pure and JSON-friendly. A warning system that stays silent
 * unless a month is filling clearly faster than usual, and until there are
 * about two weeks of snapshots to know what "usual" is.
 */

const key = (d: Date) => format(d, 'yyyy-MM-dd')
const noon = (k: string) => new Date(k + 'T12:00:00')
const isWeekendKey = (k: string) => {
  const dow = getDay(noon(k))
  return dow === 0 || dow === 6
}

/** A short stable fingerprint (djb2) of the settings that shape a snapshot. */
export function settingsSig(parts: unknown): string {
  const str = JSON.stringify(parts)
  let h = 5381
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

/**
 * Today's snapshot: free-window counts for each of the next `days` days
 * (today included, counted as a whole day). `busy` is the merged blocking busy
 * for at least that span.
 */
export function buildDailySnapshot(
  busy: BusyInterval[],
  windows: Windows,
  today: Date,
  days: number,
  opts: { threshold?: number; sig: string },
): DailySnapshot {
  const start = startOfDay(today)
  const end = addDays(start, days - 1)
  const counts = new Map<string, number>()
  for (const slot of findFreeSlots(busy, windows, start, new Date(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59), {
    threshold: opts.threshold,
    now: start,
  })) {
    counts.set(slot.date, (counts.get(slot.date) ?? 0) + 1)
  }
  const w = Math.min(9, Object.keys(windows).length)
  let free = ''
  let slots = 0
  let weekend = 0
  for (let i = 0; i < days; i++) {
    const k = key(addDays(start, i))
    const n = Math.min(9, counts.get(k) ?? 0)
    free += String(n)
    slots += n
    if (n === w && w > 0 && isWeekendKey(k)) weekend++
  }
  return { v: 1, date: key(start), windows: w, free, sig: opts.sig, freeSlotsInHorizon: slots, freeWeekendDays: weekend }
}

/** Free windows on `date` as of snapshot `s`; undefined outside its span. */
export function freeOn(s: DailySnapshot, date: string): number | undefined {
  const i = differenceInCalendarDays(noon(date), noon(s.date))
  if (i < 0 || i >= s.free.length) return undefined
  return Number(s.free[i])
}

/**
 * Days both snapshots cover that are still ahead as of the later one (its own
 * day is excluded: hours that passed are not bookings).
 */
function commonFutureDays(earlier: DailySnapshot, later: DailySnapshot): string[] {
  const out: string[] = []
  for (let i = 1; i < later.free.length; i++) {
    const k = key(addDays(noon(later.date), i))
    if (freeOn(earlier, k) === undefined) break
    out.push(k)
  }
  return out
}

/** Net slots booked between two snapshots over `days` (cancellations count negative). */
function filledOver(earlier: DailySnapshot, later: DailySnapshot, days: string[]): number {
  return days.reduce((sum, d) => sum + (freeOn(earlier, d)! - freeOn(later, d)!), 0)
}

/**
 * The usual booking rate: slots booked per future day per elapsed day, over
 * consecutive same-settings snapshot pairs dated up to `until`. Null with no pairs.
 */
export function baselineRate(snaps: DailySnapshot[], sig: string, until: string): number | null {
  const usable = snaps.filter((s) => s.sig === sig && s.date <= until)
  let filled = 0
  let exposure = 0
  for (let i = 1; i < usable.length; i++) {
    const [a, b] = [usable[i - 1], usable[i]]
    const elapsed = differenceInCalendarDays(noon(b.date), noon(a.date))
    const days = commonFutureDays(a, b)
    if (elapsed <= 0 || !days.length) continue
    filled += filledOver(a, b, days)
    exposure += days.length * elapsed
  }
  return exposure > 0 ? Math.max(0, filled / exposure) : null
}

export interface MonthVelocity {
  /** Target month, `yyyy-MM`. */
  month: string
  /** The compared snapshots' dates. */
  from: string
  to: string
  /** Days between them. */
  elapsed: number
  /** Net slots booked in the month between the two snapshots. */
  filled: number
  perWeek: number
  /** What the usual rate predicts for this month's remaining days. */
  expectedPerWeek: number
  /** perWeek / expectedPerWeek (expected floored at 0.5 slots/week). */
  ratio: number
  /** Fully free weekend days left in the month as of `to`. */
  weekendLeft: number
  /** At the recent pace, the date the last free weekend day goes (if within the month). */
  weekendGoneBy: string | null
}

export interface VelocityOpts {
  /** Snapshot history needed before saying anything (days). */
  minHistoryDays?: number
  /** Recent-window length in days (the earlier snapshot is the one nearest this far back). */
  windowDays?: number
}

/** Per-month velocity over the recent window. Empty when history is too short. */
export function monthVelocities(snaps: DailySnapshot[], opts: VelocityOpts = {}): MonthVelocity[] {
  const minHistory = opts.minHistoryDays ?? 14
  const windowDays = opts.windowDays ?? 7
  const sorted = [...snaps].sort((a, b) => (a.date < b.date ? -1 : 1))
  const latest = sorted[sorted.length - 1]
  if (!latest) return []
  const same = sorted.filter((s) => s.sig === latest.sig)
  const span = differenceInCalendarDays(noon(latest.date), noon(same[0].date))
  if (span < minHistory) return []
  // The earlier end of the recent window: nearest to windowDays back, 5–10 days.
  const candidates = same.filter((s) => {
    const back = differenceInCalendarDays(noon(latest.date), noon(s.date))
    return back >= Math.ceil(windowDays * 0.7) && back <= Math.ceil(windowDays * 1.5)
  })
  if (!candidates.length) return []
  const earlier = candidates.reduce((best, s) =>
    Math.abs(differenceInCalendarDays(noon(latest.date), noon(s.date)) - windowDays) <
    Math.abs(differenceInCalendarDays(noon(latest.date), noon(best.date)) - windowDays)
      ? s
      : best,
  )
  const base = baselineRate(same, latest.sig, earlier.date)
  if (base === null) return []
  const elapsed = differenceInCalendarDays(noon(latest.date), noon(earlier.date))
  const days = commonFutureDays(earlier, latest)
  const byMonth = new Map<string, string[]>()
  for (const d of days) byMonth.set(d.slice(0, 7), [...(byMonth.get(d.slice(0, 7)) ?? []), d])

  const out: MonthVelocity[] = []
  for (const [month, monthDays] of byMonth) {
    const filled = filledOver(earlier, latest, monthDays)
    const perWeek = (filled / elapsed) * 7
    const expectedPerWeek = base * monthDays.length * 7
    const weekendDays = monthDays.filter(isWeekendKey)
    const full = (s: DailySnapshot, d: string) => freeOn(s, d) === s.windows
    const weekendLeft = weekendDays.filter((d) => full(latest, d)).length
    const weekendLost = weekendDays.filter((d) => full(earlier, d) && !full(latest, d)).length
    let weekendGoneBy: string | null = null
    if (weekendLeft > 0 && weekendLost > 0) {
      const gone = addDays(noon(latest.date), Math.ceil(weekendLeft / (weekendLost / elapsed)))
      if (gone <= endOfMonth(noon(month + '-01'))) weekendGoneBy = key(gone)
    }
    out.push({
      month,
      from: earlier.date,
      to: latest.date,
      elapsed,
      filled,
      perWeek,
      expectedPerWeek,
      ratio: perWeek / Math.max(0.5, expectedPerWeek),
      weekendLeft,
      weekendGoneBy,
    })
  }
  return out
}

/**
 * The one month worth a warning: filling at least `minRatio`× faster than
 * usual with at least `minFilled` slots booked in the window. Null otherwise —
 * silence is the default.
 */
export function fillingFast(
  snaps: DailySnapshot[],
  opts: VelocityOpts & { minRatio?: number; minFilled?: number } = {},
): MonthVelocity | null {
  const minRatio = opts.minRatio ?? 2
  const minFilled = opts.minFilled ?? 3
  const hot = monthVelocities(snaps, opts).filter((m) => m.ratio >= minRatio && m.filled >= minFilled)
  return hot.sort((a, b) => b.ratio - a.ratio)[0] ?? null
}

/**
 * Rail wording, number-led like the other defense rows: hero 6 (slots booked),
 * label "January filling fast", detail "booked this week · ~3× the usual pace ·
 * free weekends gone by Jan 15".
 */
export function velocityPhrase(v: MonthVelocity): { hero: number; label: string; detail: string } {
  const month = format(noon(v.month + '-01'), 'MMMM')
  const span = v.elapsed === 7 ? 'this week' : `in ${v.elapsed} days`
  const pace = v.ratio >= 10 ? 'over 10×' : `~${Math.round(v.ratio)}×`
  const parts = [`${v.filled === 1 ? 'slot' : 'slots'} booked ${span}`, `${pace} the usual pace`]
  if (v.weekendGoneBy) parts.push(`free weekends gone by ${format(noon(v.weekendGoneBy), 'MMM d')}`)
  else if (v.weekendLeft === 0) parts.push('no free weekend days left')
  return { hero: v.filled, label: `${month} filling fast`, detail: parts.join(' · ') }
}
