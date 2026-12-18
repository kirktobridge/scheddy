import { addDays, differenceInCalendarWeeks, endOfMonth, endOfWeek, format, getDay, startOfDay, startOfMonth, startOfWeek } from 'date-fns'
import { rankFreeDays, windowKeys, type RankOpts, type Slot, type WindowKey, type Windows } from './availability'
import { monthKey } from './snapshots'

/**
 * Time budgets (B-15): the user declares floors ("≥ 2 free evenings a week",
 * "one clear weekend a month") and the app checks each period against them
 * while there is still time to act. Pure and JSON-friendly (strings and
 * numbers out, no Dates or Sets), so what-if (B-22) can diff it later.
 *
 * Inputs are what the Free view already holds: the free-slot map (`byDate`,
 * threshold-met and work-adjusted), the blocked-date set and the shared
 * ranking options. Weeks start where the week picks start them
 * (date-fns `startOfWeek`, Sunday), so a budget week is a week-picks week.
 */

/** What a budget counts: days with a free `<window>`, fully free weekend days, or clear Sat+Sun weekends. */
export type BudgetTarget = WindowKey | 'weekend-day' | 'clear-weekend'
export type BudgetPer = 'week' | 'month'

export interface Budget {
  id: string
  name: string
  window: BudgetTarget
  /** The floor: at least this many units free per period. */
  min: number
  per: BudgetPer
}

export interface BudgetContext {
  /**
   * Free slots keyed by date (yyyy-MM-dd). Days before `today` may be included:
   * they count as already kept. Days from `today` on are the ones to defend.
   */
  byDate: Map<string, Slot[]>
  /** Dates with any blocking event, for the isolation factor of the ranking. */
  blocked: Set<string>
  windows: Windows
  /** The top-picks ranking options, minus `count`. */
  rank: Omit<RankOpts, 'count'>
  /** The first day that can still be defended (normally today). */
  today: Date
  /** The last day `byDate` covers; periods running past it are partial. */
  horizonEnd: Date
}

/** A protective hold as ISO timestamps, ready for createEvent. */
export interface BudgetHold {
  start: string
  end: string
}

/** One unit worth protecting: a day (window/weekend-day) or a weekend keyed by its Saturday. */
export interface BudgetCandidate {
  date: string
  holds: BudgetHold[]
}

/**
 * - met: already satisfied by days that have passed; nothing left to defend.
 * - ok: more free units than the floor needs.
 * - tight: exactly enough; any booking breaks the floor.
 * - short: below the floor (`deficit` units short).
 * - pending: the period runs past the horizon and doesn't reach the floor
 *   on known days yet; too early to judge.
 */
export type BudgetState = 'met' | 'ok' | 'tight' | 'short' | 'pending'

export interface BudgetStatus {
  budgetId: string
  name: string
  target: BudgetTarget
  per: BudgetPer
  /** Period key: the week's Sunday (yyyy-MM-dd) or the month (yyyy-MM). */
  period: string
  /** First and last day of the period (yyyy-MM-dd, inclusive). */
  start: string
  end: string
  need: number
  /** Free units on days already passed. */
  kept: number
  /** Free units still ahead, today included. */
  left: number
  /** kept + left. */
  have: number
  deficit: number
  state: BudgetState
  partial: boolean
  /** Best remaining units to protect to hold the floor, best first. */
  candidates: BudgetCandidate[]
}

const dayKey = (d: Date) => format(d, 'yyyy-MM-dd')
const noon = (k: string) => new Date(k + 'T12:00:00')
const isWeekendKey = (k: string) => {
  const dow = getDay(noon(k))
  return dow === 0 || dow === 6
}

interface Unit {
  date: string
  slots: Slot[]
  holds: BudgetHold[]
}

const span = (slots: Slot[]): BudgetHold => ({
  start: new Date(Math.min(...slots.map((s) => s.freeFrom.getTime()))).toISOString(),
  end: new Date(Math.max(...slots.map((s) => s.freeTo.getTime()))).toISOString(),
})

/** A weekend day whose every configured window is free. */
function fullDay(byDate: Map<string, Slot[]>, date: string, windowCount: number): Slot[] | null {
  const slots = byDate.get(date)
  if (!slots || windowCount === 0 || !isWeekendKey(date)) return null
  return new Set(slots.map((s) => s.window)).size >= windowCount ? slots : null
}

/** Every free unit a target counts, keyed by date, in date order. */
export function budgetUnits(target: BudgetTarget, byDate: Map<string, Slot[]>, windows: Windows): Unit[] {
  const dates = [...byDate.keys()].sort()
  const windowCount = windowKeys(windows).length
  const out: Unit[] = []
  if (target === 'weekend-day') {
    for (const date of dates) {
      const slots = fullDay(byDate, date, windowCount)
      if (slots) out.push({ date, slots, holds: [span(slots)] })
    }
  } else if (target === 'clear-weekend') {
    for (const date of dates) {
      if (getDay(noon(date)) !== 6) continue
      const sat = fullDay(byDate, date, windowCount)
      const sun = sat && fullDay(byDate, dayKey(addDays(noon(date), 1)), windowCount)
      if (sat && sun) out.push({ date, slots: [...sat, ...sun], holds: [span(sat), span(sun)] })
    }
  } else {
    for (const date of dates) {
      const slot = byDate.get(date)!.find((s) => s.window === target)
      if (slot) out.push({ date, slots: [slot], holds: [span([slot])] })
    }
  }
  return out
}

/** Units in rank order (best first), using the top-picks ranking. Its top-k is a prefix of its sort. */
function rankUnits(units: Unit[], blocked: Set<string>, rank: Omit<RankOpts, 'count'>): Unit[] {
  const byKey = new Map(units.map((u) => [u.date, u]))
  const entries: [string, Slot[]][] = units.map((u) => [u.date, u.slots])
  const out: Unit[] = []
  const seen = new Set<string>()
  for (let k = 1; k <= units.length; k++) {
    for (const [date] of rankFreeDays(entries, blocked, { ...rank, count: k })) {
      if (!seen.has(date)) {
        seen.add(date)
        out.push(byKey.get(date)!)
      }
    }
  }
  return out
}

/** The periods of `per` that overlap [from, to], as [start, end] day pairs. */
export function budgetPeriods(per: BudgetPer, from: Date, to: Date): { period: string; start: Date; end: Date }[] {
  const out: { period: string; start: Date; end: Date }[] = []
  let start = per === 'week' ? startOfWeek(from) : startOfMonth(from)
  while (start.getTime() <= to.getTime()) {
    const end = startOfDay(per === 'week' ? endOfWeek(start) : endOfMonth(start))
    out.push({ period: per === 'week' ? dayKey(start) : monthKey(start), start, end })
    start = addDays(end, 1)
  }
  return out
}

/** One budget's status in every period overlapping [from, to]. */
export function evaluateBudget(budget: Budget, ctx: BudgetContext, from: Date, to: Date): BudgetStatus[] {
  const units = budgetUnits(budget.window, ctx.byDate, ctx.windows)
  const today = dayKey(ctx.today)
  const horizon = dayKey(ctx.horizonEnd)
  const need = Math.max(0, Math.floor(budget.min))
  return budgetPeriods(budget.per, from, to).map(({ period, start, end }) => {
    const s = dayKey(start)
    const e = dayKey(end)
    const inPeriod = units.filter((u) => u.date >= s && u.date <= e)
    const kept = inPeriod.filter((u) => u.date < today).length
    const ahead = inPeriod.filter((u) => u.date >= today)
    const left = ahead.length
    const have = kept + left
    // A clear weekend keyed on the period's last Saturday also needs the Sunday after it.
    const lastDay = budget.window === 'clear-weekend' ? dayKey(addDays(end, 1)) : e
    const partial = lastDay > horizon
    const state: BudgetState =
      kept >= need ? 'met' : have > need ? 'ok' : partial ? 'pending' : have === need ? 'tight' : 'short'
    const want = Math.max(0, need - kept)
    const candidates = want === 0 ? [] : rankUnits(ahead, ctx.blocked, ctx.rank).slice(0, want)
    return {
      budgetId: budget.id,
      name: budget.name,
      target: budget.window,
      per: budget.per,
      period,
      start: s,
      end: e,
      need,
      kept,
      left,
      have,
      deficit: Math.max(0, need - have),
      state,
      partial,
      candidates: candidates.map((u) => ({ date: u.date, holds: u.holds })),
    }
  })
}

/** Every budget's status per period overlapping [from, to], budgets in input order. */
export function evaluateBudgets(budgets: Budget[], ctx: BudgetContext, from: Date, to: Date): BudgetStatus[] {
  return budgets.flatMap((b) => evaluateBudget(b, ctx, from, to))
}

const atRisk = (s: BudgetStatus) => s.state === 'short' || s.state === 'tight'

/**
 * The period a rail row should lead with, among those still running on `today`:
 * the soonest at-risk (short or tight) period that still has a day to protect,
 * since that is where acting helps; else the soonest short one (a lost cause,
 * but still the news); else the first. Null when nothing is left.
 */
export function headlineStatus(statuses: BudgetStatus[], today: Date): BudgetStatus | null {
  const t = dayKey(today)
  const live = statuses.filter((s) => s.end >= t)
  if (live.length === 0) return null
  return (
    live.find((s) => atRisk(s) && s.candidates.length > 0) ??
    live.find((s) => s.state === 'short') ??
    live.find(atRisk) ??
    live[0]
  )
}

/** A window target must still exist in the user's windows; the weekend targets always do. */
export function isBudgetTargetValid(target: BudgetTarget, windows: Windows): boolean {
  return target === 'weekend-day' || target === 'clear-weekend' || target in windows
}

/** "free evenings", "free weekend days", "clear weekends" — the unit a target counts. */
export function budgetNoun(target: BudgetTarget, n: number): string {
  if (target === 'weekend-day') return n === 1 ? 'free weekend day' : 'free weekend days'
  if (target === 'clear-weekend') return n === 1 ? 'clear weekend' : 'clear weekends'
  return `free ${target}${n === 1 ? '' : 's'}`
}

/** "this week", "next week", "week of Jan 4", "December". */
export function periodLabel(s: BudgetStatus, today: Date): string {
  if (s.per === 'month') return format(noon(s.start), 'MMMM')
  const weeks = differenceInCalendarWeeks(noon(s.start), today)
  if (weeks === 0) return 'this week'
  if (weeks === 1) return 'next week'
  return `week of ${format(noon(s.start), 'MMM d')}`
}

/**
 * A rail row's words: hero = free units still in hand (kept + left), label =
 * the floor, detail = the period plus what to do ("this week · 1 short").
 */
export function budgetPhrase(s: BudgetStatus, today: Date): { hero: string; label: string; detail: string } {
  const when = periodLabel(s, today)
  const tail: Record<BudgetState, string> = {
    met: 'floor met',
    ok: `${s.have - s.need} to spare`,
    tight: 'no slack',
    short: `${s.deficit} short`,
    pending: 'not fully on the calendar yet',
  }
  return {
    hero: String(s.have),
    label: `of ${s.need} ${budgetNoun(s.target, s.need)}`,
    detail: `${when} · ${tail[s.state]}`,
  }
}
