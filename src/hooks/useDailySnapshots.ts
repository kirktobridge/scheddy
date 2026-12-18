import { useEffect, useRef, useState } from 'react'
import { addDays, startOfDay } from 'date-fns'
import { listEventsMulti } from '../api/calendar'
import { isMockMode, mockDailyHistory } from '../api/mock'
import { getSnapshotStore } from '../api/snapshotStore'
import { buildBusy, dedupeEvents } from '../lib/metrics'
import { dayKey, type DailySnapshot } from '../lib/snapshots'
import { buildDailySnapshot, settingsSig } from '../lib/velocity'
import { useSettings, type Settings } from '../store/settings'

/** The settings that change what a snapshot's digits mean. */
export function snapshotSig(s: Settings): string {
  return settingsSig({
    windows: s.windows,
    threshold: s.freeThreshold,
    calendars: [...s.blockingCalendarIds].sort(),
    allDay: s.blockAllDayEvents,
    allDayCalendars: [...s.allDayBlockingCalendarIds].sort(),
    rules: s.metricRules.map((r) => [r.keyword, r.matchDescription, r.blocking ?? false, r.allDay ?? null, r.calendarIds ?? []]),
  })
}

/**
 * Daily availability snapshots (B-16). Once per day on app open (and when the
 * day turns while open), records free-window counts for the next
 * `maxHorizonDays` days with one events fetch, then serves the history for the
 * velocity math. Best-effort: a failed fetch is not retried that day.
 */
export function useDailySnapshots(nowMs: number): DailySnapshot[] {
  const [settings] = useSettings()
  const [snaps, setSnaps] = useState<DailySnapshot[] | null>(null)
  const attempted = useRef(new Set<string>())
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const today = dayKey(new Date(nowMs))
  const canFetch = settings.blockingCalendarIds.length > 0

  useEffect(() => {
    let alive = true
    void getSnapshotStore()
      .list('daily')
      .then((r) => alive && setSnaps(r))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!snaps || !canFetch || attempted.current.has(today)) return
    if (snaps.some((s) => s.date === today)) return
    // Marked before the fetch so a re-run (StrictMode, a snaps update) never
    // fetches twice; the result is applied regardless of which run started it.
    attempted.current.add(today)
    const s = settingsRef.current
    const start = startOfDay(new Date(today + 'T12:00:00'))
    const days = Math.max(1, s.maxHorizonDays)
    const store = getSnapshotStore()
    void (async () => {
      try {
        const events = await listEventsMulti(s.blockingCalendarIds, start, addDays(start, days))
        const busy = buildBusy(dedupeEvents(events), {
          rules: s.metricRules,
          allDay: s.blockAllDayEvents,
          allDayCalendarIds: new Set(s.allDayBlockingCalendarIds),
        })
        const snap = buildDailySnapshot(busy, s.windows, start, days, { threshold: s.freeThreshold, sig: snapshotSig(s) })
        await store.put('daily', snap)
        // Mock mode: give the demo a month of history behind today so velocity speaks.
        if (isMockMode() && snaps.length === 0) {
          for (const h of mockDailyHistory(snap)) await store.put('daily', h)
        }
        const all = await store.list('daily')
        setSnaps(all)
      } catch {
        // Best-effort: no snapshot today.
      }
    })()
  }, [snaps, canFetch, today])

  return snaps ?? []
}
