import { addDays, differenceInCalendarDays, format } from 'date-fns'
import { leaveDatesFor, type LeaveSettings } from './leave'

/**
 * Leave balance ledger (B-42 / Plan 17). Pure: walks forward day by day from
 * the date the balance was entered, with two pots — days carried over from
 * last year (used first, since they expire) and this year's days.
 */

export interface LeaveBalanceSettings {
  /** Balance on `balanceDate` (days, decimals allowed). */
  balance: number
  /** yyyy-MM-dd the balance was entered; it is the balance at the end of that day. */
  balanceDate: string
  /** How much of `balance` was carried over from last year (0 = none). */
  carriedOver: number
  /** Days added each accrual period. */
  accrualAmount: number
  /** 'month' accrues on the 1st; 'biweekly' every 14 days from `accrualStart`. */
  accrualPeriod: 'month' | 'biweekly'
  /** yyyy-MM-dd of one biweekly accrual. */
  accrualStart: string
  /** Most days that carry into a new year; null = no limit. */
  carryLimit: number | null
  /** MM-dd carried-over days expire (they still cover leave that day); null = never. */
  carryExpiry: string | null
}

export interface LedgerDay {
  date: string
  /** Total at the end of the day. */
  total: number
}

const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
const parse = (d: string) => new Date(d + 'T12:00:00')
const round = (n: number) => Math.round(n * 100) / 100

/**
 * The balance at the end of each day from the day after `cfg.balanceDate`
 * through `until`, taking one day for each date in `leave` (dates on or
 * before the balance date are already reflected in it and ignored).
 */
export function ledger(cfg: LeaveBalanceSettings, leave: Set<string>, until: string): LedgerDay[] {
  let carry = Math.min(Math.max(0, cfg.carriedOver), Math.max(0, cfg.balance))
  let current = cfg.balance - carry
  const anchor = cfg.accrualStart ? parse(cfg.accrualStart) : null
  const out: LedgerDay[] = []
  for (let d = addDays(parse(cfg.balanceDate), 1); ymd(d) <= until; d = addDays(d, 1)) {
    const date = ymd(d)
    if (date.endsWith('-01-01')) {
      const total = carry + current
      carry = cfg.carryLimit == null ? Math.max(0, total) : Math.max(0, Math.min(total, cfg.carryLimit))
      current = total > 0 ? 0 : total
    }
    const accrues =
      cfg.accrualPeriod === 'month'
        ? date.endsWith('-01')
        : anchor != null && differenceInCalendarDays(d, anchor) % 14 === 0
    if (accrues && cfg.accrualAmount > 0) current += cfg.accrualAmount
    if (leave.has(date)) {
      if (carry >= 1) carry -= 1
      else { current -= 1 - carry; carry = 0 }
    }
    if (cfg.carryExpiry && date.slice(5) === cfg.carryExpiry) carry = 0
    out.push({ date, total: round(carry + current) })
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
  /** How far the lowest balance from the trip on dips below zero; 0 if it never does. */
  shortBy: number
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
  const count = (s: Set<string>) => [...s].filter((d) => d > cfg.balanceDate).length
  return {
    before: at(base, dayBefore),
    after: at(next, end),
    cost: count(withTrip) - count(without),
    shortBy: lowest < 0 ? round(-lowest) : 0,
  }
}
