import { describe, expect, it } from 'vitest'
import { addDays, format } from 'date-fns'
import {
  baselineRate,
  buildDailySnapshot,
  fillingFast,
  freeOn,
  monthVelocities,
  settingsSig,
  velocityPhrase,
} from '../src/lib/velocity'
import type { DailySnapshot } from '../src/lib/snapshots'
import type { Windows } from '../src/lib/availability'
import { mockDailyHistory } from '../src/api/mock'

const windows: Windows = {
  morning: { start: '08:00', end: '12:00' },
  afternoon: { start: '12:00', end: '17:00' },
  evening: { start: '17:00', end: '22:00' },
}
const k = (base: string, n: number) => format(addDays(new Date(base + 'T12:00:00'), n), 'yyyy-MM-dd')

/**
 * A snapshot taken on `date` over `span` days where `freeAt(day)` gives each
 * day's free windows (default: all 3).
 */
function snap(date: string, freeAt: (day: string) => number = () => 3, span = 90, sig = 's'): DailySnapshot {
  let free = ''
  for (let i = 0; i < span; i++) free += String(freeAt(k(date, i)))
  return { v: 1, date, windows: 3, free, sig, freeSlotsInHorizon: 0, freeWeekendDays: 0 }
}

/** Daily snapshots from `start` for `n` days, each with the same per-day view. */
const series = (start: string, n: number, freeAt: (snapDate: string, day: string) => number) =>
  Array.from({ length: n }, (_, i) => snap(k(start, i), (day) => freeAt(k(start, i), day)))

describe('buildDailySnapshot', () => {
  it('records free windows per day and the weekend/slot totals', () => {
    // Thu 2026-12-17 … Sun 12-20; Saturday evening booked.
    const busy = [{ start: new Date('2026-12-19T17:00'), end: new Date('2026-12-19T22:00') }]
    const s = buildDailySnapshot(busy, windows, new Date('2026-12-17T15:00'), 4, { sig: 'x' })
    expect(s.date).toBe('2026-12-17')
    expect(s.free).toBe('3323') // today counts as a whole day
    expect(s.freeSlotsInHorizon).toBe(11)
    expect(s.freeWeekendDays).toBe(1) // Sunday only
    expect(freeOn(s, '2026-12-19')).toBe(2)
    expect(freeOn(s, '2026-12-16')).toBeUndefined()
    expect(freeOn(s, '2026-12-21')).toBeUndefined()
  })

  it('settingsSig is stable and sensitive', () => {
    expect(settingsSig({ a: 1 })).toBe(settingsSig({ a: 1 }))
    expect(settingsSig({ a: 1 })).not.toBe(settingsSig({ a: 2 }))
  })
})

describe('velocity', () => {
  // Quiet background: one slot per week booked somewhere in February, before the window.
  // Hot: during the last week (Jan 9…14), six January days lose a window each.
  const hotDays = ['2027-01-20', '2027-01-21', '2027-01-22', '2027-01-26', '2027-01-27', '2027-01-28']
  const history = series('2026-12-25', 22, (snapDate, day) => {
    if (hotDays.includes(day) && snapDate >= k('2027-01-09', hotDays.indexOf(day))) return 2
    if (day === '2027-02-10' && snapDate >= '2027-01-01') return 2
    return 3
  })

  it('stays silent with under two weeks of history', () => {
    expect(monthVelocities(history.slice(-10))).toEqual([])
    expect(fillingFast(history.slice(-10))).toBeNull()
  })

  it('baseline is the usual rate before the window', () => {
    const r = baselineRate(history, 's', '2027-01-08')!
    expect(r).toBeGreaterThan(0)
    expect(r).toBeLessThan(0.01)
  })

  it('flags the month filling far faster than usual and spells it out', () => {
    const v = fillingFast(history)!
    expect(v.month).toBe('2027-01')
    expect(v.from).toBe('2027-01-08')
    expect(v.to).toBe('2027-01-15')
    expect(v.filled).toBe(6)
    expect(v.ratio).toBeGreaterThan(2)
    const p = velocityPhrase(v)
    expect(p.label).toBe('January filling fast')
    expect(p.hero).toBe(6)
    expect(p.detail).toMatch(/^slots booked this week · (~\d+|over 10)× the usual pace$/)
  })

  it('ignores months filling at the usual pace', () => {
    expect(monthVelocities(history).find((m) => m.month === '2027-02')!.filled).toBe(0)
  })

  it('a settings change is not a booking: other-sig snapshots are not compared', () => {
    const changed = [...history.slice(0, -1), { ...history[history.length - 1], sig: 'other', free: '0'.repeat(90) }]
    expect(fillingFast(changed)).toBeNull()
  })

  it('projects when free weekend days run out', () => {
    // Weekends in Jan 2027 after the 15th: 16,17,23,24,30,31. Two went last week.
    const wk = ['2027-01-16', '2027-01-17']
    const h = series('2026-12-25', 22, (snapDate, day) => (wk.includes(day) && snapDate >= '2027-01-10' ? 2 : 3))
    const [jan] = monthVelocities(h).filter((m) => m.month === '2027-01')
    expect(jan.weekendLeft).toBe(4)
    // 2 lost in 7 days → 4 left gone in 14 days.
    expect(jan.weekendGoneBy).toBe('2027-01-29')
  })
})

describe('mockDailyHistory', () => {
  it('makes next month the one filling fast', () => {
    const latest = snap('2026-12-17', (day) => (day.startsWith('2027-01') && !day.endsWith('0') ? 2 : 3))
    const all = [...mockDailyHistory(latest), latest]
    expect(all).toHaveLength(29)
    const v = fillingFast(all)!
    expect(v.month).toBe('2027-01')
    expect(v.filled).toBe(8)
  })
})
