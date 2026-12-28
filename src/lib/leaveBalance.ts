import { addDays, differenceInCalendarDays, format } from 'date-fns'
import type { GEvent } from '../api/calendar'
import { leaveDatesFor, type LeaveSettings } from './leave'

/**
 * Leave balance ledger (B-42 / Plan 17). Pure: walks forward day by day from
 * the date the balance was entered, with two pots — hours carried over from
 * last year (used first, since they expire) and this year's hours. Balances
 * are in hours (B-49); each leave day takes `hoursPerDay`.
 */

export interface LeaveBalanceSettings {
  /** Balance on `balanceDate` (hours, decimals allowed). */
  balance: number
  /**
   * yyyy-MM-dd the balance was entered; it is the balance at the start of
   * that day (B-71), so leave that day still comes out of it. Accrual and the
   * Jan 1 carry-over cap that day are taken as already in it.
   */
  balanceDate: string
  /** How much of `balance` was carried over from last year (0 = none). */
  carriedOver: number
  /** Hours added each accrual period. */
  accrualAmount: number
  /** 'month' accrues on the 1st; 'biweekly' every 14 days from `accrualStart`. */
  accrualPeriod: 'month' | 'biweekly'
  /** yyyy-MM-dd of one biweekly accrual. */
  accrualStart: string
  /** Most hours that carry into a new year; null = no limit. */
  carryLimit: number | null
  /** MM-dd carried-over hours expire (they still cover leave that day); null = never. */
  carryExpiry: string | null
  /** Hours one leave day takes (B-49). */
  hoursPerDay: number
}

/** The flat Settings fields (see store/settings.ts) that hold the balance. */
export interface LeaveBalanceFields {
  leaveBalance: number
  leaveBalanceDate: string
  leaveCarriedOver: number
  leaveAccrualAmount: number
  leaveAccrualPeriod: string
  leaveAccrualStart: string
  leaveCarryLimit: string
  leaveCarryExpiry: string
  leaveHoursPerDay: number
}

/** The ledger config from settings, or null when no balance has been entered. */
export function balanceConfig(s: LeaveBalanceFields): LeaveBalanceSettings | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.leaveBalanceDate) || !Number.isFinite(s.leaveBalance)) return null
  const limit = s.leaveCarryLimit.trim() === '' ? null : Number(s.leaveCarryLimit)
  return {
    balance: s.leaveBalance,
    balanceDate: s.leaveBalanceDate,
    carriedOver: Number.isFinite(s.leaveCarriedOver) ? s.leaveCarriedOver : 0,
    accrualAmount: Number.isFinite(s.leaveAccrualAmount) ? s.leaveAccrualAmount : 0,
    accrualPeriod: s.leaveAccrualPeriod === 'biweekly' ? 'biweekly' : 'month',
    accrualStart: /^\d{4}-\d{2}-\d{2}$/.test(s.leaveAccrualStart) ? s.leaveAccrualStart : '',
    carryLimit: limit != null && Number.isFinite(limit) && limit >= 0 ? limit : null,
    carryExpiry: expiryMonthDay(s.leaveCarryExpiry),
    hoursPerDay: Number.isFinite(s.leaveHoursPerDay) && s.leaveHoursPerDay > 0 ? s.leaveHoursPerDay : 8,
  }
}

/**
 * The MM-dd a carry-over expiry repeats on, from a picked yyyy-MM-dd date
 * (B-49) or an old MM-dd value; null when blank or malformed.
 */
export function expiryMonthDay(v: string): string | null {
  const m = /^(?:\d{4}-)?(\d{2}-\d{2})$/.exec(v.trim())
  return m ? m[1] : null
}

/**
 * B-68: the expiry as the settings show it, "Mar 31, every year", since only
 * the month and day count. null when blank or malformed.
 */
export function expiryLabel(v: string): string | null {
  const md = expiryMonthDay(v)
  if (!md) return null
  const [m, d] = md.split('-').map(Number)
  const date = new Date(2000, m - 1, d)
  if (date.getMonth() !== m - 1 || date.getDate() !== d) return null
  return `${format(date, 'MMM d')}, every year`
}

/**
 * B-68: the short date a typed balance is from, "Dec 27", with the year
 * ("Dec 27, 2025") when it isn't the year of `today`. Both are yyyy-MM-dd;
 * null when `balanceDate` is blank or malformed.
 */
export function balanceAsOf(balanceDate: string, today: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(balanceDate)
  if (!m) return null
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return format(date, m[1] === today.slice(0, 4) ? 'MMM d' : 'MMM d, yyyy')
}

/**
 * B-69: typing a new balance when the previous one was dated in an earlier
 * year means last year's carry-over is already folded into it, so the
 * carried-over hours should be cleared. True only when there is something to
 * clear. `prevDate` is the last balance date seen ('' when none).
 */
export function clearsCarryOver(prevDate: string, today: string, carried: number): boolean {
  if (!(carried > 0)) return false
  const prev = /^(\d{4})-\d{2}-\d{2}$/.exec(prevDate)
  const now = /^(\d{4})-\d{2}-\d{2}$/.exec(today)
  return !!prev && !!now && Number(prev[1]) < Number(now[1])
}

/**
 * Words that mark planned time off, as a matcher over event titles:
 * comma-separated, case-insensitive, whole words.
 */
export function leaveWordMatcher(words: string): (title: string) => boolean {
  const list = words.split(',').map((w) => w.trim()).filter(Boolean)
  if (!list.length) return () => false
  const esc = list.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])(${esc.join('|')})(?=$|[^\\p{L}\\p{N}])`, 'iu')
  return (title) => re.test(title)
}

/**
 * Every date covered by an event whose title marks time off, on or after
 * `from` (yyyy-MM-dd). All-day events cover start..end-exclusive; timed events
 * cover each calendar day they touch. Cancelled events are skipped.
 */
export function plannedLeaveDates(events: GEvent[], isLeave: (title: string) => boolean, from: string): Set<string> {
  const out = new Set<string>()
  for (const ev of events) {
    if (ev.status === 'cancelled' || !isLeave(ev.summary ?? '')) continue
    let first: string | undefined
    let last: string | undefined
    if (ev.start?.date) {
      first = ev.start.date
      last = ymd(addDays(parse(ev.end?.date ?? ev.start.date), ev.end?.date ? -1 : 0))
    } else if (ev.start?.dateTime) {
      first = ymd(new Date(ev.start.dateTime))
      // An end at exactly midnight doesn't touch that day.
      const end = new Date(new Date(ev.end?.dateTime ?? ev.start.dateTime).getTime() - 1)
      last = ymd(end < new Date(ev.start.dateTime) ? new Date(ev.start.dateTime) : end)
    }
    if (!first || !last) continue
    for (let d = parse(first); ymd(d) <= last; d = addDays(d, 1)) if (ymd(d) >= from) out.add(ymd(d))
  }
  return out
}

/** How far past the search horizon the leave scan reaches, so planned leave later in the year counts. */
export const LEAVE_SCAN_DAYS_AFTER = 366

/**
 * The [startMs, endMs) window to fetch planned leave over (B-42): from the
 * start of the balance date (leave since then isn't in the entered balance
 * any more once those events drop out of the search window) through a year
 * past `horizonEndMs` (so later planned leave and next year's carry-over
 * expiry are seen). Null when no balance date is entered.
 */
export function leaveScanRange(balanceDate: string, horizonEndMs: number): [number, number] | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(balanceDate)) return null
  const start = new Date(balanceDate + 'T00:00:00').getTime()
  const end = addDays(new Date(horizonEndMs), LEAVE_SCAN_DAYS_AFTER).getTime()
  return [Math.min(start, horizonEndMs), end]
}

export interface LedgerDay {
  date: string
  /** Total at the end of the day. */
  total: number
  /** Hours accrued that day. */
  accrued: number
  /** Hours lost that day to the Jan 1 carry-over cap or the carry-over expiry. */
  forfeited: number
  /** Of `forfeited`, hours lost to the Jan 1 carry-over cap (B-70); absent when none. */
  capped?: number
  /** Of `forfeited`, carried-over hours that expired (B-70); absent when none. */
  expired?: number
}

/**
 * B-70: hours lost on one day, for the trip card's math: to the Jan 1
 * carry-over cap (`limit` is the cap) or to the carry-over expiry.
 */
export interface CarryLoss {
  date: string
  kind: 'newYear' | 'expiry'
  hours: number
  /** Carry-over limit in hours (newYear only). */
  limit?: number
  /** Lost during the trip (in the math's sum), not before it (already in "Before"). */
  during: boolean
}

const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
const parse = (d: string) => new Date(d + 'T12:00:00')
const round = (n: number) => Math.round(n * 100) / 100

/**
 * The balance at the end of each day from `cfg.balanceDate` through `until`,
 * taking `hoursPerDay` for each date in `leave`. The balance is as of the
 * start of its date (B-71): leave and a carry-over expiry that day count, but
 * accrual and the Jan 1 cap that day are taken as already in it. Dates before
 * the balance date are ignored.
 */
export function ledger(cfg: LeaveBalanceSettings, leave: Set<string>, until: string): LedgerDay[] {
  let carry = Math.min(Math.max(0, cfg.carriedOver), Math.max(0, cfg.balance))
  let current = cfg.balance - carry
  const anchor = cfg.accrualStart ? parse(cfg.accrualStart) : null
  const out: LedgerDay[] = []
  for (let d = parse(cfg.balanceDate); ymd(d) <= until; d = addDays(d, 1)) {
    const date = ymd(d)
    const first = date === cfg.balanceDate
    let accrued = 0
    let capped = 0
    let expired = 0
    if (!first && date.endsWith('-01-01')) {
      const total = carry + current
      carry = cfg.carryLimit == null ? Math.max(0, total) : Math.max(0, Math.min(total, cfg.carryLimit))
      current = total > 0 ? 0 : total
      capped = round(total - (carry + current))
    }
    const accrues =
      cfg.accrualPeriod === 'month'
        ? date.endsWith('-01')
        : anchor != null && differenceInCalendarDays(d, anchor) % 14 === 0
    if (!first && accrues && cfg.accrualAmount > 0) { current += cfg.accrualAmount; accrued = cfg.accrualAmount }
    if (leave.has(date)) {
      const h = cfg.hoursPerDay
      if (carry >= h) carry -= h
      else { current -= h - carry; carry = 0 }
    }
    if (cfg.carryExpiry && date.slice(5) === cfg.carryExpiry) { expired = round(carry); carry = 0 }
    const row: LedgerDay = { date, total: round(carry + current), accrued, forfeited: round(capped + expired) }
    if (capped > 0) row.capped = capped
    if (expired > 0) row.expired = expired
    out.push(row)
  }
  return out
}

export interface TripBalance {
  /** Balance at the end of the day before the trip, with planned leave only. */
  before: number
  /** Balance at the end of the trip's last day, with the trip added. */
  after: number
  /** Leave days the trip adds on top of planned time off. */
  cost: number
  /** Hours those leave days take: `cost × hoursPerDay` (B-49). */
  costHours: number
  /** Hours one leave day takes, for the hover math. */
  hoursPerDay: number
  /** How far the lowest balance from the trip on dips below zero; 0 if it never does. */
  shortBy: number
  /** Lowest balance from the trip's last day on (later planned leave); ≤ `after` (B-44). */
  lowest: number
  /** Days accrued from the trip's first day through its last (B-44 math). */
  accrued: number
  /** Days forfeited during the trip (Jan 1 carry-over cap, carry-over expiry). */
  forfeited: number
  /** Planned leave days (without the trip) that fall inside the trip. */
  plannedOff: number
  /**
   * B-70: carry-over hours lost from the balance date through the trip's
   * last day, one entry per day and cause, oldest first.
   */
  losses: CarryLoss[]
}

/**
 * What a candidate trip [start, end] does to the balance, given planned time
 * off (dates already off). Both sets are costed whole with the home-day rules,
 * so a trip overlapping planned leave only costs its extra days, and the dip
 * is checked through the last planned day off (the knock-on effect).
 */
export function tripBalance(
  cfg: LeaveBalanceSettings,
  planned: Iterable<string>,
  start: string,
  end: string,
  holidays?: Set<string>,
  leave?: Partial<LeaveSettings>,
): TripBalance {
  const plannedSet = new Set(planned)
  const trip: string[] = []
  for (let d = parse(start); ymd(d) <= end; d = addDays(d, 1)) trip.push(ymd(d))
  const without = leaveDatesFor(plannedSet, holidays, leave)
  const withTrip = leaveDatesFor([...plannedSet, ...trip], holidays, leave)
  const last = [...plannedSet, end].sort().at(-1)!
  const base = ledger(cfg, without, last)
  const next = ledger(cfg, withTrip, last)
  const at = (rows: LedgerDay[], date: string) => {
    let v = cfg.balance
    for (const r of rows) { if (r.date > date) break; v = r.total }
    return v
  }
  const dayBefore = ymd(addDays(parse(start), -1))
  const fromTrip = next.filter((r) => r.date >= start).map((r) => r.total)
  const lowest = Math.min(at(next, dayBefore), ...fromTrip)
  const count = (s: Set<string>) => [...s].filter((d) => d >= cfg.balanceDate).length
  const during = next.filter((r) => r.date >= start && r.date <= end)
  const cost = count(withTrip) - count(without)
  const losses: CarryLoss[] = []
  const lossesOf = (rows: LedgerDay[], inTrip: boolean) => {
    for (const r of rows) {
      if (r.capped) losses.push({ date: r.date, kind: 'newYear', hours: r.capped, limit: cfg.carryLimit ?? undefined, during: inTrip })
      if (r.expired) losses.push({ date: r.date, kind: 'expiry', hours: r.expired, during: inTrip })
    }
  }
  lossesOf(base.filter((r) => r.date < start), false)
  lossesOf(during, true)
  return {
    before: at(base, dayBefore),
    after: at(next, end),
    cost,
    costHours: round(cost * cfg.hoursPerDay),
    hoursPerDay: cfg.hoursPerDay,
    shortBy: lowest < 0 ? round(-lowest) : 0,
    lowest: Math.min(at(next, end), ...next.filter((r) => r.date > end).map((r) => r.total)),
    accrued: round(during.reduce((n, r) => n + r.accrued, 0)),
    forfeited: round(during.reduce((n, r) => n + r.forfeited, 0)),
    plannedOff: [...without].filter((d) => d >= cfg.balanceDate && d >= start && d <= end).length,
    losses,
  }
}
