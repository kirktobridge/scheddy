import { useMemo } from 'react'
import { endOfMonth, format, startOfMonth, startOfWeek } from 'date-fns'
import type { RankOpts, Slot } from '../lib/availability'
import { freeSlotsByDate } from '../lib/annotate'
import { applyRuleOverrides } from '../lib/metrics'
import { evaluateBudget, headlineStatus, isBudgetTargetValid, type Budget, type BudgetStatus } from '../lib/budgets'
import { useSettings } from '../store/settings'
import { useBusy } from './useBusy'
import { useEvents } from './useEvents'

export interface BudgetView {
  budget: Budget
  /** The period the rail row leads with (soonest at risk in the selected month). */
  status: BudgetStatus
}

/**
 * Time budgets (B-15) for the Free view. The live `byDate` covers today
 * onward; days already passed in the current week and month count toward a
 * floor too, so this fetches them (start of this week or month, whichever is
 * earlier, up to today) and folds their free slots in as "kept". Idle when no
 * budgets are set.
 */
export function useBudgets(
  byDate: Map<string, Slot[]>,
  blocked: Set<string>,
  rank: Omit<RankOpts, 'count'>,
  nowMs: number,
  horizonEndMs: number,
  selectedMonth: Date,
): { views: BudgetView[]; past: Map<string, Slot[]> } {
  const [settings] = useSettings()
  const budgets = settings.budgets
  const today = new Date(nowMs)
  const startMs = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  const pastStartMs = Math.min(startOfWeek(today).getTime(), startOfMonth(today).getTime())
  const wantPast = budgets.length > 0 && pastStartMs < startMs

  // Same blocking calendars and rule overrides as the live stream; [] keeps it idle.
  const past = useEvents(pastStartMs, startMs, wantPast ? undefined : [])
  const pastEvents = useMemo(
    () => (past.events ? applyRuleOverrides(past.events, settings.metricRules) : null),
    [past.events, settings.metricRules],
  )
  const { nonWorkBusy, workBusy } = useBusy(pastEvents, null, null)
  const pastByDate = useMemo(() => {
    if (!wantPast || !pastEvents) return new Map<string, Slot[]>()
    // Whole elapsed days: `now` at the range start so nothing is clipped as past.
    return freeSlotsByDate(nonWorkBusy, workBusy, settings.windows, new Date(pastStartMs), new Date(startMs - 1), {
      threshold: settings.freeThreshold,
      now: new Date(pastStartMs),
    })
  }, [wantPast, pastEvents, nonWorkBusy, workBusy, settings.windows, settings.freeThreshold, pastStartMs, startMs])

  const views = useMemo(() => {
    if (budgets.length === 0) return []
    const todayKey = format(today, 'yyyy-MM-dd')
    const all = new Map(pastByDate)
    for (const [d, s] of byDate) if (d >= todayKey) all.set(d, s)
    const ctx = { byDate: all, blocked, windows: settings.windows, rank, today, horizonEnd: new Date(horizonEndMs) }
    const out: BudgetView[] = []
    for (const budget of budgets) {
      // A budget on a deleted window would read as always short; Settings flags it instead.
      if (!isBudgetTargetValid(budget.window, settings.windows)) continue
      const statuses = evaluateBudget(budget, ctx, startOfMonth(selectedMonth), endOfMonth(selectedMonth))
      const status = headlineStatus(statuses, today)
      if (status) out.push({ budget, status })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [budgets, pastByDate, byDate, blocked, settings.windows, rank, nowMs, horizonEndMs, selectedMonth])
  // `past` also feeds what-if (B-22), so a simulated event sees the same kept days.
  return { views, past: pastByDate }
}
