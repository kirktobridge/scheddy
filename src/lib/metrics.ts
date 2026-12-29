import { endOfMonth, isWeekend, startOfMonth } from 'date-fns'
import { eventDates } from './format'
import type { GEvent } from '../api/calendar'
import {
  eventsToBusy,
  findFreeSlots,
  type BusyInterval,
  type FindOpts,
  type Windows,
} from './availability'
import type { MetricRule } from '../store/settings'

/**
 * Events matching a keyword rule (case-insensitive substring on the title,
 * optionally also the description). The keyword field is comma-separated and
 * matches if the event contains ANY of the keywords. Cancelled events never
 * match. A rule's `calendarIds` scope (when non-empty) limits matching to those
 * calendars; empty/undefined means all calendars.
 */
export function matchRule(events: GEvent[], rule: MetricRule): GEvent[] {
  const kws = rule.keyword
    .split(',')
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean)
  if (!kws.length) return []
  const scope = rule.calendarIds
  const scoped = scope && scope.length ? new Set(scope) : null
  return events.filter((ev) => {
    if (ev.status === 'cancelled') return false
    if (scoped && !(ev.calendarId && scoped.has(ev.calendarId))) return false
    const hay = (
      (ev.summary ?? '') + (rule.matchDescription ? '\n' + (ev.description ?? '') : '')
    ).toLowerCase()
    return kws.some((kw) => hay.includes(kw))
  })
}

const eventKey = (ev: GEvent): string => ev.iCalUID ?? `${ev.calendarId}/${ev.id}`

const isAllDay = (ev: GEvent): boolean => !ev.start?.dateTime && !!ev.start?.date

/**
 * Applies the per-rule blocking overrides to events before they become busy
 * intervals:
 *  - a `blocking` rule clears the "transparent" (Free) flag on matched timed
 *    events so they count as busy;
 *  - a rule's `allDay` override flips matched all-day events on ('block', given
 *    concrete times) or off ('free', marked `ruleFreed` + transparent), overriding the global
 *    `blockAllDayEvents` setting. 'block' wins if both apply to one event.
 * Other events pass through untouched; returns the same array when nothing changes.
 */
export function applyRuleOverrides(events: GEvent[], rules: MetricRule[]): GEvent[] {
  const relevant = rules.filter((r) => r.blocking || r.allDay)
  if (!relevant.length) return events
  const blockTimed = new Set<string>()
  const allDayBlock = new Set<string>()
  const allDayFree = new Set<string>()
  for (const rule of relevant) {
    for (const ev of matchRule(events, rule)) {
      const k = eventKey(ev)
      if (rule.blocking) blockTimed.add(k)
      if (rule.allDay === 'block') allDayBlock.add(k)
      else if (rule.allDay === 'free') allDayFree.add(k)
    }
  }
  if (!blockTimed.size && !allDayBlock.size && !allDayFree.size) return events
  return events.map((ev) => {
    const k = eventKey(ev)
    if (isAllDay(ev)) {
      if (allDayBlock.has(k)) {
        return {
          ...ev,
          transparency: undefined,
          start: { dateTime: ev.start!.date + 'T00:00:00' },
          end: { dateTime: (ev.end?.date ?? ev.start!.date) + 'T00:00:00' },
        }
      }
      if (allDayFree.has(k)) return { ...ev, transparency: 'transparent', ruleFreed: true }
      return ev
    }
    if (ev.transparency === 'transparent' && blockTimed.has(k)) return { ...ev, transparency: undefined }
    return ev
  })
}

export interface BusyOpts {
  /** Keyword rules whose blocking / all-day overrides apply (see applyRuleOverrides). */
  rules: MetricRule[]
  /** Global default: do all-day events block time? */
  allDay?: boolean
  /** Calendars whose all-day events block even when the global default is off. */
  allDayCalendarIds?: Set<string>
}

/**
 * The single path from raw calendar events to merged busy intervals: apply the
 * per-rule overrides, then convert with the global + per-calendar all-day policy.
 * Every busy stream (personal, work, partner, joint) should go through this so
 * the "does it block?" decision can't drift between them.
 */
export function buildBusy(events: GEvent[], opts: BusyOpts): BusyInterval[] {
  return eventsToBusy(applyRuleOverrides(events, opts.rules), {
    allDay: opts.allDay,
    allDayCalendarIds: opts.allDayCalendarIds,
  })
}

/**
 * The same shared event can come back from several calendars; collapse
 * duplicates by iCalUID so metrics don't double-count.
 */
export function dedupeEvents(events: GEvent[]): GEvent[] {
  const seen = new Set<string>()
  return events.filter((ev) => {
    const key = ev.iCalUID ?? `${ev.calendarId}/${ev.id}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** Dates (yyyy-MM-dd) in range with a free evening slot. */
export function unbookedEveningDates(
  busy: BusyInterval[],
  windows: Windows,
  rangeStart: Date,
  rangeEnd: Date,
  opts: Omit<FindOpts, 'windowFilter'> = {},
): string[] {
  return findFreeSlots(busy, windows, rangeStart, rangeEnd, { ...opts, windowFilter: ['evening'] }).map((s) => s.date)
}

export function unbookedEvenings(
  busy: BusyInterval[],
  windows: Windows,
  rangeStart: Date,
  rangeEnd: Date,
  opts: Omit<FindOpts, 'windowFilter'> = {},
): number {
  return unbookedEveningDates(busy, windows, rangeStart, rangeEnd, opts).length
}

/** Weekend dates (yyyy-MM-dd) where every window (morning/afternoon/evening) is free. */
export function unbookedWeekendDayDates(
  busy: BusyInterval[],
  windows: Windows,
  rangeStart: Date,
  rangeEnd: Date,
  opts: Omit<FindOpts, 'windowFilter'> = {},
): string[] {
  const slots = findFreeSlots(busy, windows, rangeStart, rangeEnd, opts)
  const byDate = new Map<string, number>()
  for (const slot of slots) {
    byDate.set(slot.date, (byDate.get(slot.date) ?? 0) + 1)
  }
  const out: string[] = []
  for (const [date, n] of byDate) {
    if (n === Object.keys(windows).length && isWeekend(new Date(date + 'T12:00:00'))) out.push(date)
  }
  return out
}

/** Weekend days in range where every window (morning/afternoon/evening) is free. */
export function unbookedWeekendDays(
  busy: BusyInterval[],
  windows: Windows,
  rangeStart: Date,
  rangeEnd: Date,
  opts: Omit<FindOpts, 'windowFilter'> = {},
): number {
  return unbookedWeekendDayDates(busy, windows, rangeStart, rangeEnd, opts).length
}

export interface MonthSummaryOpts extends BusyOpts {
  windows: Windows
  /** Free-window threshold (settings.freeThreshold). */
  threshold?: number
}

export interface MonthSummary {
  /** Count per metric key ('evenings', 'weekend', 'rule:<id>'), as in MonthlyRecord.perMetric. */
  perMetric: Record<string, number>
  /** Display label per metric key. */
  labels: Record<string, string>
}

/**
 * Whole-month metric counts for each `yyyy-MM` key: the "compute month summary"
 * entry point behind history records (B-21). Matches the month view's numbers
 * for a past month: unbooked evenings and fully free weekend days over the whole
 * month, and rule matches among events that touch the month. `events` may span
 * several months (one historical fetch); they are deduped and busy is built once.
 */
export function summarizeMonths(events: GEvent[], months: string[], opts: MonthSummaryOpts): Map<string, MonthSummary> {
  const deduped = dedupeEvents(events)
  const busy = buildBusy(deduped, opts)
  const matched = opts.rules.map((rule) => ({ rule, dates: matchRule(deduped, rule).map(eventDates) }))
  const out = new Map<string, MonthSummary>()
  for (const key of months) {
    const start = startOfMonth(new Date(key + '-01T12:00:00'))
    const end = endOfMonth(start)
    const findOpts = { threshold: opts.threshold, now: start }
    const perMetric: Record<string, number> = {
      evenings: unbookedEvenings(busy, opts.windows, start, end, findOpts),
      weekend: unbookedWeekendDays(busy, opts.windows, start, end, findOpts),
    }
    const labels: Record<string, string> = { evenings: 'Unbooked evenings', weekend: 'Free weekend days' }
    for (const { rule, dates } of matched) {
      perMetric[`rule:${rule.id}`] = dates.filter((ds) => ds.some((d) => d.startsWith(key))).length
      // B-97: the plain name; the icon is drawn from the rule, not baked into text.
      labels[`rule:${rule.id}`] = rule.name.trim()
    }
    out.set(key, { perMetric, labels })
  }
  return out
}
