import { describe, expect, it } from 'vitest'
import { bankHolidays, leaveBreakdown } from '../src/lib/leave'
import { leaveDaysNeeded } from '../src/lib/trips'

const kinds = (b: ReturnType<typeof leaveBreakdown>) => b.days.map((d) => `${d.date.slice(5)} ${d.kind}`)

describe('leaveBreakdown', () => {
  it('with no home days, every non-holiday weekday is leave', () => {
    // Thu Jan 7 – Wed Jan 13, 2027; Mon Jan 11 a holiday.
    const b = leaveBreakdown('2027-01-07', '2027-01-13', new Set(['2027-01-11']))
    expect(b.leave).toBe(4)
    expect(kinds(b)).toEqual([
      '01-07 leave', '01-08 leave', '01-09 weekend', '01-10 weekend', '01-11 holiday', '01-12 leave', '01-13 leave',
    ])
    expect(leaveDaysNeeded('2027-01-07', '2027-01-13', new Set(['2027-01-11']))).toBe(4)
  })

  it('caps home days per Mon–Sun week, counted inside the trip', () => {
    // Mon Jan 4 – Fri Jan 15: two full work weeks, 2 home days each.
    const b = leaveBreakdown('2027-01-04', '2027-01-15', undefined, { homeDaysPerWeek: 2 })
    expect(b.leave).toBe(6)
    expect(b.days.filter((d) => d.kind === 'home')).toHaveLength(4)
  })

  it('back to back off: the plan example (Thu–Tue, Monday a holiday) costs 1 day', () => {
    const b = leaveBreakdown('2027-01-07', '2027-01-12', new Set(['2027-01-11']), {
      homeDaysPerWeek: 2,
      homeDaysBackToBack: false,
    })
    expect(b.leave).toBe(1)
    expect(kinds(b)).toEqual([
      '01-07 home', '01-08 leave', '01-09 weekend', '01-10 weekend', '01-11 holiday', '01-12 home',
    ])
  })

  it('a holiday is an office day: Fri–Tue over a Monday holiday costs 0 (B-54)', () => {
    const b = leaveBreakdown('2027-01-08', '2027-01-12', new Set(['2027-01-11']), {
      homeDaysPerWeek: 2,
      homeDaysBackToBack: false,
    })
    expect(b.leave).toBe(0)
    expect(kinds(b)).toEqual(['01-08 home', '01-09 weekend', '01-10 weekend', '01-11 holiday', '01-12 home'])
  })

  it("the user's Wed–Sun example: home, PTO, home costs 1 (B-54)", () => {
    // Wed Jan 6 – Sun Jan 10, 2027; 2 home days, not back to back.
    const b = leaveBreakdown('2027-01-06', '2027-01-10', undefined, { homeDaysPerWeek: 2, homeDaysBackToBack: false })
    expect(b.leave).toBe(1)
    expect(kinds(b)).toEqual(['01-06 home', '01-07 leave', '01-08 home', '01-09 weekend', '01-10 weekend'])
  })

  it('back to back off treats Fri→Mon as adjacent', () => {
    // Fri Jan 8 – Mon Jan 11: two workdays in different weeks, adjacent.
    const off = leaveBreakdown('2027-01-08', '2027-01-11', undefined, { homeDaysPerWeek: 1, homeDaysBackToBack: false })
    expect(off.leave).toBe(1)
    const on = leaveBreakdown('2027-01-08', '2027-01-11', undefined, { homeDaysPerWeek: 1, homeDaysBackToBack: true })
    expect(on.leave).toBe(0)
  })

  it('back to back on with a big cap makes a week free', () => {
    expect(leaveBreakdown('2027-01-04', '2027-01-08', undefined, { homeDaysPerWeek: 5 }).leave).toBe(0)
  })
})

describe('bankHolidays', () => {
  it('moves a Sunday holiday to Monday', () => {
    const h = bankHolidays(2027)
    expect(h.has('2027-07-05')).toBe(true)
    expect(h.has('2027-07-04')).toBe(false)
  })

  it('gives no weekday off for a Saturday holiday', () => {
    const h = bankHolidays(2027)
    expect(h.has('2027-12-24')).toBe(false)
    expect(h.has('2027-12-25')).toBe(false)
  })

  it('works out the floating Mondays and Thanksgiving', () => {
    const h = bankHolidays(2027)
    for (const d of ['2027-01-18', '2027-02-15', '2027-05-31', '2027-09-06', '2027-10-11', '2027-11-25', '2027-11-11']) {
      expect(h.has(d), d).toBe(true)
    }
    expect(h.size).toBe(9) // 11 holidays, Juneteenth (Sat) and Christmas (Sat) give none
  })
})
