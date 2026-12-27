import { useMemo } from 'react'
import { addDays } from 'date-fns'
import { orderFreeDays, type RankOpts, type Slot } from '../lib/availability'
import { dedupeEvents, matchRule } from '../lib/metrics'
import { computeRhythm, validCadence, type Rhythm } from '../lib/rituals'
import { useSettings, type MetricRule } from '../store/settings'
import { useEvents } from './useEvents'

export interface RitualView {
  rule: MetricRule
  rhythm: Rhythm
}

/** How far back the rituals scan looks: covers the longest sensible interval. */
const RITUAL_LOOKBACK_DAYS = 365

/**
 * Rituals (B-20) for the Free view: every rule with a cadence gets its rhythm.
 * One shared scan (a year back through the horizon) over the blocking calendars
 * plus any calendars the cadenced rules are scoped to — one stream, not one per
 * rule. Idle when no rule has a cadence. Suggestions come from the same free-day
 * map and ranking as the picks.
 */
export function useRituals(
  byDate: Map<string, Slot[]>,
  blocked: Set<string>,
  rank: Omit<RankOpts, 'count'>,
  nowMs: number,
  horizonEndMs: number,
  /** Rule to skip: the date rule's interval rhythm has its own relationship row. */
  skipRuleId?: string,
): RitualView[] {
  const [settings] = useSettings()
  const cadenced = useMemo(
    () => settings.metricRules.filter((r) => r.id !== skipRuleId && validCadence(r.cadence)),
    [settings.metricRules, skipRuleId],
  )
  const ids = useMemo(
    () =>
      cadenced.length
        ? [...new Set([...settings.blockingCalendarIds, ...cadenced.flatMap((r) => r.calendarIds ?? [])])]
        : [],
    [cadenced, settings.blockingCalendarIds],
  )
  const today = new Date(nowMs)
  const startMs = addDays(new Date(today.getFullYear(), today.getMonth(), today.getDate()), -RITUAL_LOOKBACK_DAYS).getTime()
  const scan = useEvents(startMs, horizonEndMs, ids)

  const ranked = useMemo(
    () => (cadenced.length ? orderFreeDays([...byDate.entries()], blocked, rank).map(([d]) => d) : []),
    [cadenced.length, byDate, blocked, rank],
  )

  return useMemo(() => {
    if (!cadenced.length) return []
    const events = dedupeEvents(scan.events ?? [])
    const now = new Date(nowMs)
    const out: RitualView[] = []
    for (const rule of cadenced) {
      const rhythm = computeRhythm(rule.cadence!, matchRule(events, rule), now, ranked)
      if (rhythm) out.push({ rule, rhythm })
    }
    return out
  }, [cadenced, scan.events, nowMs, ranked])
}
