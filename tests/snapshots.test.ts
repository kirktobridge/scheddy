import { afterEach, describe, expect, it } from 'vitest'
import {
  isReadable,
  keysToPrune,
  missingMonths,
  monthRange,
  monthsToClose,
  RETENTION,
  type DailySnapshot,
  type MonthlyRecord,
} from '../src/lib/snapshots'
import { _setSnapshotStore, createMemorySnapshotStore, getSnapshotStore } from '../src/api/snapshotStore'

const d = (s: string) => new Date(s + 'T12:00:00')
const rec = (month: string, evenings = 1): MonthlyRecord => ({
  v: 1,
  month,
  perMetric: { evenings },
  labels: { evenings: 'Unbooked evenings' },
  computedAt: 0,
  source: 'close',
})

describe('monthRange', () => {
  it('is inclusive and crosses years', () => {
    expect(monthRange('2026-11', '2027-02')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02'])
    expect(monthRange('2026-05', '2026-04')).toEqual([])
  })
})

describe('monthsToClose (month-close detection)', () => {
  it('first use closes only last month', () => {
    expect(monthsToClose([], d('2026-12-17'))).toEqual(['2026-11'])
    expect(monthsToClose([], d('2027-01-01'))).toEqual(['2026-12'])
  })

  it('nothing to do when last month is recorded', () => {
    expect(monthsToClose(['2026-10', '2026-11'], d('2026-12-17'))).toEqual([])
  })

  it('a gap in app usage closes every skipped month', () => {
    expect(monthsToClose(['2026-08'], d('2026-12-02'))).toEqual(['2026-09', '2026-10', '2026-11'])
  })

  it('caps a long gap at the backfill window', () => {
    const out = monthsToClose(['2023-01'], d('2026-12-02'))
    expect(out).toHaveLength(12)
    expect(out[0]).toBe('2025-12')
    expect(out[11]).toBe('2026-11')
  })

  it('never closes the current month, and ignores stray future keys', () => {
    expect(monthsToClose(['2026-12', '2027-03'], d('2026-12-17'))).toEqual(['2026-11'])
  })
})

describe('missingMonths (backfill)', () => {
  it('lists every unrecorded month of the last year', () => {
    const out = missingMonths(['2026-11', '2026-06'], d('2026-12-17'))
    expect(out).toHaveLength(10)
    expect(out).not.toContain('2026-06')
    expect(out[0]).toBe('2025-12')
    expect(out).not.toContain('2026-12')
  })
})

describe('keysToPrune / isReadable', () => {
  it('drops the oldest beyond the cap', () => {
    expect(keysToPrune(['2026-03', '2026-01', '2026-02'], 2)).toEqual(['2026-01'])
    expect(keysToPrune(['2026-01'], 5)).toEqual([])
  })

  it('reads only the current schema version', () => {
    expect(isReadable('monthly', rec('2026-01'))).toBe(true)
    expect(isReadable('monthly', { ...rec('2026-01'), v: 2 })).toBe(false)
    expect(isReadable('daily', rec('2026-01'))).toBe(false) // no `date`
    expect(isReadable('monthly', null)).toBe(false)
  })
})

describe('snapshot store (memory backend)', () => {
  afterEach(() => _setSnapshotStore(null))

  it('round-trips both kinds independently, listed in key order', async () => {
    const store = createMemorySnapshotStore()
    await store.put('monthly', rec('2026-03'))
    await store.put('monthly', rec('2026-01'))
    const day: DailySnapshot = { v: 1, date: '2026-12-17', windows: 3, free: '3021', sig: 'x', freeSlotsInHorizon: 6, freeWeekendDays: 1 }
    await store.put('daily', day)
    expect((await store.list('monthly')).map((r) => r.month)).toEqual(['2026-01', '2026-03'])
    expect(await store.list('daily')).toEqual([day])
    expect(await store.get('monthly', '2026-03')).toEqual(rec('2026-03'))
    expect(await store.get('daily', '2026-03')).toBeUndefined()
  })

  it('overwrites a key and removes', async () => {
    const store = createMemorySnapshotStore()
    await store.put('monthly', rec('2026-01', 1))
    await store.put('monthly', rec('2026-01', 9))
    expect((await store.get('monthly', '2026-01'))?.perMetric.evenings).toBe(9)
    await store.remove('monthly', '2026-01')
    expect(await store.list('monthly')).toEqual([])
  })

  it('prunes to the retention cap on put', async () => {
    const store = createMemorySnapshotStore()
    const months = monthRange('2010-01', '2020-12') // 132 months
    for (const m of months) await store.put('monthly', rec(m))
    const kept = await store.list('monthly')
    expect(kept).toHaveLength(RETENTION.monthly)
    expect(kept[0].month).toBe(months[months.length - RETENTION.monthly])
  })

  it('falls back to memory without IndexedDB (node)', async () => {
    const store = getSnapshotStore()
    await store.put('monthly', rec('2026-01'))
    expect(await getSnapshotStore().list('monthly')).toHaveLength(1)
  })
})
