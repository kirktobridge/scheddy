import { useCallback, useEffect, useRef, useState } from 'react'
import { endOfMonth } from 'date-fns'
import { listEventsMulti } from '../api/calendar'
import { getSnapshotStore } from '../api/snapshotStore'
import { summarizeMonths } from '../lib/metrics'
import { missingMonths, monthFromKey, monthKey, monthsToClose, type MonthlyRecord } from '../lib/snapshots'
import { useSettings } from '../store/settings'

export interface MonthlyHistory {
  /** Closed-month records, oldest first (empty until loaded). */
  records: MonthlyRecord[]
  loaded: boolean
  /** A close or backfill fetch is running. */
  working: boolean
  error: string | null
  /** Months in the last year that have no record (what `backfill` would fill). */
  missing: string[]
  /** The "load history" action: fetch and record every missing month of the last year. */
  backfill: () => void
}

/**
 * Monthly metric history (B-21). On load, and again when the month turns while
 * the app is open, closes every month since the last record (just last month on
 * first use) with one events fetch; the older year waits for `backfill`. Records
 * hold counts only and keep the settings they were computed with (new rules
 * apply going forward). Failures are remembered per session, so a broken fetch
 * does not retry in a loop.
 */
export function useMonthlyHistory(nowMs: number): MonthlyHistory {
  const [settings] = useSettings()
  const [records, setRecords] = useState<MonthlyRecord[] | null>(null)
  const [pending, setPending] = useState<{ months: string[]; source: MonthlyRecord['source'] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const attempted = useRef(new Set<string>())
  // Read settings at fetch time without making them an effect trigger.
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const currentMonth = monthKey(new Date(nowMs))
  const canFetch = settings.blockingCalendarIds.length > 0

  useEffect(() => {
    let alive = true
    void getSnapshotStore()
      .list('monthly')
      .then((r) => alive && setRecords(r))
    return () => {
      alive = false
    }
  }, [])

  // Auto-close: last month (and any months skipped while the app was unused).
  useEffect(() => {
    if (!records || pending || !canFetch) return
    const toClose = monthsToClose(
      records.map((r) => r.month),
      monthFromKey(currentMonth),
    ).filter((m) => !attempted.current.has(m))
    if (toClose.length) setPending({ months: toClose, source: 'close' })
  }, [records, pending, canFetch, currentMonth])

  useEffect(() => {
    if (!pending) return
    let alive = true
    const s = settingsRef.current
    for (const m of pending.months) attempted.current.add(m)
    const from = monthFromKey(pending.months[0])
    const to = endOfMonth(monthFromKey(pending.months[pending.months.length - 1]))
    const store = getSnapshotStore()
    void (async () => {
      try {
        const events = await listEventsMulti(s.blockingCalendarIds, from, to)
        const sums = summarizeMonths(events, pending.months, {
          rules: s.metricRules,
          allDay: s.blockAllDayEvents,
          allDayCalendarIds: new Set(s.allDayBlockingCalendarIds),
          windows: s.windows,
          threshold: s.freeThreshold,
        })
        const computedAt = Date.now()
        for (const [month, sum] of sums) {
          await store.put('monthly', { v: 1, month, ...sum, computedAt, source: pending.source })
        }
        const all = await store.list('monthly')
        if (alive) {
          setRecords(all)
          setError(null)
        }
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (alive) setPending(null)
      }
    })()
    return () => {
      alive = false
    }
  }, [pending])

  const missing = records ? missingMonths(records.map((r) => r.month), monthFromKey(currentMonth)) : []
  const backfill = useCallback(() => {
    if (!records || pending || !canFetch) return
    const months = missingMonths(records.map((r) => r.month), monthFromKey(currentMonth))
    if (months.length) setPending({ months, source: 'backfill' })
  }, [records, pending, canFetch, currentMonth])

  return { records: records ?? [], loaded: records !== null, working: pending !== null, error, missing, backfill }
}
