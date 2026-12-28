import { describe, expect, it } from 'vitest'
import { leaveDatesFor } from '../src/lib/leave'
import {
  balanceAsOf, balanceConfig, clearsCarryOver, expiryLabel, expiryMonthDay, ledger, leaveScanRange, leaveWordMatcher, plannedLeaveDates, tripBalance, type LeaveBalanceSettings,
} from '../src/lib/leaveBalance'
import { BANK_HOLIDAYS_ID, builtinEvents } from '../src/lib/builtinCalendars'
import { holidayDates } from '../src/lib/trips'

describe('leaveScanRange', () => {
  const horizonEnd = new Date('2027-02-15T00:00:00').getTime()
  it('runs from the balance date to a year past the horizon', () => {
    const [from, to] = leaveScanRange('2026-11-03', horizonEnd)!
    expect(new Date(from)).toEqual(new Date('2026-11-03T00:00:00'))
    expect(new Date(to) >= new Date('2028-02-15T00:00:00')).toBe(true)
  })
  it('is null with no balance date', () => {
    expect(leaveScanRange('', horizonEnd)).toBeNull()
  })
})

const round2 = (n: number) => Math.round(n * 100) / 100

const cfg = (over: Partial<LeaveBalanceSettings> = {}): LeaveBalanceSettings => ({
  balance: 10,
  balanceDate: '2026-12-17',
  carriedOver: 0,
  accrualAmount: 1.25,
  accrualPeriod: 'month',
  accrualStart: '',
  carryLimit: null,
  carryExpiry: null,
  // One unit per leave day keeps these ledger cases readable; hours below.
  hoursPerDay: 1,
  ...over,
})

const totalOn = (rows: ReturnType<typeof ledger>, date: string) => rows.find((r) => r.date === date)!.total

describe('ledger', () => {
  it('accrues monthly on the 1st', () => {
    const rows = ledger(cfg(), new Set(), '2027-02-01')
    expect(totalOn(rows, '2026-12-31')).toBe(10)
    expect(totalOn(rows, '2027-01-01')).toBe(11.25)
    expect(totalOn(rows, '2027-02-01')).toBe(12.5)
  })

  it('accrues every two weeks from the first date', () => {
    const rows = ledger(cfg({ accrualPeriod: 'biweekly', accrualStart: '2026-12-04', accrualAmount: 0.5 }), new Set(), '2027-01-01')
    expect(totalOn(rows, '2026-12-18')).toBe(10.5)
    // The balance date is the first row, with nothing accrued (already in it).
    expect(rows[0]).toEqual({ date: '2026-12-17', total: 10, accrued: 0, forfeited: 0 })
    expect(totalOn(rows, '2026-12-31')).toBe(10.5)
    expect(totalOn(rows, '2027-01-01')).toBe(11)
  })

  it('caps what carries into the new year', () => {
    const rows = ledger(cfg({ accrualAmount: 0, carryLimit: 5 }), new Set(), '2027-01-02')
    expect(totalOn(rows, '2026-12-31')).toBe(10)
    expect(totalOn(rows, '2027-01-01')).toBe(5)
  })

  it('uses carried days first, still on the expiry date, then drops the rest', () => {
    const c = cfg({ balance: 10, carriedOver: 3, accrualAmount: 0, carryExpiry: '03-31', balanceDate: '2027-03-01' })
    // Leave on Mar 30 and on Mar 31 (the expiry date itself) both use carried days.
    const rows = ledger(c, new Set(['2027-03-30', '2027-03-31']), '2027-04-01')
    expect(totalOn(rows, '2027-03-30')).toBe(9)
    // 1 carried day left after Mar 31's leave, then it expires.
    expect(totalOn(rows, '2027-03-31')).toBe(7)
    expect(totalOn(rows, '2027-04-01')).toBe(7)
  })

  it('without leave, carried days that expire are lost', () => {
    const c = cfg({ balance: 10, carriedOver: 3, accrualAmount: 0, carryExpiry: '03-31', balanceDate: '2027-03-01' })
    expect(totalOn(ledger(c, new Set(), '2027-04-01'), '2027-04-01')).toBe(7)
  })

  it('ignores leave before the balance date', () => {
    const rows = ledger(cfg({ accrualAmount: 0 }), new Set(['2026-12-16', '2026-12-18']), '2026-12-18')
    expect(totalOn(rows, '2026-12-18')).toBe(9)
  })

  // B-71: the balance is as of the start of its date.
  it('takes leave on the balance date itself', () => {
    const rows = ledger(cfg({ accrualAmount: 0 }), new Set(['2026-12-17', '2026-12-18']), '2026-12-18')
    expect(totalOn(rows, '2026-12-17')).toBe(9)
    expect(totalOn(rows, '2026-12-18')).toBe(8)
  })

  it('treats accrual and the Jan 1 cap on the balance date as already in it', () => {
    const rows = ledger(cfg({ balanceDate: '2027-01-01', carryLimit: 5 }), new Set(['2027-01-01']), '2027-01-02')
    expect(totalOn(rows, '2027-01-01')).toBe(9)
    expect(rows[0].accrued).toBe(0)
    expect(rows[0].forfeited).toBe(0)
  })
})

describe('leaveDatesFor', () => {
  it('counts overlapping days off once', () => {
    const a = ['2027-01-04', '2027-01-05', '2027-01-06']
    const b = ['2027-01-05', '2027-01-06', '2027-01-07']
    expect(leaveDatesFor([...a, ...b]).size).toBe(4)
  })

  it('two days off in one week share its home days', () => {
    // Mon Jan 4 and Thu Jan 7, 2 home days a week: both covered from home.
    expect(leaveDatesFor(['2027-01-04', '2027-01-07'], undefined, { homeDaysPerWeek: 2 }).size).toBe(0)
    // Mon–Wed plus Thu: 4 days, 2 home → 2 leave.
    expect(leaveDatesFor(['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'], undefined, { homeDaysPerWeek: 2 }).size).toBe(2)
  })

  it('days off with a workday between are not back to back', () => {
    const s = { homeDaysPerWeek: 2, homeDaysBackToBack: false }
    expect(leaveDatesFor(['2027-01-04', '2027-01-06'], undefined, s).size).toBe(0)
    expect(leaveDatesFor(['2027-01-04', '2027-01-05'], undefined, s).size).toBe(1)
    // Fri → Mon is adjacent; a holiday Monday is an office day (B-54), so Fri → Tue is not.
    expect(leaveDatesFor(['2027-01-08', '2027-01-11'], undefined, s).size).toBe(1)
    expect(leaveDatesFor(['2027-01-08', '2027-01-12'], new Set(['2027-01-11']), s).size).toBe(0)
    // Same when the holiday is itself among the days off.
    expect(leaveDatesFor(['2027-01-08', '2027-01-11', '2027-01-12'], new Set(['2027-01-11']), s).size).toBe(0)
  })
})

describe('settings → planned time off', () => {
  it('matches whole words, case-insensitive', () => {
    const m = leaveWordMatcher('PTO, OOO, vacation, trip')
    expect(m('pto')).toBe(true)
    expect(m('Trip to Tokyo')).toBe(true)
    expect(m('Vacation 🌴')).toBe(true)
    expect(m('Stripe sync')).toBe(false)
    expect(leaveWordMatcher(' , ')('PTO')).toBe(false)
  })

  it('lists dates covered by matching events from a date on', () => {
    const m = leaveWordMatcher('PTO')
    const dates = plannedLeaveDates(
      [
        { id: '1', summary: 'PTO', start: { date: '2026-12-16' }, end: { date: '2026-12-20' } },
        { id: '2', summary: 'PTO', start: { dateTime: '2027-01-05T09:00:00' }, end: { dateTime: '2027-01-06T00:00:00' } },
        { id: '3', summary: 'PTO', status: 'cancelled', start: { date: '2027-02-01' }, end: { date: '2027-02-02' } },
        { id: '4', summary: 'Gym', start: { date: '2027-02-03' }, end: { date: '2027-02-04' } },
      ],
      m,
      '2026-12-17',
    )
    expect([...dates].sort()).toEqual(['2026-12-17', '2026-12-18', '2026-12-19', '2027-01-05'])
  })

  it('builds a ledger config only once a balance date is set', () => {
    const fields = {
      leaveBalance: 8, leaveBalanceDate: '', leaveCarriedOver: 2, leaveAccrualAmount: 1.25,
      leaveAccrualPeriod: 'month', leaveAccrualStart: '', leaveCarryLimit: '', leaveCarryExpiry: 'Mar 31',
      leaveHoursPerDay: 8,
    }
    expect(balanceConfig(fields)).toBeNull()
    const cfg = balanceConfig({ ...fields, leaveBalanceDate: '2026-12-17', leaveCarryLimit: '5' })!
    expect(cfg.carryLimit).toBe(5)
    expect(cfg.carryExpiry).toBeNull()
    expect(cfg.hoursPerDay).toBe(8)
    expect(balanceConfig({ ...fields, leaveBalanceDate: '2026-12-17' })!.carryLimit).toBeNull()
    expect(balanceConfig({ ...fields, leaveBalanceDate: '2026-12-17', leaveHoursPerDay: 0 })!.hoursPerDay).toBe(8)
  })

  it('takes the month and day of a picked expiry date, or an old MM-DD (B-49)', () => {
    expect(expiryMonthDay('2027-03-31')).toBe('03-31')
    expect(expiryMonthDay('03-31')).toBe('03-31')
    expect(expiryMonthDay('')).toBeNull()
    expect(expiryMonthDay('Mar 31')).toBeNull()
  })
})

describe('hours (B-49)', () => {
  const h = (over: Partial<LeaveBalanceSettings> = {}) =>
    cfg({ balance: 80, accrualAmount: 10, hoursPerDay: 8, ...over })

  it('each leave day takes a workday of hours', () => {
    const rows = ledger(h({ accrualAmount: 0 }), new Set(['2026-12-18', '2026-12-21']), '2026-12-21')
    expect(totalOn(rows, '2026-12-18')).toBe(72)
    expect(totalOn(rows, '2026-12-21')).toBe(64)
  })

  it('a 6-hour workday makes a trip cost less', () => {
    // Mon Jan 11 – Wed Jan 13, 2027: 3 leave days.
    const eight = tripBalance(h({ accrualAmount: 0 }), [], '2027-01-11', '2027-01-13')
    const six = tripBalance(h({ accrualAmount: 0, hoursPerDay: 6 }), [], '2027-01-11', '2027-01-13')
    expect(eight).toMatchObject({ cost: 3, costHours: 24, before: 80, after: 56 })
    expect(six).toMatchObject({ cost: 3, costHours: 18, before: 80, after: 62 })
  })

  it('carried-over hours cover part of a day, the rest comes from this year', () => {
    const c = h({ balance: 40, carriedOver: 4, accrualAmount: 0, carryExpiry: '03-31', balanceDate: '2027-03-01' })
    const rows = ledger(c, new Set(['2027-03-02']), '2027-04-01')
    expect(totalOn(rows, '2027-03-02')).toBe(32)
    // Nothing carried left to expire.
    expect(totalOn(rows, '2027-04-01')).toBe(32)
  })

  it('an expiry from a picked date matches the old MM-DD ledger', () => {
    const fields = {
      leaveBalance: 80, leaveBalanceDate: '2027-03-01', leaveCarriedOver: 24, leaveAccrualAmount: 0,
      leaveAccrualPeriod: 'month', leaveAccrualStart: '', leaveCarryLimit: '', leaveHoursPerDay: 8,
    }
    const picked = balanceConfig({ ...fields, leaveCarryExpiry: '2026-03-31' })!
    const old = balanceConfig({ ...fields, leaveCarryExpiry: '03-31' })!
    const leave = new Set(['2027-03-30'])
    expect(ledger(picked, leave, '2028-04-01')).toEqual(ledger(old, leave, '2028-04-01'))
    expect(totalOn(ledger(picked, leave, '2027-04-01'), '2027-04-01')).toBe(56)
  })
})

describe('tripBalance', () => {
  const c = cfg({ accrualAmount: 0, balance: 5 })

  it('reports the balance before and after a trip', () => {
    // Mon Jan 11 – Fri Jan 15, 2027: 5 workdays.
    const r = tripBalance(c, [], '2027-01-11', '2027-01-15')
    expect(r).toEqual({ before: 5, after: 0, cost: 5, costHours: 5, hoursPerDay: 1, shortBy: 0, lowest: 0, accrued: 0, forfeited: 0, plannedOff: 0, losses: [] })
  })

  it('splits a trip across Jan 1 into accrual and forfeited carry-over', () => {
    // Balance 8 on Dec 17, 1.25/month, 5-day carry limit. Thu Dec 31 – Sat Jan 2:
    // Dec 31 and Jan 1 are leave (no holidays passed), Jan 1 forfeits and accrues.
    const r = tripBalance(cfg({ balance: 8, carryLimit: 5 }), [], '2026-12-31', '2027-01-02')
    expect(r.before).toBe(8)
    expect(r.cost).toBe(2)
    expect(r.accrued).toBe(1.25)
    expect(r.forfeited).toBe(2)
    expect(r.plannedOff).toBe(0)
    expect(r.after).toBe(round2(r.before - r.cost + r.accrued - r.forfeited))
  })

  it('counts carried days lost on the expiry date as forfeited', () => {
    const c = cfg({ balance: 10, carriedOver: 3, accrualAmount: 0, carryExpiry: '03-31', balanceDate: '2027-03-01' })
    const r = tripBalance(c, ['2027-03-30'], '2027-03-30', '2027-04-01')
    expect(r.forfeited).toBe(1)
    expect(r.plannedOff).toBe(1)
    expect(r.losses).toEqual([{ date: '2027-03-31', kind: 'expiry', hours: 1, during: true }])
  })

  it('names carry-over lost at New Year inside the trip (B-70)', () => {
    const r = tripBalance(cfg({ balance: 8, carryLimit: 5 }), [], '2026-12-31', '2027-01-02')
    expect(r.losses).toEqual([{ date: '2027-01-01', kind: 'newYear', hours: 2, limit: 5, during: true }])
  })

  it('names carry-over lost before the trip without changing the numbers (B-70)', () => {
    // Balance 48 h on Dec 17, 40 h carry limit, expiry Mar 31; trip in April.
    const c = cfg({ balance: 48, carryLimit: 40, accrualAmount: 0, carryExpiry: '03-31', hoursPerDay: 8 })
    const r = tripBalance(c, [], '2027-04-05', '2027-04-06')
    expect(r.losses).toEqual([
      { date: '2027-01-01', kind: 'newYear', hours: 8, limit: 40, during: false },
      { date: '2027-03-31', kind: 'expiry', hours: 40, during: false },
    ])
    expect(r.before).toBe(0)
    expect(r.forfeited).toBe(0)
  })

  it('has no losses with no carry limit or expiry', () => {
    expect(tripBalance(cfg({ balance: 48 }), [], '2027-04-05', '2027-04-06').losses).toEqual([])
  })

  it('a trip starting on the balance date costs PTO that day (B-71)', () => {
    // Thu Dec 17 – Fri Dec 18, 2026, balance 5 as of the start of Dec 17.
    const r = tripBalance(c, [], '2026-12-17', '2026-12-18')
    expect(r.before).toBe(5)
    expect(r.cost).toBe(2)
    expect(r.after).toBe(3)
    // Planned leave on the balance date counts too.
    expect(tripBalance(c, ['2026-12-17'], '2026-12-17', '2026-12-18')).toMatchObject({ cost: 1, after: 3, plannedOff: 1 })
  })

  it('a trip inside planned time off costs nothing more', () => {
    const planned = ['2027-01-11', '2027-01-12', '2027-01-13']
    const r = tripBalance(c, planned, '2027-01-12', '2027-01-13')
    expect(r.cost).toBe(0)
    expect(r.before).toBe(4)
    expect(r.after).toBe(2)
  })

  it('a partial overlap costs only the extra days', () => {
    const r = tripBalance(c, ['2027-01-11', '2027-01-12'], '2027-01-12', '2027-01-14')
    expect(r.cost).toBe(2)
  })

  it('flags a knock-on shortfall from later planned leave', () => {
    // Planned: Feb 1–4 (4 days). A 3-day trip in January leaves 2, then Feb takes it to -2.
    const planned = ['2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04']
    const r = tripBalance(c, planned, '2027-01-12', '2027-01-14')
    expect(r.after).toBe(2)
    expect(r.shortBy).toBe(2)
    expect(r.lowest).toBe(-2)
    expect(tripBalance(c, planned, '2027-01-12', '2027-01-12').shortBy).toBe(0)
  })
})

// B-69: a balance typed in a new year clears last year's carried-over hours.
describe('clearsCarryOver', () => {
  it('clears when the old balance date is in an earlier year', () => {
    expect(clearsCarryOver('2025-12-27', '2026-01-03', 16)).toBe(true)
    expect(clearsCarryOver('2024-06-01', '2026-12-17', 8)).toBe(true)
  })
  it('leaves it alone within the same year', () => {
    expect(clearsCarryOver('2026-01-02', '2026-12-17', 16)).toBe(false)
  })
  it('has nothing to clear at 0 hours or with no earlier date', () => {
    expect(clearsCarryOver('2025-12-27', '2026-01-03', 0)).toBe(false)
    expect(clearsCarryOver('', '2026-01-03', 16)).toBe(false)
  })
})

describe('settings labels (B-68)', () => {
  it('shows the expiry as month and day, every year', () => {
    expect(expiryLabel('2026-03-31')).toBe('Mar 31, every year')
    expect(expiryLabel('03-31')).toBe('Mar 31, every year')
    expect(expiryLabel('2027-12-05')).toBe('Dec 5, every year')
    expect(expiryLabel('')).toBeNull()
    expect(expiryLabel('2026-02-31')).toBeNull()
  })

  it('dates the balance, with the year only when it is not this year', () => {
    expect(balanceAsOf('2026-12-27', '2026-12-28')).toBe('Dec 27')
    expect(balanceAsOf('2025-12-27', '2026-01-02')).toBe('Dec 27, 2025')
    expect(balanceAsOf('', '2026-12-28')).toBeNull()
  })
})

describe('bank holidays cost no PTO (B-78)', () => {
  // The built-in US bank holidays calendar as the Day off calendar, fetched
  // over the leave scan the way FreePage does.
  const scanHolidays = (balanceDate: string, horizonEnd: string) => {
    const [from, to] = leaveScanRange(balanceDate, new Date(horizonEnd + 'T00:00:00').getTime())!
    return holidayDates(builtinEvents(BANK_HOLIDAYS_ID, new Date(from), new Date(to)))
  }
  const flat = (over: Partial<LeaveBalanceSettings> = {}) => cfg({ balance: 160, accrualAmount: 0, hoursPerDay: 8, ...over })

  it('a trip over Christmas skips the holiday: Thu Dec 24 – Mon Dec 28, 2026 costs 2 days, not 3', () => {
    const hol = scanHolidays('2026-12-17', '2027-02-15')
    const b = tripBalance(flat(), [], '2026-12-24', '2026-12-28', hol)
    expect(b.cost).toBe(2)
    expect(b.costHours).toBe(16)
    expect(b.after).toBe(144)
    expect(tripBalance(flat(), [], '2026-12-24', '2026-12-28').cost).toBe(3)
  })

  it('a holiday inside planned PTO before the search window still costs nothing', () => {
    // Balance as of Fri Nov 20; a Thanksgiving week off (Nov 23–27) is planned
    // before today (Dec 17). The scan reaches back to Nov 20, so Thanksgiving
    // (Thu Nov 26) is a day off: 4 days, not 5, come out before a January trip.
    const c = flat({ balanceDate: '2026-11-20' })
    const planned = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27']
    const hol = scanHolidays('2026-11-20', '2027-02-15')
    expect(hol.has('2026-11-26')).toBe(true)
    expect(tripBalance(c, planned, '2027-01-12', '2027-01-14', hol).before).toBe(160 - 4 * 8)
    // Holidays from the search window alone (today on) would miss it.
    const windowOnly = holidayDates(builtinEvents(BANK_HOLIDAYS_ID, new Date('2026-12-17T00:00:00'), new Date('2027-02-15T00:00:00')))
    expect(tripBalance(c, planned, '2027-01-12', '2027-01-14', windowOnly).before).toBe(160 - 5 * 8)
  })

  it('a holiday on the balance date itself is counted', () => {
    // Balance as of Thu Nov 26 (Thanksgiving), with Thu–Fri planned off: only Friday costs.
    const c = flat({ balanceDate: '2026-11-26' })
    const hol = scanHolidays('2026-11-26', '2027-02-15')
    expect(tripBalance(c, ['2026-11-26', '2026-11-27'], '2027-01-12', '2027-01-14', hol).before).toBe(152)
  })
})
