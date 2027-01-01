// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { format, startOfMonth, subMonths } from 'date-fns'
import { useMonthlyHistory } from '../src/hooks/useMonthlyHistory'
import { _setSnapshotStore, createMemorySnapshotStore, getSnapshotStore } from '../src/api/snapshotStore'
import { enableMockMode } from './helpers/mockApp'

// A function, not a constant: module load runs before setup.ts pins the clock.
const lastMonth = () => format(subMonths(startOfMonth(new Date()), 1), 'yyyy-MM')

afterEach(() => _setSnapshotStore(null))

describe('useMonthlyHistory (B-21)', () => {
  it('first open closes last month from events, then backfill fills the year', async () => {
    enableMockMode()
    const store = createMemorySnapshotStore()
    _setSnapshotStore(store)
    const { result } = renderHook(() => useMonthlyHistory(Date.now()))
    await waitFor(() => expect(result.current.records.map((r) => r.month)).toEqual([lastMonth()]))
    const rec = result.current.records[0]
    expect(rec.source).toBe('close')
    // Counts only: every metric key, no event data.
    expect(Object.keys(rec.perMetric).sort()).toEqual(['evenings', 'rule:date-nights', 'rule:gym', 'rule:trips', 'weekend'])
    expect(result.current.missing).toHaveLength(11)

    act(() => result.current.backfill())
    await waitFor(() => expect(result.current.records).toHaveLength(12))
    expect(result.current.missing).toEqual([])
    expect(result.current.records.filter((r) => r.source === 'backfill')).toHaveLength(11)
    expect(await store.list('monthly')).toHaveLength(12)
  })

  it('mock mode serves the seeded fixture year and closes nothing', async () => {
    enableMockMode()
    const { result } = renderHook(() => useMonthlyHistory(Date.now()))
    await waitFor(() => expect(result.current.loaded).toBe(true))
    expect(result.current.records).toHaveLength(12)
    expect(result.current.records[11].month).toBe(lastMonth())
    expect(result.current.working).toBe(false)
    expect((await getSnapshotStore().list('monthly'))[0].source).toBe('backfill')
  })
})
