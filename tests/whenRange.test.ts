import { beforeEach, describe, expect, it } from 'vitest'
import { format } from 'date-fns'
import { resolveRange } from '../src/hooks/useQueryMode'
import { findFreeRuns } from '../src/lib/trips'
import type { BusyInterval } from '../src/lib/availability'

// The clock is pinned to 2026-12-17 10:00 (tests/setup.ts), per test, so read it inside one.
let now: Date
beforeEach(() => {
  now = new Date()
})
const horizon = new Date('2027-02-14T00:00:00').getTime()
const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
const span = (r: { range: [Date, Date] }) => r.range.map(ymd)

describe('When range (B-131)', () => {
  it('nothing picked: tomorrow to the canvas horizon', () => {
    const r = resolveRange(null, now, horizon)
    expect(span(r)).toEqual(['2026-12-18', '2027-02-14'])
    expect(r.picked).toBe(false)
  })

  it('a picked range is used as is', () => {
    const r = resolveRange({ from: '2027-01-11', to: '2027-01-30' }, now, horizon)
    expect(span(r)).toEqual(['2027-01-11', '2027-01-30'])
    expect(r.picked).toBe(true)
  })

  it('a first day that has passed starts tomorrow', () => {
    expect(span(resolveRange({ from: '2026-12-01', to: '2027-01-30' }, now, horizon))).toEqual(['2026-12-18', '2027-01-30'])
  })

  it('a last day that has passed too acts as nothing picked', () => {
    const r = resolveRange({ from: '2026-12-01', to: '2026-12-17' }, now, horizon)
    expect(span(r)).toEqual(['2026-12-18', '2027-02-14'])
    expect(r.picked).toBe(false)
  })

  it('reaches no further than 365 days ahead', () => {
    expect(span(resolveRange({ from: '2027-06-01', to: '2028-06-01' }, now, horizon))).toEqual(['2027-06-01', '2027-12-17'])
  })

  it('the whole trip has to fit: Jan 11–30, 3 days, clear Jan 26 – Feb 3', () => {
    // Busy every day but Jan 26 – Feb 3.
    const busy: BusyInterval[] = []
    for (let d = new Date('2027-01-01T00:00:00'); d < new Date('2027-02-10T00:00:00'); d = new Date(d.getTime() + 86400000)) {
      const iso = ymd(d)
      if (iso >= '2027-01-26' && iso <= '2027-02-03') continue
      busy.push({ start: new Date(iso + 'T09:00:00'), end: new Date(iso + 'T17:00:00') })
    }
    const { range } = resolveRange({ from: '2027-01-11', to: '2027-01-30' }, now, horizon)
    const runs = findFreeRuns(busy, range[0], range[1], { days: 3 })
    expect(runs.map((r) => [r.start, r.end])).toEqual([['2027-01-26', '2027-01-30']])
    // Jan 30 – Feb 1 is never offered.
    expect(runs.every((r) => r.best.end <= '2027-01-30')).toBe(true)
  })
})
