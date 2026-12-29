import { addDays, endOfDay, endOfMonth, format, isSameMonth, startOfDay, startOfMonth } from 'date-fns'
import {
  blockedDates,
  mergeIntervals,
  rankFreeDays,
  type BusyInterval,
  type RankOpts,
  type Slot,
  type WindowKey,
  type Windows,
} from './availability'
import { freeSlotsByDate } from './annotate'
import { unbookedEveningDates, unbookedWeekendDayDates } from './metrics'
import { datesInRange } from './relationship'
import { budgetNoun, evaluateBudget, isBudgetTargetValid, periodLabel, type Budget, type BudgetPer, type BudgetState, type BudgetTarget } from './budgets'

/**
 * What-if (B-22): preview the cost of one tentative event before saying yes.
 * The pipeline is pure functions over busy intervals, so the simulation is
 * "recompute with the extra interval and diff". Nothing is ever written.
 */

/** One tentative event. Always the user's own time (non-work). */
export interface Hypothetical {
  title?: string
  start: Date
  end: Date
}

/** The engines' inputs as the Free view already holds them. */
export interface WhatIfContext {
  nonWorkBusy: BusyInterval[]
  workBusy: BusyInterval[]
  /** Work included; drives the month metrics. */
  combinedBusy: BusyInterval[]
  windows: Windows
  threshold: number
  now: Date
  /** The top-picks horizon: [horizonStart, horizonEnd]. */
  horizonStart: Date
  horizonEnd: Date
  /** End of the fetched data; month counts past it are partial. */
  dataEnd: Date
  /** The same ranking options (count included) the top picks use. */
  rank: RankOpts
  /**
   * Relationship mode only: rerun the overlays for `month` with my combined busy
   * swapped for `combinedBusy`. Omit in solo mode.
   */
  together?: (combinedBusy: BusyInterval[], month: Date) => { overlapSet: Set<string>; dateSet: Set<string> }
  /**
   * Time budgets (B-15) to check in the periods the hypothetical touches, with
   * the free slots of days already passed in the current week/month (counted
   * as kept, as on the rail). Omit when there are none.
   */
  budgets?: { list: Budget[]; past: Map<string, Slot[]> }
}

/** One budget period the hypothetical changes (B-15). */
export interface BudgetChange {
  budgetId: string
  name: string
  target: BudgetTarget
  per: BudgetPer
  period: string
  /** "this week", "next week", "week of Jan 4", "December". */
  periodLabel: string
  need: number
  before: { have: number; state: BudgetState }
  after: { have: number; state: BudgetState }
}

export interface WindowChange {
  date: string
  window: WindowKey
  beforeHours: number
  /** 0 when the window stops counting as free. */
  afterHours: number
}

export interface CountChange {
  before: number
  after: number
}

/** Structured, JSON-friendly diff (plain strings and numbers, no Dates/Sets). */
export interface WhatIfDiff {
  title: string | null
  /** ISO timestamps of the hypothetical. */
  start: string
  end: string
  /** Every day (yyyy-MM-dd) the hypothetical touches. */
  dates: string[]
  /** Free windows that stop counting as free. */
  windowsLost: WindowChange[]
  /** Free windows that stay free but shrink. */
  windowsTrimmed: WindowChange[]
  /**
   * Top picks on the event's own days that drop out, and days promoted into
   * the picks. A pick on another day that drops only because it has less room
   * around it (a knock-on loss) is left out, and so are promotions when no
   * pick on the event's own days drops (B-88).
   */
  picksLost: string[]
  picksGained: string[]
  /** The hypothetical's month: remaining unbooked evenings / free weekend days. */
  month: {
    key: string
    label: string
    /** Counting from today (the current month) rather than the whole month. */
    current: boolean
    /** False when the month runs past the fetched data, so counts are partial. */
    complete: boolean
    evenings: CountChange
    weekendDays: CountChange
  }
  /** Relationship mode only. */
  together: { overlapLost: string[]; datesLost: string[]; datesGained: string[] } | null
  /** Budget periods the event pushes toward or below their floor, in budget order. Empty without budgets. */
  budgets: BudgetChange[]
  /** True when nothing above changes. */
  noImpact: boolean
}

const HOUR = 3_600_000
const hours = (s: Slot) => Math.round(((s.freeTo.getTime() - s.freeFrom.getTime()) / HOUR) * 10) / 10
const minus = <T,>(a: Iterable<T>, b: Set<T>) => [...a].filter((x) => !b.has(x)).sort()

/** Is the hypothetical well-formed (positive length)? */
export function isValidHypothetical(h: Hypothetical): boolean {
  return Number.isFinite(h.start.getTime()) && Number.isFinite(h.end.getTime()) && h.end.getTime() > h.start.getTime()
}

/** Runs the engines with and without the hypothetical and returns what it costs. */
export function simulateWhatIf(ctx: WhatIfContext, h: Hypothetical): WhatIfDiff {
  const extra: BusyInterval = { start: h.start, end: h.end }
  const nonWorkAfter = mergeIntervals([...ctx.nonWorkBusy, extra])
  const combinedAfter = mergeIntervals([...ctx.combinedBusy, extra])
  const dates = datesInRange(h.start, new Date(h.end.getTime() - 1))
  const slotOpts = { threshold: ctx.threshold, now: ctx.now }

  // Free windows on the touched days. Other days' slots can't change, so the
  // horizon pool below only needs these days swapped.
  const dayFrom = startOfDay(h.start)
  const dayTo = endOfDay(new Date(h.end.getTime() - 1))
  const dayBefore = freeSlotsByDate(ctx.nonWorkBusy, ctx.workBusy, ctx.windows, dayFrom, dayTo, slotOpts)
  const dayAfter = freeSlotsByDate(nonWorkAfter, ctx.workBusy, ctx.windows, dayFrom, dayTo, slotOpts)
  const windowsLost: WindowChange[] = []
  const windowsTrimmed: WindowChange[] = []
  for (const date of dates) {
    const after = new Map((dayAfter.get(date) ?? []).map((s) => [s.window, s]))
    for (const s of dayBefore.get(date) ?? []) {
      const a = after.get(s.window)
      if (!a) windowsLost.push({ date, window: s.window, beforeHours: hours(s), afterHours: 0 })
      else if (hours(a) < hours(s)) windowsTrimmed.push({ date, window: s.window, beforeHours: hours(s), afterHours: hours(a) })
    }
  }

  // Top picks: the same ranking over the horizon pool, before vs after.
  const poolBefore = freeSlotsByDate(ctx.nonWorkBusy, ctx.workBusy, ctx.windows, ctx.horizonStart, ctx.horizonEnd, slotOpts)
  const poolAfter = new Map(poolBefore)
  for (const date of dates) {
    if (!poolBefore.has(date)) continue
    const slots = dayAfter.get(date)
    if (slots) poolAfter.set(date, slots)
    else poolAfter.delete(date)
  }
  const picks = (pool: Map<string, Slot[]>, busy: BusyInterval[]) =>
    new Set(rankFreeDays([...pool.entries()], blockedDates(busy), ctx.rank).map(([d]) => d))
  const picksBefore = picks(poolBefore, ctx.nonWorkBusy)
  const picksAfter = picks(poolAfter, nonWorkAfter)

  // The month's remaining evenings / free weekend days (the defense rail counts).
  const monthDate = startOfMonth(h.start)
  const current = isSameMonth(monthDate, ctx.now)
  const mFrom = current ? ctx.now : monthDate
  const mTo = new Date(Math.min(endOfMonth(monthDate).getTime(), ctx.dataEnd.getTime()))
  const count = (busy: BusyInterval[]) => {
    if (mTo < mFrom) return { evenings: 0, weekendDays: 0 }
    const opts = { threshold: ctx.threshold, now: mFrom }
    return {
      evenings: unbookedEveningDates(busy, ctx.windows, mFrom, mTo, opts).length,
      weekendDays: unbookedWeekendDayDates(busy, ctx.windows, mFrom, mTo, opts).length,
    }
  }
  const mBefore = count(ctx.combinedBusy)
  const mAfter = count(combinedAfter)

  let together: WhatIfDiff['together'] = null
  if (ctx.together) {
    const before = ctx.together(ctx.combinedBusy, monthDate)
    const after = ctx.together(combinedAfter, monthDate)
    together = {
      overlapLost: minus(before.overlapSet, after.overlapSet),
      datesLost: minus(before.dateSet, after.dateSet),
      datesGained: minus(after.dateSet, before.dateSet),
    }
  }

  // Budgets: each period the hypothetical touches, before vs after, over the
  // same horizon pool plus the elapsed days the rail counts as kept.
  const budgets: BudgetChange[] = []
  if (ctx.budgets?.list.length) {
    const withPast = (pool: Map<string, Slot[]>) => new Map([...ctx.budgets!.past, ...pool])
    const base = { windows: ctx.windows, rank: ctx.rank, today: ctx.now, horizonEnd: ctx.horizonEnd }
    const ctxBefore = { ...base, byDate: withPast(poolBefore), blocked: blockedDates(ctx.nonWorkBusy) }
    const ctxAfter = { ...base, byDate: withPast(poolAfter), blocked: blockedDates(nonWorkAfter) }
    for (const b of ctx.budgets.list) {
      if (!isBudgetTargetValid(b.window, ctx.windows)) continue
      // A clear weekend is filed under its Saturday, so a Sunday event can touch the previous week.
      const from = b.window === 'clear-weekend' ? addDays(dayFrom, -1) : dayFrom
      const before = evaluateBudget(b, ctxBefore, from, dayTo)
      const after = evaluateBudget(b, ctxAfter, from, dayTo)
      before.forEach((s, i) => {
        const a = after[i]
        // Report floors, not every unit: only a period the event leaves tight or
        // short, and only if it changed. Met (kept by past days), ok and pending stay quiet.
        if ((a.state !== 'tight' && a.state !== 'short') || (a.state === s.state && a.have === s.have)) return
        budgets.push({
          budgetId: b.id,
          name: b.name,
          target: b.window,
          per: b.per,
          period: s.period,
          periodLabel: periodLabel(s, ctx.now),
          need: s.need,
          before: { have: s.have, state: s.state },
          after: { have: a.have, state: a.state },
        })
      })
    }
  }

  // Only picks on the event's own days: a knock-on loss elsewhere isn't a cost worth showing (B-88).
  const picksLost = minus(picksBefore, picksAfter).filter((d) => dates.includes(d))
  // A day only moves up to replace a pick that dropped. If none dropped on the
  // event's own days, the promotion is knock-on too, so it's left out as well.
  const picksGained = picksLost.length ? minus(picksAfter, picksBefore) : []
  const noImpact =
    windowsLost.length === 0 &&
    windowsTrimmed.length === 0 &&
    picksLost.length === 0 &&
    picksGained.length === 0 &&
    mBefore.evenings === mAfter.evenings &&
    mBefore.weekendDays === mAfter.weekendDays &&
    budgets.length === 0 &&
    (!together || (together.overlapLost.length === 0 && together.datesLost.length === 0 && together.datesGained.length === 0))

  return {
    title: h.title?.trim() || null,
    start: h.start.toISOString(),
    end: h.end.toISOString(),
    dates,
    windowsLost,
    windowsTrimmed,
    picksLost,
    picksGained,
    month: {
      key: format(monthDate, 'yyyy-MM'),
      label: format(monthDate, 'MMMM'),
      current,
      complete: endOfMonth(monthDate).getTime() <= ctx.dataEnd.getTime(),
      evenings: { before: mBefore.evenings, after: mAfter.evenings },
      weekendDays: { before: mBefore.weekendDays, after: mAfter.weekendDays },
    },
    together,
    budgets,
    noImpact,
  }
}

export interface WhatIfLine {
  key: string
  icon: string
  text: string
  /** loss = costs something; gain = a knock-on promotion; ok = the all-clear. */
  tone: 'loss' | 'gain' | 'ok'
}

const day = (d: string) => format(new Date(d + 'T12:00:00'), 'EEE M/d')
const list = (ds: string[]) => {
  const xs = ds.map(day)
  return xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`
}
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

/** The diff in words, most direct cost first. */
export function describeWhatIf(diff: WhatIfDiff): WhatIfLine[] {
  if (diff.noImpact) {
    return [{ key: 'ok', icon: '✓', text: 'Fits without costing a free window, a top pick, a month count or a budget.', tone: 'ok' }]
  }
  const lines: WhatIfLine[] = []
  const byDate = new Map<string, WindowKey[]>()
  for (const w of diff.windowsLost) byDate.set(w.date, [...(byDate.get(w.date) ?? []), w.window])
  for (const [date, wins] of byDate) {
    lines.push({ key: `lost-${date}`, icon: '✕', text: `Takes your free ${wins.join(' + ')} on ${day(date)}`, tone: 'loss' })
  }
  for (const w of diff.windowsTrimmed) {
    lines.push({
      key: `trim-${w.date}-${w.window}`,
      icon: '◐',
      text: `Trims your ${w.window} on ${day(w.date)} from ${w.beforeHours}h to ${w.afterHours}h free`,
      tone: 'loss',
    })
  }
  if (diff.picksLost.length) {
    lines.push({ key: 'pick-own', icon: '★', text: `Knocks ${list(diff.picksLost)} off your top picks`, tone: 'loss' })
  }
  if (diff.picksGained.length) {
    lines.push({
      key: 'pick-gain',
      icon: '☆',
      text: `${list(diff.picksGained)} ${plural(diff.picksGained.length, 'moves', 'move')} up into your top picks`,
      tone: 'gain',
    })
  }
  const m = diff.month
  const scope = m.current ? `left in ${m.label}` : `in ${m.label}`
  const countLine = (key: string, c: CountChange, one: string, many: string) => {
    if (c.after >= c.before) return
    lines.push({
      key,
      icon: '▾',
      text:
        c.after === 0 && m.complete
          ? `Takes your last ${one} ${scope}`
          : `${many[0].toUpperCase()}${many.slice(1)} ${scope}: ${c.before} → ${c.after}`,
      tone: 'loss',
    })
  }
  countLine('weekend', m.weekendDays, 'free weekend day', 'free weekend days')
  countLine('evenings', m.evenings, 'unbooked evening', 'unbooked evenings')
  for (const b of diff.budgets) {
    const noun = budgetNoun(b.target, b.need)
    const who = b.name ? `${b.name} (${b.need} ${noun})` : `Your ${b.need} ${noun} budget`
    const tally = `${b.before.have} → ${b.after.have} of ${b.need}`
    const fell = b.after.state === 'short' && b.before.state !== 'short'
    const tight = b.after.state === 'tight' && b.before.state !== 'tight' && b.before.state !== 'short'
    lines.push({
      key: `budget-${b.budgetId}-${b.period}`,
      icon: '🛡',
      text: fell
        ? `${who} falls short ${b.periodLabel}: ${tally}`
        : tight
          ? `${who} loses its slack ${b.periodLabel}: ${tally}`
          : `${who} ${b.periodLabel}: ${tally}`,
      tone: b.after.have < b.before.have ? 'loss' : 'gain',
    })
  }
  if (diff.together) {
    const t = diff.together
    if (t.overlapLost.length)
      lines.push({ key: 'overlap', icon: '⇄', text: `Costs your free time together on ${list(t.overlapLost)}`, tone: 'loss' })
    if (t.datesLost.length)
      lines.push({
        key: 'dates-lost',
        icon: '❤',
        text: `Removes ${list(t.datesLost)} as ${plural(t.datesLost.length, 'a date option', 'date options')}`,
        tone: 'loss',
      })
    if (t.datesGained.length)
      lines.push({
        key: 'dates-gained',
        icon: '❤',
        text: `${list(t.datesGained)} ${plural(t.datesGained.length, 'becomes a date option', 'become date options')} instead`,
        tone: 'gain',
      })
  }
  return lines
}
