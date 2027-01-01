import { describe, expect, it } from 'vitest'
import { addDays, format } from 'date-fns'
import { bestScore, findFreeRuns, sortRuns, type TripRun } from '../src/lib/trips'
import { listedRuns } from '../src/components/TripResults'
import { DEFAULT_SETTINGS, parseSettingsImport } from '../src/store/settings'
import type { TripBalance } from '../src/lib/leaveBalance'

const TODAY = '2026-12-17'
const ymd = (n: number) => format(addDays(new Date(TODAY + 'T12:00:00'), n), 'yyyy-MM-dd')

/** A run whose best window starts `inDays` from today and costs `pto` days. */
const run = (inDays: number, pto: number, slack = 0): TripRun => ({
  start: ymd(inDays),
  end: ymd(inDays + 2),
  length: 3,
  slack,
  best: { start: ymd(inDays), end: ymd(inDays + 2), leaveDays: pto, days: [] },
})

describe('Getaway sort orders (B-92)', () => {
  // The plan's examples, unchanged: one PTO day is worth a month of waiting.
  const near1 = run(7, 1)
  const mid0 = run(21, 0)
  const far0 = run(60, 0)

  it('scores the plan examples: 0.7, 1.23 and 2', () => {
    expect(bestScore(mid0, TODAY)).toBeCloseTo(0.7)
    expect(bestScore(near1, TODAY)).toBeCloseTo(1.23, 2)
    expect(bestScore(far0, TODAY)).toBeCloseTo(2)
  })

  it('Best: no-PTO 21 days out beats 1-PTO 7 days out, which beats no-PTO 60 days out', () => {
    expect(sortRuns([far0, near1, mid0], 'best', TODAY)).toEqual([mid0, near1, far0])
  })

  it('Least PTO: fewest PTO days, then most slack, then earliest', () => {
    const roomy = run(90, 0, 2)
    expect(sortRuns([near1, far0, roomy, mid0], 'leastPto', TODAY)).toEqual([roomy, mid0, far0, near1])
  })

  it('Soonest: by the window’s first day', () => {
    expect(sortRuns([far0, mid0, near1], 'soonest', TODAY)).toEqual([near1, mid0, far0])
  })

  it('Best ties fall back to Least PTO order', () => {
    // 1 PTO today (1) ties no PTO 30 days out (1); no PTO goes first.
    const now1 = run(0, 1)
    const in30 = run(30, 0)
    expect(sortRuns([now1, in30], 'best', TODAY)).toEqual([in30, now1])
    // Same score and PTO: more slack first.
    const a = run(30, 0, 0)
    const b = run(30, 0, 3)
    expect(sortRuns([a, b], 'best', TODAY)).toEqual([b, a])
  })

  it('does not change the array it is given', () => {
    const input = [far0, near1, mid0]
    sortRuns(input, 'soonest', TODAY)
    expect(input).toEqual([far0, near1, mid0])
  })

  it('findFreeRuns still returns Least PTO order', () => {
    // Whole range clear: one run, so order is trivially Least PTO; the shared comparator is used.
    const runs = findFreeRuns([], new Date('2026-12-21T00:00'), new Date('2026-12-27T00:00'), { days: 3 })
    expect(sortRuns(runs, 'leastPto', TODAY)).toEqual(runs)
  })
})

describe('listedRuns with a sort (B-92)', () => {
  const B = (shortBy: number): TripBalance =>
    ({ before: 0, after: 0, cost: 0, costHours: 0, hoursPerDay: 8, accrued: 0, forfeited: 0, plannedOff: 0, lowest: 0, shortBy }) as TripBalance

  it('short trips go last in every order', () => {
    const soonShort = run(3, 0)
    const later = run(40, 2)
    const balances = new Map([
      [soonShort.start, B(8)],
      [later.start, B(0)],
    ])
    for (const sort of ['best', 'leastPto', 'soonest'] as const) {
      expect(listedRuns([soonShort, later], balances, sort, TODAY)).toEqual([later, soonShort])
    }
  })

  it('sorts every trip and cuts none (B-141)', () => {
    // Ten no-PTO trips; Least PTO puts the roomiest (latest here) first.
    const runs = Array.from({ length: 10 }, (_, i) => run(10 + i * 7, 0, i))
    const least = listedRuns(sortRuns(runs, 'leastPto', TODAY), undefined, 'leastPto', TODAY)
    expect(least).toHaveLength(10)
    expect(least[0].start).toBe(runs[9].start)
    const soon = listedRuns(runs, undefined, 'soonest', TODAY)
    expect(soon).toEqual(runs)
  })
})

describe('tripSort setting (B-92)', () => {
  it('defaults to Best', () => {
    expect(DEFAULT_SETTINGS.tripSort).toBe('best')
  })

  it('keeps a valid order from a file and drops an unknown one', () => {
    const ok = parseSettingsImport(JSON.stringify({ settingsVersion: 5, tripSort: 'soonest' }), DEFAULT_SETTINGS)
    expect(ok.ok && ok.settings.tripSort).toBe('soonest')
    const bad = parseSettingsImport(JSON.stringify({ settingsVersion: 5, tripSort: 'random' }), DEFAULT_SETTINGS)
    expect(bad.ok && bad.settings.tripSort).toBe('best')
  })
})
