import { addDays, differenceInCalendarDays, endOfMonth, endOfYear, format, getDay, startOfDay } from 'date-fns'

/**
 * Scarcity countdowns (B-21): "8 free Saturdays left this summer". Pure and
 * history-free. The caller supplies the free weekend dates for [today, horizon
 * end] (the same all-windows-free weekend logic as the month metrics), and this
 * module picks the horizon and counts. Output is JSON-friendly so whatIf-style
 * simulators can diff it.
 */

export type Season = 'winter' | 'spring' | 'summer' | 'fall'

export interface CountdownHorizon {
  /** 'season' = meteorological season end; 'year' = Dec 31. */
  kind: 'season' | 'year'
  /** Human name for the phrase "left this <name>". */
  name: Season | 'year'
  /** Last day of the horizon, inclusive (yyyy-MM-dd). */
  end: string
}

/**
 * Meteorological seasons: whole months, so boundaries are unambiguous
 * (Dec–Feb winter, Mar–May spring, Jun–Aug summer, Sep–Nov fall).
 */
export function seasonOf(day: Date): { name: Season; end: Date } {
  const m = day.getMonth() // 0 = Jan
  const y = day.getFullYear()
  if (m === 11) return { name: 'winter', end: endOfMonth(new Date(y + 1, 1, 1)) }
  if (m <= 1) return { name: 'winter', end: endOfMonth(new Date(y, 1, 1)) }
  if (m <= 4) return { name: 'spring', end: endOfMonth(new Date(y, 4, 1)) }
  if (m <= 7) return { name: 'summer', end: endOfMonth(new Date(y, 7, 1)) }
  return { name: 'fall', end: endOfMonth(new Date(y, 10, 1)) }
}

/**
 * The countdown's horizon: the sooner of season end and year end, provided it
 * is at least `minDays` away (counting today). Otherwise the later one, so the
 * countdown never collapses to a near-empty "1 Saturday left" on Dec 30.
 */
export function countdownHorizon(today: Date, minDays = 7): CountdownHorizon {
  const t = startOfDay(today)
  const season = seasonOf(t)
  const yearEnd = endOfYear(t)
  const candidates: CountdownHorizon[] = [
    { kind: 'season', name: season.name, end: format(season.end, 'yyyy-MM-dd') },
    { kind: 'year', name: 'year', end: format(yearEnd, 'yyyy-MM-dd') },
  ]
  const daysTo = (h: CountdownHorizon) => differenceInCalendarDays(new Date(h.end + 'T12:00:00'), t) + 1
  // Soonest first. The two ends never coincide (seasons end Feb/May/Aug/Nov).
  candidates.sort((a, b) => daysTo(a) - daysTo(b))
  return candidates.find((h) => daysTo(h) >= minDays) ?? candidates[candidates.length - 1]
}

export interface DayCount {
  /** Free days of this weekday still ahead before the horizon. */
  free: number
  /** All days of this weekday still ahead (the meter's max). */
  total: number
}

export interface ScarcityCountdown {
  horizon: CountdownHorizon
  saturdays: DayCount
  sundays: DayCount
  /** The free Saturday dates, ascending (yyyy-MM-dd). */
  freeSaturdays: string[]
}

/**
 * Counts free Saturdays/Sundays from today through the horizon end. Today
 * counts only if it is still free: once a Saturday is gone it is not "left",
 * so it drops out of both the numerator and the total.
 */
export function scarcityCountdown(
  freeWeekendDates: Iterable<string>,
  today: Date,
  horizon: CountdownHorizon,
): ScarcityCountdown {
  const t = startOfDay(today)
  const todayKey = format(t, 'yyyy-MM-dd')
  const free = new Set(freeWeekendDates)
  const sat: DayCount = { free: 0, total: 0 }
  const sun: DayCount = { free: 0, total: 0 }
  const freeSaturdays: string[] = []
  const last = new Date(horizon.end + 'T12:00:00')
  for (let d = new Date(t.getFullYear(), t.getMonth(), t.getDate(), 12); d <= last; d = addDays(d, 1)) {
    const dow = getDay(d)
    if (dow !== 0 && dow !== 6) continue
    const key = format(d, 'yyyy-MM-dd')
    const isFree = free.has(key)
    if (key === todayKey && !isFree) continue
    const bucket = dow === 6 ? sat : sun
    bucket.total++
    if (isFree) {
      bucket.free++
      if (dow === 6) freeSaturdays.push(key)
    }
  }
  return { horizon, saturdays: sat, sundays: sun, freeSaturdays }
}

/** "left this summer" / "left this year". */
export function horizonPhrase(h: CountdownHorizon): string {
  return `left this ${h.name}`
}
