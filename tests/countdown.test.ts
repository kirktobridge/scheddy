import { describe, expect, it } from 'vitest'
import { countdownHorizon, horizonPhrase, scarcityCountdown, seasonOf } from '../src/lib/countdown'

const d = (s: string) => new Date(s + 'T12:00:00')

describe('seasonOf', () => {
  it('maps months to meteorological seasons with inclusive ends', () => {
    expect(seasonOf(d('2026-12-17')).name).toBe('winter')
    expect(seasonOf(d('2026-12-17')).end.getFullYear()).toBe(2027)
    expect(seasonOf(d('2027-01-10')).end.getDate()).toBe(28)
    expect(seasonOf(d('2028-02-01')).end.getDate()).toBe(29) // leap year
    expect(seasonOf(d('2026-03-01')).name).toBe('spring')
    expect(seasonOf(d('2026-08-31')).name).toBe('summer')
    expect(seasonOf(d('2026-09-01')).name).toBe('fall')
  })
})

describe('countdownHorizon', () => {
  it('picks the sooner of season end and year end', () => {
    expect(countdownHorizon(d('2026-07-04'))).toEqual({ kind: 'season', name: 'summer', end: '2026-08-31' })
    expect(countdownHorizon(d('2026-12-17'))).toEqual({ kind: 'year', name: 'year', end: '2026-12-31' })
  })

  it('skips a horizon that is less than minDays away', () => {
    // Dec 26 → year end is 6 days away (counting today): fall through to winter.
    expect(countdownHorizon(d('2026-12-26'))).toEqual({ kind: 'season', name: 'winter', end: '2027-02-28' })
    // Dec 25 → exactly 7 days: still the year.
    expect(countdownHorizon(d('2026-12-25')).kind).toBe('year')
    // Aug 28 → summer ends in 4 days: the year is next.
    expect(countdownHorizon(d('2026-08-28'))).toEqual({ kind: 'year', name: 'year', end: '2026-12-31' })
  })

  it('phrases the horizon', () => {
    expect(horizonPhrase(countdownHorizon(d('2026-07-04')))).toBe('left this summer')
    expect(horizonPhrase(countdownHorizon(d('2026-12-17')))).toBe('left this year')
  })
})

describe('scarcityCountdown', () => {
  const yearEnd = { kind: 'year' as const, name: 'year' as const, end: '2026-12-31' }

  it('counts free Saturdays and Sundays through the horizon end, inclusive', () => {
    // Thu Dec 17 2026 → Saturdays 19, 26; Sundays 20, 27.
    const c = scarcityCountdown(['2026-12-19', '2026-12-27', '2027-01-02'], d('2026-12-17'), yearEnd)
    expect(c.saturdays).toEqual({ free: 1, total: 2 })
    expect(c.sundays).toEqual({ free: 1, total: 2 })
    expect(c.freeSaturdays).toEqual(['2026-12-19'])
  })

  it('counts a horizon that ends on a Saturday', () => {
    const h = { kind: 'season' as const, name: 'summer' as const, end: '2026-08-29' } // a Saturday
    const c = scarcityCountdown(['2026-08-29'], d('2026-08-24'), h)
    expect(c.saturdays).toEqual({ free: 1, total: 1 })
  })

  it('today-is-Saturday: counts today only while it is still free', () => {
    const today = d('2026-12-19') // Saturday
    expect(scarcityCountdown(['2026-12-19'], today, yearEnd).saturdays).toEqual({ free: 1, total: 2 })
    // Today already taken → no longer "left": out of the total too.
    expect(scarcityCountdown([], today, yearEnd).saturdays).toEqual({ free: 0, total: 1 })
  })

  it('ignores weekday dates passed in by mistake', () => {
    expect(scarcityCountdown(['2026-12-21'], d('2026-12-17'), yearEnd).saturdays.free).toBe(0)
  })
})
