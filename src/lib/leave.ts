import { addDays, format, getDay, isWeekend, lastDayOfMonth, startOfISOWeek } from 'date-fns'

/**
 * Leave count (B-41 / Plan 16): how many leave days a trip costs once hybrid
 * home days are taken into account, and what each day of it is. Pure.
 */

export interface LeaveSettings {
  /** Home (remote) days allowed per Mon–Sun week; they cost no leave. 0 = none. */
  homeDaysPerWeek: number
  /**
   * Whether two home days may fall on consecutive workdays (Fri→Mon counts).
   * Holidays and leave days count as office days, so one between two home
   * days breaks the run (B-54).
   */
  homeDaysBackToBack: boolean
}

export type DayKind = 'leave' | 'home' | 'weekend' | 'holiday'

export interface LeaveBreakdown {
  days: { date: string; kind: DayKind }[]
  leave: number
}

const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
const parse = (d: string) => new Date(d + 'T12:00:00')

/**
 * Each day of [start, end] (inclusive) as weekend, holiday, home or leave,
 * choosing home days to minimise leave: at most `homeDaysPerWeek` per calendar
 * week (counted inside the trip only), and — unless back to back is allowed —
 * never on two consecutive workdays. A holiday counts as an office day, so it
 * breaks a run of home days (B-54): Fri home, Mon holiday, Tue home is fine.
 */
export function leaveBreakdown(
  start: string,
  end: string,
  holidays?: Set<string>,
  settings?: Partial<LeaveSettings>,
): LeaveBreakdown {
  const cap = Math.max(0, Math.floor(settings?.homeDaysPerWeek ?? 0))
  const backToBack = settings?.homeDaysBackToBack ?? true
  const days: LeaveBreakdown['days'] = []
  const work: { i: number; week: string; adjacent: boolean }[] = []
  let holidaySince = false
  for (let d = parse(start); d <= parse(end); d = addDays(d, 1)) {
    const date = ymd(d)
    const kind: DayKind = isWeekend(d) ? 'weekend' : holidays?.has(date) ? 'holiday' : 'leave'
    if (kind === 'holiday') holidaySince = true
    if (kind === 'leave') {
      work.push({ i: days.length, week: ymd(startOfISOWeek(d)), adjacent: !holidaySince })
      holidaySince = false
    }
    days.push({ date, kind })
  }

  const home = pickHome(work, cap, backToBack)
  home.forEach((h, k) => { if (h) days[work[k].i].kind = 'home' })

  return { days, leave: days.filter((d) => d.kind === 'leave').length }
}

/**
 * Choose home days among workdays (in date order) to minimise leave: at most
 * `cap` per Mon–Sun week and, unless `backToBack`, never two in a row where
 * `adjacent` says a workday directly follows the previous one. A small DP:
 * state is (home days used this week, was the previous workday home).
 */
function pickHome(work: { week: string; adjacent: boolean }[], cap: number, backToBack: boolean): boolean[] {
  const out = work.map(() => false)
  if (cap <= 0 || !work.length) return out
  type Cell = { score: number; home: boolean; from: [number, number] } | null
  const steps: Cell[][][] = []
  let prev: (number | null)[][] = Array.from({ length: cap + 1 }, () => [null, null])
  prev[0][0] = 0
  for (let k = 0; k < work.length; k++) {
    const newWeek = k === 0 || work[k].week !== work[k - 1].week
    const next: Cell[][] = Array.from({ length: cap + 1 }, () => [null, null])
    const offer = (c: number, p: number, score: number, home: boolean, from: [number, number]) => {
      const cur = next[c][p]
      if (!cur || score > cur.score) next[c][p] = { score, home, from }
    }
    for (let c = 0; c <= cap; c++) {
      for (let p = 0; p < 2; p++) {
        const s = prev[c][p]
        if (s == null) continue
        const used = newWeek ? 0 : c
        const prevHomeAdjacent = p === 1 && work[k].adjacent
        offer(used, 0, s, false, [c, p])
        if (used < cap && (backToBack || !prevHomeAdjacent)) offer(used + 1, 1, s + 1, true, [c, p])
      }
    }
    steps.push(next)
    prev = next.map((row) => row.map((cell) => (cell ? cell.score : null)))
  }
  // Best final state, then walk back.
  let best: [number, number] = [0, 0]
  let bestScore = -1
  for (let c = 0; c <= cap; c++) for (let p = 0; p < 2; p++) {
    const s = prev[c][p]
    if (s != null && s > bestScore) { bestScore = s; best = [c, p] }
  }
  for (let k = work.length - 1; k >= 0; k--) {
    const cell = steps[k][best[0]][best[1]]!
    out[k] = cell.home
    best = cell.from
  }
  return out
}

/**
 * The days that cost leave when a whole set of days off is taken together
 * (B-42): dates are merged so overlaps count once, and costed as one set so
 * days off in the same week share that week's home days. Two days off are
 * back to back only when nothing but a weekend lies between them: a workday
 * or a holiday (an office day, B-54) breaks the run.
 */
export function leaveDatesFor(
  dates: Iterable<string>,
  holidays?: Set<string>,
  settings?: Partial<LeaveSettings>,
): Set<string> {
  const cap = Math.max(0, Math.floor(settings?.homeDaysPerWeek ?? 0))
  const backToBack = settings?.homeDaysBackToBack ?? true
  const isWork = (d: Date) => !isWeekend(d) && !holidays?.has(ymd(d))
  const work = [...new Set(dates)].sort().filter((s) => isWork(parse(s)))
  const items = work.map((s, k) => {
    let adjacent = false
    if (k > 0) {
      // Step back over the weekend only; adjacent if that lands on the previous day off.
      let d = addDays(parse(s), -1)
      while (isWeekend(d) && ymd(d) > work[k - 1]) d = addDays(d, -1)
      adjacent = ymd(d) === work[k - 1]
    }
    return { week: ymd(startOfISOWeek(parse(s))), adjacent }
  })
  const home = pickHome(items, cap, backToBack)
  return new Set(work.filter((_, k) => !home[k]))
}

/** nth (1-based) weekday `dow` (0 = Sun) of a month; n = -1 for the last. */
function nthWeekday(year: number, month: number, dow: number, n: number): Date {
  if (n < 0) {
    let d = lastDayOfMonth(new Date(year, month, 1, 12))
    while (getDay(d) !== dow) d = addDays(d, -1)
    return d
  }
  let d = new Date(year, month, 1, 12)
  while (getDay(d) !== dow) d = addDays(d, 1)
  return addDays(d, 7 * (n - 1))
}

/**
 * US bank holidays (the Federal Reserve schedule) for `year`, as named
 * weekdays off: a holiday on a Sunday is taken the Monday after; one on a
 * Saturday gives no weekday off (banks stay open the Friday before). Sorted by
 * date. Feeds the built-in "US bank holidays" calendar (B-50).
 */
export function bankHolidayList(year: number): { date: string; name: string }[] {
  const fixed: [number, number, string][] = [
    [0, 1, 'New Year’s Day'],
    [5, 19, 'Juneteenth'],
    [6, 4, 'Independence Day'],
    [10, 11, 'Veterans Day'],
    [11, 25, 'Christmas Day'],
  ]
  const floating: [Date, string][] = [
    [nthWeekday(year, 0, 1, 3), 'Martin Luther King Jr. Day'],
    [nthWeekday(year, 1, 1, 3), 'Presidents’ Day'],
    [nthWeekday(year, 4, 1, -1), 'Memorial Day'],
    [nthWeekday(year, 8, 1, 1), 'Labor Day'],
    [nthWeekday(year, 9, 1, 2), 'Columbus Day'],
    [nthWeekday(year, 10, 4, 4), 'Thanksgiving Day'],
  ]
  const out: { date: string; name: string }[] = []
  for (const [m, day, name] of fixed) {
    const d = new Date(year, m, day, 12)
    const dow = getDay(d)
    if (dow === 6) continue
    out.push({ date: ymd(dow === 0 ? addDays(d, 1) : d), name: dow === 0 ? `${name} (observed)` : name })
  }
  for (const [d, name] of floating) out.push({ date: ymd(d), name })
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

/** bankHolidayList's dates for `year`. */
export function bankHolidays(year: number): Set<string> {
  return new Set(bankHolidayList(year).map((h) => h.date))
}
