import { describe, expect, it } from 'vitest'
import { findFreeRuns, tripKey, type TripRun } from '../src/lib/trips'
import { groupTrips, listedRuns } from '../src/components/TripResults'

// B-141 (docs/plans/vacation-year-view.md, part 1): the plan's examples, unchanged.
const d = (ymd: string) => new Date(ymd + 'T00:00')
const windows = (runs: TripRun[]) =>
  runs.map((r) => `${r.best.start}..${r.best.end}`).sort()

describe('trip options inside one clear stretch (B-141)', () => {
  it('5 days, clear Wed Jan 20 – Sun Feb 14, 2027 -> four trips a week apart', () => {
    const runs = findFreeRuns([], d('2027-01-20'), d('2027-02-14'), { days: 5 })
    expect(windows(runs)).toEqual([
      '2027-01-20..2027-01-24',
      '2027-01-27..2027-01-31',
      '2027-02-03..2027-02-07',
      '2027-02-10..2027-02-14',
    ])
  })

  it('3 days, clear Jan 20 – Feb 2, 2027 -> Jan 22–24 and Jan 29–31, 1 PTO day each', () => {
    const runs = findFreeRuns([], d('2027-01-20'), d('2027-02-02'), { days: 3 })
    expect(windows(runs)).toEqual(['2027-01-22..2027-01-24', '2027-01-29..2027-01-31'])
    expect(runs.map((r) => r.best.leaveDays)).toEqual([1, 1])
  })

  it('3 days, clear only Jan 20–24, 2027 -> Jan 22–24, one trip', () => {
    const runs = findFreeRuns([], d('2027-01-20'), d('2027-01-24'), { days: 3 })
    expect(windows(runs)).toEqual(['2027-01-22..2027-01-24'])
  })

  it('14 days in a long clear stretch -> starts at least 14 days apart', () => {
    const runs = findFreeRuns([], d('2027-01-01'), d('2027-06-30'), { days: 14 })
    const starts = runs.map((r) => r.best.start).sort()
    expect(starts.length).toBeGreaterThan(3)
    for (let i = 1; i < starts.length; i++) {
      const gap = (d(starts[i]).getTime() - d(starts[i - 1]).getTime()) / 86_400_000
      expect(Math.round(gap)).toBeGreaterThanOrEqual(14)
    }
  })

  it("options don't depend on the sort: each sort orders the same trips", () => {
    const runs = findFreeRuns([], d('2027-01-20'), d('2027-03-31'), { days: 5 })
    const keys = runs.map(tripKey).sort()
    for (const sort of ['best', 'leastPto', 'soonest'] as const) {
      expect(listedRuns(runs, undefined, sort, '2027-01-01').map(tripKey).sort()).toEqual(keys)
    }
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('groupTrips (B-141)', () => {
  const year = findFreeRuns([], d('2027-01-02'), d('2027-12-31'), { days: 5 })
  const ordered = listedRuns(year, undefined, 'soonest', '2027-01-01')

  it('a trip belongs to the month it starts in: Jul 30 – Aug 3 -> July', () => {
    const run = findFreeRuns([], d('2027-07-30'), d('2027-08-03'), { days: 5 })
    const g = groupTrips([...ordered.filter((r) => r.best.start < '2027-07-01'), ...run], '2027-06-01', '2027-08-31')
    expect(g.flat).toBe(false)
    if (g.flat) return
    expect(g.months.find((m) => m.month === '2027-07')!.runs.map(tripKey)).toEqual(['2027-07-30'])
    expect(g.months.find((m) => m.month === '2027-08')!.runs).toEqual([])
  })

  it('more than 3 months -> top 3 picks, each from a different month, and a row per month', () => {
    const g = groupTrips(ordered, '2027-01-02', '2027-12-31')
    expect(g.flat).toBe(false)
    if (g.flat) return
    expect(g.picks).toHaveLength(3)
    expect(new Set(g.picks.map((r) => r.best.start.slice(0, 7))).size).toBe(3)
    expect(g.months.map((m) => m.month)).toEqual(
      Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}`),
    )
  })

  it('window Jun 1 – Aug 31 -> three month rows and no top picks', () => {
    const g = groupTrips(ordered, '2027-06-01', '2027-08-31')
    expect(g.flat).toBe(false)
    if (g.flat) return
    expect(g.months).toHaveLength(3)
    expect(g.picks).toEqual([])
  })

  it('window inside one month (Jan 11–30) -> flat list', () => {
    expect(groupTrips(ordered, '2027-01-11', '2027-01-30').flat).toBe(true)
  })

  it('3 trips or fewer -> flat list', () => {
    expect(groupTrips(ordered.slice(0, 3), '2027-01-02', '2027-12-31').flat).toBe(true)
  })
})
