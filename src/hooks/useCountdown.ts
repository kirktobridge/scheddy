import { useMemo } from 'react'
import { endOfDay, startOfDay } from 'date-fns'
import { buildBusy, dedupeEvents, unbookedWeekendDayDates } from '../lib/metrics'
import { countdownHorizon, scarcityCountdown, type ScarcityCountdown } from '../lib/countdown'
import { useSettings } from '../store/settings'
import { useEvents } from './useEvents'

/**
 * Scarcity countdown for the defense rail (B-21): free Saturdays/Sundays from
 * now to the season or year end. Fetches the blocking calendars out to that end
 * (it can lie past the canvas horizon) and counts with the same all-windows-free
 * weekend logic as the month metrics, so the two never disagree on a date.
 * Returns null until the events load.
 */
export function useCountdown(nowMs: number): ScarcityCountdown | null {
  const [settings] = useSettings()
  const startMs = startOfDay(new Date(nowMs)).getTime()
  const horizon = useMemo(() => countdownHorizon(new Date(startMs)), [startMs])
  const endMs = endOfDay(new Date(horizon.end + 'T12:00:00')).getTime()
  const { events } = useEvents(startMs, endMs)

  const allDayCalendarIds = useMemo(
    () => new Set(settings.allDayBlockingCalendarIds),
    [settings.allDayBlockingCalendarIds],
  )
  return useMemo(() => {
    if (!events) return null
    const busy = buildBusy(dedupeEvents(events), {
      rules: settings.metricRules,
      allDay: settings.blockAllDayEvents,
      allDayCalendarIds,
    })
    const now = new Date(nowMs)
    const free = unbookedWeekendDayDates(busy, settings.windows, now, new Date(endMs), {
      threshold: settings.freeThreshold,
      now,
    })
    return scarcityCountdown(free, now, horizon)
  }, [events, settings.metricRules, settings.blockAllDayEvents, allDayCalendarIds, settings.windows, settings.freeThreshold, nowMs, endMs, horizon])
}
