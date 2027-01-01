import { addDays, differenceInCalendarDays, format, isWeekend, startOfDay } from 'date-fns'
import type { GEvent } from '../api/calendar'
import { atTime, mergeIntervals, type BusyInterval } from './availability'
import { applyRuleOverrides, matchRule, type BusyOpts } from './metrics'
import type { MetricRule } from '../store/settings'
import { leaveBreakdown, type LeaveBreakdown, type LeaveSettings } from './leave'

/**
 * Trip finder (B-17 / Plan 8): runs of consecutive days that are clear enough
 * to go away. Pure, like availability.ts — callers hand in merged busy
 * intervals (for "Both of us", the merge of both people's busy plus joint).
 */

export interface TripOpts {
  /** Trip length in days (the window each run is scored on). */
  days: number
  /** Waking hours ("HH:mm") — busy time outside them doesn't block a day. */
  waking?: { start: string; end: string }
  /**
   * Lenient mode: busy blocks shorter than this (within waking hours) don't
   * block a day — a dentist visit isn't a trip blocker. 0 = strict (default).
   */
  ignoreUnderMs?: number
  /**
   * Dates blocked outright regardless of timed busy. Trip search treats
   * one-off all-day events as blocking (see allDayDates), independent of the
   * slot-level `blockAllDayEvents` setting.
   */
  blocked?: Set<string>
  /** Public holidays (yyyy-MM-dd) — weekdays that don't cost a leave day. */
  holidays?: Set<string>
  /** Hybrid home days, which cost no leave (B-41). Omitted = every workday is leave. */
  leave?: Partial<LeaveSettings>
}

export interface TripRun {
  /** Maximal clear run, inclusive yyyy-MM-dd. */
  start: string
  end: string
  length: number
  /**
   * This option's `days`-long window inside the run. Since B-141 a run gives
   * several options, each its own TripRun sharing start/end/length.
   */
  best: { start: string; end: string; leaveDays: number; days: LeaveBreakdown['days'] }
  /**
   * Clear days on the tighter side of the best window, within the run —
   * breathing room before leaving / after getting back.
   */
  slack: number
}

export const LENIENT_MS = 60 * 60 * 1000
const DEFAULT_WAKING = { start: '08:00', end: '22:00' }

const ymd = (day: Date) => format(day, 'yyyy-MM-dd')
const parse = (date: string) => new Date(date + 'T12:00:00')

/** Each yyyy-MM-dd an all-day event covers (Google's end.date is exclusive). */
function coveredDates(ev: GEvent, out: Set<string>) {
  if (!ev.start?.date || !ev.end?.date) return
  const end = parse(ev.end.date)
  for (let day = parse(ev.start.date); day < end; day = addDays(day, 1)) out.add(ymd(day))
}

const eventKey = (ev: GEvent): string => ev.iCalUID ?? `${ev.calendarId}/${ev.id}`

/**
 * An event named in a blocker, with whose it is in "Both of us" (B-75):
 * "You", the partner's name, or "Both" for joint. No owner outside "Both of us".
 */
export interface NamedEvent {
  title: string
  owner?: string
}

/** A raw event tagged with its owner by tripAllDayEvents (B-75). */
export type OwnedEvent = GEvent & { owner?: string }

/** Which all-day events block trip search, by date (see allDayDates). */
export interface AllDayBlockers {
  /** yyyy-MM-dd → the all-day events blocking it, one per owner + title. */
  blocking: Map<string, NamedEvent[]>
  /** yyyy-MM-dd → titles of recurring all-day events skipped there (B-29). */
  skipped: Map<string, string[]>
}

const eventTitle = (ev: GEvent) => ev.summary?.trim() || '(untitled)'

const coveredBy = (ev: GEvent) => {
  const dates = new Set<string>()
  coveredDates(ev, dates)
  return dates
}

const pushBlocking = (m: Map<string, NamedEvent[]>, ev: OwnedEvent) => {
  const title = eventTitle(ev)
  for (const date of coveredBy(ev)) {
    const list = m.get(date) ?? []
    if (!list.some((n) => n.title === title && n.owner === ev.owner)) {
      list.push(ev.owner ? { title, owner: ev.owner } : { title })
    }
    m.set(date, list)
  }
}

const pushSkipped = (m: Map<string, string[]>, ev: GEvent) => {
  const title = eventTitle(ev)
  for (const date of coveredBy(ev)) {
    const list = m.get(date) ?? []
    if (!list.includes(title)) list.push(title)
    m.set(date, list)
  }
}

/**
 * allDayDates with reasons: the blocking events per date, plus the recurring
 * instances that were skipped (so the empty state can name both).
 */
export function allDayBlockers(events: OwnedEvent[], rules: MetricRule[] = []): AllDayBlockers {
  const freed = new Set<string>()
  const forced = new Set<string>()
  for (const rule of rules) {
    if (!rule.allDay) continue
    for (const ev of matchRule(events, rule)) (rule.allDay === 'free' ? freed : forced).add(eventKey(ev))
  }
  const blocking = new Map<string, NamedEvent[]>()
  const skipped = new Map<string, string[]>()
  for (const ev of events) {
    if (ev.status === 'cancelled') continue
    const k = eventKey(ev)
    if (forced.has(k)) { pushBlocking(blocking, ev); continue }
    if (freed.has(k)) continue
    // Recurring all-day instances are reminders ("Trash day"), not trips.
    if (ev.recurringEventId) { pushSkipped(skipped, ev); continue }
    pushBlocking(blocking, ev)
  }
  return { blocking, skipped }
}

/**
 * Dates covered by non-cancelled, one-off all-day events. A booked trip or
 * "out of office" is usually all-day, so these block trip search.
 * Transparency is deliberately ignored: Google marks new all-day events "Free"
 * by default, so a real "Trip to Tokyo" is usually transparent. Recurring
 * instances (`recurringEventId`) are skipped: a weekly "Trash day" is a
 * reminder, not a trip (B-29). Keyword rules win both ways: `allDay: 'block'`
 * makes any matched event block (recurring too), `allDay: 'free'` frees a
 * one-off ('block' wins if both match). Rules match the raw events — pass them
 * *before* applyRuleOverrides.
 */
export function allDayDates(events: GEvent[], rules: MetricRule[] = []): Set<string> {
  return new Set(allDayBlockers(events, rules).blocking.keys())
}

/** Event streams feeding Getaway's all-day blockers (see tripAllDayEvents). */
export interface TripAllDayStreams {
  own: GEvent[]
  joint: GEvent[]
  /** Partner's blocking calendars (used only when `mutual`). */
  partner: GEvent[]
  /** Partner's work calendars (used only when `mutual`). */
  partnerWork: GEvent[]
  mutual: boolean
  holidayCalendarIds: string[]
  /**
   * In "Both of us", whose each stream is (B-75): `you` for own, `partner` for
   * the partner's two streams, `joint` for joint. Omitted = untagged.
   */
  owners?: { you: string; partner: string; joint: string }
}

/**
 * The raw events whose all-day entries can block a trip: mine, joint, and in
 * "Both of us" the partner's blocking *and* work calendars — a conference on
 * their work calendar blocks a mutual trip even though their timed work
 * doesn't (B-30). Holiday calendars are left out (their dates are days off).
 * Deduped by calendar + id, since one calendar can sit in several roles. In
 * "Both of us" with `owners`, each event is tagged with whose it is (B-75);
 * joint goes first there, so a joint calendar that is also yours or the
 * partner's (joint implies partner-blocking) is labelled joint.
 */
export function tripAllDayEvents(s: TripAllDayStreams): OwnedEvent[] {
  const holidayIds = new Set(s.holidayCalendarIds)
  const seen = new Set<string>()
  const out: OwnedEvent[] = []
  const o = s.mutual ? s.owners : undefined
  const streams: [GEvent[], string | undefined][] = s.mutual
    ? [[s.joint, o?.joint], [s.own, o?.you], [s.partner, o?.partner], [s.partnerWork, o?.partner]]
    : [[s.own, undefined], [s.joint, undefined]]
  for (const [stream, owner] of streams) {
    for (const ev of stream) {
      if (ev.calendarId && holidayIds.has(ev.calendarId)) continue
      const k = `${ev.calendarId}/${ev.id}`
      if (seen.has(k)) continue
      seen.add(k)
      out.push(owner ? { ...ev, owner } : ev)
    }
  }
  return out
}

/**
 * Days off from public-holiday calendars. Ignores transparency (Google's
 * holiday calendars return every event as Free) but skips observances
 * (Valentine's Day, Halloween), which Google tags "Observance" in the
 * description — they aren't days off.
 */
export function holidayDates(events: GEvent[]): Set<string> {
  const out = new Set<string>()
  for (const ev of events) {
    if (ev.status === 'cancelled') continue
    if (/^\s*observance\b/i.test(ev.description ?? '')) continue
    coveredDates(ev, out)
  }
  return out
}

/**
 * Timed work that blocks a trip: the parts of shifts that fall on a weekend or
 * a holiday (B-31). Trip search otherwise ignores timed work, because taking
 * leave clears it — but those days cost no leave, so a Saturday shift really
 * is in the way. `workEvents` are raw events from work calendars (mine or the
 * partner's); keyword rules apply as usual. All-day work events are left to
 * allDayDates. `holidays` should be holidayDates() — only configured holiday
 * calendars count, so a shift on an unconfigured holiday is a normal workday.
 * Intervals are clipped to those days, so a Friday night shift that runs past
 * midnight only blocks the Saturday part.
 */
export function workOnDaysOff(workEvents: GEvent[], rules: MetricRule[], holidays: Set<string> = new Set()): BusyInterval[] {
  return mergeIntervals(workOnDaysOffTitled(workEvents, rules, holidays))
}

/**
 * workOnDaysOff before merging: one clipped piece per shift per day off, each
 * keeping its event title, so a near miss can say "Work shift 9:00–12:00"
 * (B-38). Feed these to nearMisses as `labels`.
 */
export function workOnDaysOffTitled(workEvents: GEvent[], rules: MetricRule[], holidays: Set<string> = new Set()): TitledInterval[] {
  const timed = workEvents.filter((ev) => ev.start?.dateTime && ev.end?.dateTime)
  const out: TitledInterval[] = []
  for (const b of titledBusy(timed, { rules, allDay: false })) {
    for (let day = startOfDay(b.start); day < b.end; day = addDays(day, 1)) {
      if (!isWeekend(day) && !holidays.has(ymd(day))) continue
      const next = addDays(day, 1)
      const start = b.start > day ? b.start : day
      const end = b.end < next ? b.end : next
      if (start < end) out.push({ start, end, title: b.title })
    }
  }
  return out
}

/** A busy interval that remembers which event it came from ('' = untitled). */
export interface TitledInterval extends BusyInterval {
  title: string
  /** Whose event, in "Both of us" (B-75); see NamedEvent. */
  owner?: string
}

/** Tag labels with whose they are, for "Both of us" blockers (B-75). */
export function ownedBy(labels: TitledInterval[], owner: string | undefined): TitledInterval[] {
  return owner ? labels.map((l) => ({ ...l, owner })) : labels
}

/**
 * The intervals buildBusy/eventsToBusy produce, but one per event and
 * unmerged, each with its title — the labels nearMisses uses to name what
 * blocked a day (B-38). Pass `rules: []` for events that already carry rule
 * overrides.
 */
export function titledBusy(events: GEvent[], opts: Partial<BusyOpts> = {}): TitledInterval[] {
  const out: TitledInterval[] = []
  const allDayBlocks = (ev: GEvent) =>
    opts.allDay || (ev.calendarId != null && (opts.allDayCalendarIds?.has(ev.calendarId) ?? false))
  for (const ev of applyRuleOverrides(events, opts.rules ?? [])) {
    if (ev.status === 'cancelled') continue
    const title = ev.summary?.trim() ?? ''
    let start: Date
    let end: Date
    if (ev.start?.dateTime && ev.end?.dateTime) {
      if (ev.transparency === 'transparent') continue
      start = new Date(ev.start.dateTime)
      end = new Date(ev.end.dateTime)
    } else if (!ev.ruleFreed && allDayBlocks(ev) && ev.start?.date && ev.end?.date) {
      start = new Date(ev.start.date + 'T00:00:00')
      end = new Date(ev.end.date + 'T00:00:00')
    } else continue
    if (end > start) out.push({ start, end, title })
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime())
}

/** Whether `day`'s waking hours are clear enough for a trip. `busy` must be merged. */
export function isTripDay(busy: BusyInterval[], day: Date, opts: Omit<TripOpts, 'days'> = {}): boolean {
  if (opts.blocked?.has(ymd(day))) return false
  const waking = opts.waking ?? DEFAULT_WAKING
  const from = atTime(day, waking.start).getTime()
  const to = atTime(day, waking.end).getTime()
  const ignore = opts.ignoreUnderMs ?? 0
  for (const b of busy) {
    if (b.end.getTime() <= from) continue
    if (b.start.getTime() >= to) break
    // A block that spills past waking hours (an overnight flight) counts at
    // full length, so lenient mode only forgives genuinely short events.
    if (b.end.getTime() - b.start.getTime() >= ignore) return false
  }
  return true
}

/**
 * Leave days [start, end] (inclusive) costs: weekdays that aren't holidays,
 * minus the best pattern of home days `leave` allows (see leaveBreakdown).
 */
export function leaveDaysNeeded(start: string, end: string, holidays?: Set<string>, leave?: Partial<LeaveSettings>): number {
  return leaveBreakdown(start, end, holidays, leave).leave
}

/** Why a day isn't a trip day. */
export type BlockReason =
  | { date: string; kind: 'allDay'; events: NamedEvent[] }
  /** Timed busy, grouped by owner + event title in time order, each span kept separate (B-38). */
  | { date: string; kind: 'busy'; groups: BusyGroup[] }

/** One event title and its separate spans on a blocked day ('' = untitled). */
export interface BusyGroup {
  title: string
  /** Whose event, in "Both of us" (B-75). */
  owner?: string
  spans: BusyInterval[]
  /** The spans cover the day's whole counted (waking) window (B-75). */
  allDay?: boolean
}

/** A clear run shorter than asked, with the blocked days that end it. */
export interface NearMiss {
  start: string
  end: string
  length: number
  blockers: BlockReason[]
  /** Recurring all-day events skipped inside the run (not counted as blockers). */
  skipped: { date: string; titles: string[] }[]
}

/**
 * Why `day` fails isTripDay, or null when it's a trip day. `busy` must be
 * sorted+merged. `labels` (titledBusy / workOnDaysOffTitled) name the timed
 * events behind the blocking spans, clipped to them; a blocking span no label
 * overlaps is reported untitled. Labels with different owners stay separate
 * groups even with the same title, and a group covering the whole waking
 * window is flagged `allDay` (B-75).
 */
export function blockReason(
  busy: BusyInterval[],
  day: Date,
  opts: Omit<TripOpts, 'days'>,
  allDay?: Map<string, NamedEvent[]>,
  labels: TitledInterval[] = [],
): BlockReason | null {
  const date = ymd(day)
  if (opts.blocked?.has(date)) return { date, kind: 'allDay', events: allDay?.get(date) ?? [] }
  const waking = opts.waking ?? DEFAULT_WAKING
  const from = atTime(day, waking.start).getTime()
  const to = atTime(day, waking.end).getTime()
  const ignore = opts.ignoreUnderMs ?? 0
  // The merged blocks that actually block the day, clipped to waking hours.
  const blocking: { start: number; end: number }[] = []
  for (const b of busy) {
    if (b.end.getTime() <= from) continue
    if (b.start.getTime() >= to) break
    if (b.end.getTime() - b.start.getTime() < ignore) continue
    blocking.push({ start: Math.max(b.start.getTime(), from), end: Math.min(b.end.getTime(), to) })
  }
  if (!blocking.length) return null
  const byKey = new Map<string, { title: string; owner?: string; spans: BusyInterval[] }>()
  const add = (title: string, owner: string | undefined, start: number, end: number) => {
    const key = `${owner ?? ''}\u0000${title}`
    const g = byKey.get(key) ?? (owner ? { title, owner, spans: [] } : { title, spans: [] })
    g.spans.push({ start: new Date(start), end: new Date(end) })
    byKey.set(key, g)
  }
  for (const blk of blocking) {
    let named = false
    for (const l of labels) {
      const start = Math.max(l.start.getTime(), blk.start)
      const end = Math.min(l.end.getTime(), blk.end)
      if (start < end) { add(l.title, l.owner, start, end); named = true }
    }
    if (!named) add('', undefined, blk.start, blk.end)
  }
  const groups: BusyGroup[] = [...byKey.values()].map((g) => {
    const spans = mergeIntervals(g.spans)
    const whole = spans.length === 1 && spans[0].start.getTime() <= from && spans[0].end.getTime() >= to
    return whole ? { ...g, spans, allDay: true } : { ...g, spans }
  })
  groups.sort((a, b) => a.spans[0].start.getTime() - b.spans[0].start.getTime())
  return { date, kind: 'busy', groups }
}

/**
 * The longest clear runs in [from, to] (any length), for when findFreeRuns
 * finds none: up to `limit`, longest first then earliest, each with the
 * blocked day before and after it and the skipped recurring events inside it.
 * `labels` name the timed events behind busy blockers (see blockReason).
 */
export function nearMisses(
  busy: BusyInterval[],
  from: Date,
  to: Date,
  opts: Omit<TripOpts, 'days'>,
  allDay?: AllDayBlockers,
  limit = 3,
  labels: TitledInterval[] = [],
): NearMiss[] {
  const sorted = [...busy].sort((a, b) => a.start.getTime() - b.start.getTime())
  const first = startOfDay(from)
  const last = startOfDay(to)
  const days: Date[] = []
  for (let day = first; day <= last; day = addDays(day, 1)) days.push(day)
  const reasons = days.map((day) => blockReason(sorted, day, opts, allDay?.blocking, labels))
  const runs: { i: number; length: number }[] = []
  for (let i = 0; i < days.length; ) {
    if (reasons[i]) { i++; continue }
    let j = i
    while (j < days.length && !reasons[j]) j++
    runs.push({ i, length: j - i })
    i = j
  }
  runs.sort((a, b) => b.length - a.length || a.i - b.i)
  return runs.slice(0, limit).map(({ i, length }) => {
    const blockers = [reasons[i - 1], reasons[i + length]].filter((r): r is BlockReason => !!r)
    const skipped: NearMiss['skipped'] = []
    for (let k = i; k < i + length; k++) {
      const titles = allDay?.skipped.get(ymd(days[k]))
      if (titles) skipped.push({ date: ymd(days[k]), titles })
    }
    return { start: ymd(days[i]), end: ymd(days[i + length - 1]), length, blockers, skipped }
  })
}

/**
 * Titles of the recurring all-day events skipped inside any of `runs` (B-37):
 * deduplicated, in date order. These are what would have blocked the found
 * trips had they not repeated, so the results can say "Ignored: Trash day".
 */
export function ignoredInRuns(runs: { start: string; end: string }[], skipped: Map<string, string[]>): string[] {
  const dates = [...skipped.keys()]
    .filter((d) => runs.some((r) => r.start <= d && d <= r.end))
    .sort()
  return [...new Set(dates.flatMap((d) => skipped.get(d) ?? []))]
}

/**
 * Trip options in maximal runs of ≥ `opts.days` consecutive trip days in
 * [from, to] (whole days, inclusive): one TripRun per option, several per run
 * (B-141, see stretchOptions). Ranked: fewest leave days, then most slack, then earliest.
 */
export function findFreeRuns(busy: BusyInterval[], from: Date, to: Date, opts: TripOpts): TripRun[] {
  const n = Math.max(1, Math.floor(opts.days))
  const sorted = [...busy].sort((a, b) => a.start.getTime() - b.start.getTime())
  const raw: { start: Date; length: number }[] = []
  let runStart: Date | null = null
  let len = 0
  const last = startOfDay(to)
  for (let day = startOfDay(from); day <= last; day = addDays(day, 1)) {
    if (isTripDay(sorted, day, opts)) {
      if (!runStart) runStart = day
      len++
    } else {
      if (runStart && len >= n) raw.push({ start: runStart, length: len })
      runStart = null
      len = 0
    }
  }
  if (runStart && len >= n) raw.push({ start: runStart, length: len })

  // B-141: a clear stretch gives several options — see stretchOptions.
  const runs = raw.flatMap(({ start, length }): TripRun[] => {
    const cands: { offset: number; leaveDays: number }[] = []
    for (let offset = 0; offset + n <= length; offset++) {
      cands.push({ offset, leaveDays: leaveDaysNeeded(ymd(addDays(start, offset)), ymd(addDays(start, offset + n - 1)), opts.holidays, opts.leave) })
    }
    return stretchOptions(cands, n).map((offset): TripRun => {
      const bs = ymd(addDays(start, offset))
      const be = ymd(addDays(start, offset + n - 1))
      const { days, leave } = leaveBreakdown(bs, be, opts.holidays, opts.leave)
      return {
        start: ymd(start),
        end: ymd(addDays(start, length - 1)),
        length,
        best: { start: bs, end: be, leaveDays: leave, days },
        slack: Math.min(offset, length - n - offset),
      }
    })
  })

  return runs.sort(byLeastPto)
}

/** Fewest days apart two options in one clear stretch may start (B-141). */
export const OPTION_GAP_DAYS = 7

/**
 * B-141: the options inside one clear stretch, as offsets in date order. They
 * never overlap and start at least a week apart; the one with the fewest PTO
 * days is taken first, then the earliest, until nothing more fits.
 */
function stretchOptions(cands: { offset: number; leaveDays: number }[], n: number): number[] {
  const gap = Math.max(OPTION_GAP_DAYS, n)
  const picked: number[] = []
  const byCost = [...cands].sort((a, b) => a.leaveDays - b.leaveDays || a.offset - b.offset)
  for (const c of byCost) {
    if (picked.every((o) => Math.abs(o - c.offset) >= gap)) picked.push(c.offset)
  }
  return picked.sort((a, b) => a - b)
}

/** Identifies one trip option: its first day (options never share one, B-141). */
export const tripKey = (run: TripRun): string => run.best.start

/** Least PTO order: fewest PTO days, then most slack, then earliest. */
function byLeastPto(a: TripRun, b: TripRun): number {
  return a.best.leaveDays - b.best.leaveDays || b.slack - a.slack || a.best.start.localeCompare(b.best.start)
}

/** Getaway card orders (B-92). */
export type TripSort = 'best' | 'leastPto' | 'soonest'
export const TRIP_SORTS: readonly TripSort[] = ['best', 'leastPto', 'soonest']
export const TRIP_SORT_LABEL: Record<TripSort, string> = { best: 'Best', leastPto: 'Least PTO', soonest: 'Soonest' }

/** Days of waiting worth one PTO day in the Best order (B-92, issue #109). */
export const WAIT_DAYS_PER_PTO = 30

/**
 * B-92 Best score: PTO days + days from `today` to the window's first day ÷ 30,
 * lower is better. A no-PTO trip 21 days out scores 0.7.
 */
export function bestScore(run: TripRun, today: string): number {
  const wait = differenceInCalendarDays(new Date(run.best.start + 'T12:00:00'), new Date(today + 'T12:00:00'))
  return run.best.leaveDays + Math.max(0, wait) / WAIT_DAYS_PER_PTO
}

/**
 * Runs in the picked card order (B-92). Least PTO is findFreeRuns' own order;
 * Soonest goes by the window's first day; Best by `bestScore`, ties in Least
 * PTO order. Returns a new array.
 */
export function sortRuns(runs: TripRun[], sort: TripSort, today: string): TripRun[] {
  const out = [...runs]
  if (sort === 'soonest') return out.sort((a, b) => a.best.start.localeCompare(b.best.start) || byLeastPto(a, b))
  if (sort === 'best') {
    const score = new Map(out.map((r) => [r, bestScore(r, today)]))
    return out.sort((a, b) => score.get(a)! - score.get(b)! || byLeastPto(a, b))
  }
  return out.sort(byLeastPto)
}

