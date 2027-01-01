import { addMonths, format } from 'date-fns'
import { useRef, useState } from 'react'
import {
  ignoredInRuns,
  sortRuns,
  tripKey,
  TRIP_SORT_LABEL,
  TRIP_SORTS,
  type BlockReason,
  type NearMiss,
  type TripRun,
  type TripSort,
} from '../lib/trips'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card } from '@/components/ui/card'
import { ArrowDown, CalendarX2, ChevronDown, ChevronRight, Clock } from 'lucide-react'
import type { CarryLoss, TripBalance } from '../lib/leaveBalance'
import { settingsHash } from '../lib/hashRoute'
import { GOOD_TEXT } from './tones'

interface Props {
  runs: TripRun[]
  /** With no runs: the longest shorter runs and what ended them (B-29). */
  misses?: NearMiss[]
  /**
   * Repeating all-day events skipped, by date (B-37). The "Ignore…" link
   * names and counts only those inside the listed cards' runs (B-67).
   */
  skipped?: Map<string, string[]>
  /** Leave balance per trip (by `tripKey`) when a balance is entered (B-42). */
  balances?: Map<string, TripBalance>
  /** Trip length searched for. */
  days: number
  /** Days in the search range (B-131); fewer than `days` gets its own message. */
  rangeDays?: number
  /**
   * Last day of known schedule (yyyy-MM-dd: latest event on the Horizon
   * calendars). Cards whose window ends after it get a note (B-52).
   */
  knownUntil?: string
  bothOfUs: boolean
  lenient: boolean
  /** Holiday context for a date ("day before Labor Day"), if any. */
  holidayNote?: (date: string) => string | undefined
  /** Show this run on the calendar. */
  onPick: (run: TripRun) => void
  /** Unused since B-130: the Travel Planner card holds the close button. */
  onClear?: () => void
  /** Card order (B-92); Least PTO when omitted. */
  sort?: TripSort
  /** yyyy-MM-dd the Best order counts waiting from. */
  today?: string
  /** Pick a card order; the control shows only when given. */
  onSort?: (s: TripSort) => void
  /**
   * The When window, inclusive yyyy-MM-dd (B-141): trips group into a row per
   * month it touches. Omitted = one flat list.
   */
  range?: [string, string]
  /** A month row was opened (yyyy-MM-dd, its first day): turn the calendar there. */
  onMonth?: (monthStart: string) => void
}

/** Top picks above the month rows (B-141). */
const TOP_PICKS = 3

/**
 * Every trip option in card order: the picked order (B-92; Least PTO when none
 * is given), with trips that would leave the balance short after all others
 * (B-42). B-141: no cut — the list groups them by month, and the calendar's
 * window blocks and hover stats (B-45/B-46) shade every option.
 */
export function listedRuns(
  runs: TripRun[],
  balances?: Map<string, TripBalance>,
  sort: TripSort = 'leastPto',
  today: string = format(new Date(), 'yyyy-MM-dd'),
): TripRun[] {
  const isShort = (r: TripRun) => (balances?.get(tripKey(r))?.shortBy ?? 0) > 0
  const sorted = sortRuns(runs, sort, today)
  return balances ? sorted.sort((a, b) => Number(isShort(a)) - Number(isShort(b))) : sorted
}

/** A month the When window touches, and its trips (B-141). */
export interface MonthGroup {
  /** yyyy-MM */
  month: string
  /** Trips starting this month, in card order; the first is the month's best. */
  runs: TripRun[]
}

/**
 * B-141: how the list shows `ordered` (card order) for a window [from, to]
 * (yyyy-MM-dd). A trip belongs to the month it starts in. `flat` when the
 * window sits inside one month or there are 3 trips or fewer; top picks (the
 * best 3, each from a different month) only when it touches more than 3 months.
 */
export function groupTrips(
  ordered: TripRun[],
  from: string,
  to: string,
): { flat: true } | { flat: false; picks: TripRun[]; months: MonthGroup[] } {
  const months: MonthGroup[] = []
  for (let m = from.slice(0, 7); m <= to.slice(0, 7); m = format(addMonths(day(m + '-01'), 1), 'yyyy-MM')) {
    months.push({ month: m, runs: [] })
  }
  if (months.length <= 1 || ordered.length <= TOP_PICKS) return { flat: true }
  const byMonth = new Map(months.map((g) => [g.month, g]))
  for (const r of ordered) byMonth.get(r.best.start.slice(0, 7))?.runs.push(r)
  const picks: TripRun[] = []
  if (months.length > TOP_PICKS) {
    const used = new Set<string>()
    for (const r of ordered) {
      const m = r.best.start.slice(0, 7)
      if (used.has(m)) continue
      used.add(m)
      picks.push(r)
      if (picks.length === TOP_PICKS) break
    }
  }
  return { flat: false, picks, months }
}

/** B-92: the Best / Least PTO / Soonest switch above the cards. */
function SortControl({ sort, onSort }: { sort: TripSort; onSort: (s: TripSort) => void }) {
  return (
    <Select value={sort} onValueChange={(v) => onSort(v as TripSort)}>
      <SelectTrigger
        size="sm"
        aria-label="Sort trips"
        data-value={sort}
        title={SORT_TITLE[sort]}
        // B-130: a quiet dropdown, text only until hovered.
        className="h-7 gap-1 border-transparent bg-transparent px-1.5 text-xs text-muted-foreground shadow-none hover:text-foreground dark:bg-transparent"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {TRIP_SORTS.map((s) => (
          <SelectItem key={s} value={s} data-value={s} title={SORT_TITLE[s]}>
            {TRIP_SORT_LABEL[s]} first
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
const SORT_TITLE: Record<TripSort, string> = {
  best: 'Weighs PTO against waiting: one PTO day counts the same as a month further away',
  leastPto: 'Fewest PTO days first',
  soonest: 'Earliest trips first',
}
/**
 * B-43: a short link to Settings → Metrics, where keyword rules decide which
 * all-day events block, instead of a sentence telling the user what to pick.
 * B-67: it says how many events it means, e.g. "Ignore… (2)".
 */
function IgnoreLink({ ignored }: { ignored: string[] }) {
  return (
    <a
      href={settingsHash('metrics')}
      title={`Repeating, so not blocking: ${ignored.join(', ')}. Choose which all-day events block in Settings → Metrics.`}
      className="text-xs text-muted-foreground underline decoration-dotted underline-offset-2 hover:text-foreground"
    >
      Ignore… ({ignored.length})
    </a>
  )
}
const day = (d: string) => new Date(d + 'T12:00:00')
const fmt = (d: string) => format(day(d), 'EEE, MMM d')
const short = (d: string) => format(day(d), 'MMM d')

/** Event titles named per blocked day before "+N more" (B-38). */
const MAX_GROUPS = 3

/**
 * `Sat Jan 9: "Family visit" (all-day)` or
 * `Sat Jan 9: "Work shift" 9:00–12:00 and 14:00–17:00; busy 18:00–19:00`.
 * In "Both of us" each event names its owner (B-75):
 * `Sat Jan 9: You: "Work shift" 9:00–12:00; Robin: "Conference" all day`.
 */
export function reasonText(r: BlockReason): string {
  const when = format(day(r.date), 'EEE MMM d')
  const who = (owner?: string) => (owner ? `${owner}: ` : '')
  if (r.kind === 'allDay') {
    const titles = r.events.length ? r.events.map((e) => `${who(e.owner)}"${e.title}"`).join(', ') : 'an all-day event'
    return `${when}: ${titles} (all-day)`
  }
  const parts = r.groups.slice(0, MAX_GROUPS).map((g) => {
    const spans = g.allDay
      ? 'all day'
      : g.spans.map((s) => `${format(s.start, 'H:mm')}–${format(s.end, 'H:mm')}`).join(' and ')
    return `${who(g.owner)}${g.title ? `"${g.title}"` : 'busy'} ${spans}`
  })
  const more = r.groups.length - MAX_GROUPS
  return `${when}: ${parts.join('; ')}${more > 0 ? ` +${more} more` : ''}`
}

/** 8.5, 5, -1.25: up to two decimals, no trailing zeros. */
const daysNum = (n: number) => String(Math.round(n * 100) / 100)

const dayWord = (n: number) => (n === 1 ? 'day' : 'days')
/** −3, +0.5: signed, with a real minus sign. */
const signed = (n: number) => (n < 0 ? `−${daysNum(-n)}` : `+${daysNum(n)}`)
/** 68 h, −1.5 h: a balance in hours (B-49). */
const hrs = (n: number) => `${daysNum(n)} h`

/**
 * B-44: the card's cost and balance change in one RPG-style stat block:
 * `▼ 3 PTO` (B-91) over `68 h → 44 h`, "No PTO" and a balance that holds in green (B-87), "Short by 12 h" in rose.
 * The balance is in hours (B-49); the trip's cost stays in leave days.
 * With no balance entered it shows the cost only.
 */
function StatBlock({ leaveDays, bal, onHover }: { leaveDays: number; bal?: TripBalance; onHover?: (on: boolean) => void }) {
  const dropped = bal && bal.after < bal.before
  return (
    <span
      data-stat
      onMouseEnter={onHover && (() => onHover(true))}
      onMouseLeave={onHover && (() => onHover(false))}
      className="flex shrink-0 flex-col items-end text-xs leading-tight tabular-nums"
    >
      {/* B-91: reads "▼ 2 PTO"; a screen reader still hears "2 days of PTO". */}
      <PtoText leaveDays={leaveDays} />
      {bal && (
        <span className="text-muted-foreground">
          <span className="sr-only">Balance </span>
          {hrs(bal.before)} →{' '}
          <span
            className={
              bal.after < 0
                ? 'font-medium text-rose-600 dark:text-rose-400'
                : dropped
                  ? 'font-medium text-amber-700 dark:text-amber-300'
                  : `font-medium ${GOOD_TEXT}`
            }
          >
            {hrs(bal.after)}
          </span>
        </span>
      )}
      {bal && bal.shortBy > 0 && (
        <span className="font-medium text-rose-600 dark:text-rose-400">Short by {hrs(bal.shortBy)}</span>
      )}
    </span>
  )
}

/** B-70: why carry-over hours went, e.g. "at New Year (carry-over limit 40 h)". */
function lossWhy(l: CarryLoss): string {
  if (l.kind === 'expiry') return `when carry-over expired ${short(l.date)}`
  return `at New Year${l.limit != null ? ` (carry-over limit ${hrs(l.limit)})` : ''}`
}
/** "−8 h lost at New Year (carry-over limit 40 h)" (B-70). */
export function lossText(l: CarryLoss): string {
  return `−${hrs(l.hours)} lost ${lossWhy(l)}`
}
/** Math line label for hours lost during the trip: "Lost at New Year (carry-over limit 40 h)". */
function lossLabel(l: CarryLoss): string {
  return `Lost ${lossWhy(l)}`
}

/**
 * B-44: the math behind a card's stat block, one line each: balance before the
 * trip (accrual and planned time off up to then), the trip's cost, what else
 * moves it during the trip (accrual, forfeited carry-over, planned time off),
 * the balance after, and the lowest later balance if planned leave takes it lower.
 */
export function mathLines(leaveDays: number, bal: TripBalance): [string, string][] {
  const lines: [string, string][] = [['Before the trip', daysNum(bal.before)]]
  // B-70: hours lost before the trip are already in "Before"; a note, no number to add.
  for (const l of bal.losses ?? []) if (!l.during) lines.push([`Includes ${lossText(l)}`, ''])
  const planned = leaveDays - bal.cost
  // B-49: the trip line shows the day → hour conversion, e.g. "3 days × 8 h".
  const conv = `${daysNum(bal.cost)} ${dayWord(bal.cost)} × ${daysNum(bal.hoursPerDay)} h`
  const tripLabel = planned > 0 ? `Trip, ${conv} (${daysNum(planned)} already planned as PTO)` : `Trip, ${conv}`
  lines.push([tripLabel, signed(-bal.costHours)])
  if (bal.accrued > 0) lines.push(['Accrued during the trip', signed(bal.accrued)])
  const during = (bal.losses ?? []).filter((l) => l.during)
  for (const l of during) lines.push([lossLabel(l), signed(-l.hours)])
  const unnamed = Math.round((bal.forfeited - during.reduce((n, l) => n + l.hours, 0)) * 100) / 100
  if (unnamed > 0) lines.push(['Carry-over forfeited', signed(-unnamed)])
  // Whatever the cost, accrual and forfeits don't explain: planned leave inside
  // the trip, else a neutral line (e.g. home-day cap shifts) so the sum still adds up.
  const rest = Math.round((bal.after - bal.before + bal.costHours - bal.accrued + bal.forfeited) * 100) / 100
  if (rest < 0 && bal.plannedOff > 0) lines.push(['Planned PTO during the trip', signed(rest)])
  else if (rest !== 0) lines.push(['Other changes', signed(rest)])
  lines.push(['After', daysNum(bal.after)])
  if (bal.lowest < bal.after) lines.push(['Lowest later (planned PTO)', daysNum(bal.lowest)])
  return lines
}

function MathPopover({ id, lines }: { id: string; lines: [string, string][] }) {
  return (
    <div
      id={id}
      role="tooltip"
      className="pointer-events-none absolute right-0 top-full z-20 mt-1 w-72 rounded-md border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md"
    >
      {lines.map(([label, value], i) => (
        <div
          key={i}
          className={`flex justify-between gap-3 tabular-nums ${
            label === 'After'
              ? 'mt-0.5 border-t border-border pt-0.5 font-medium text-foreground'
              : value === ''
                ? 'pl-2 text-[11px] text-muted-foreground'
                : 'text-muted-foreground'
          }`}
        >
          <span>{label}</span>
          <span>{value}</span>
        </div>
      ))}
      <p className="mt-0.5 text-[10px] text-muted-foreground">In hours</p>
    </div>
  )
}

/**
 * B-46: a window's card stats for the calendar hover, mirroring its card:
 * dates, the longer clear run and holiday note if any, and the B-44 stat block.
 */
export function WindowStats({ run, days, bal, note }: { run: TripRun; days: number; bal?: TripBalance; note?: string }) {
  return (
    <div data-window-stats className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="font-semibold">
          {fmt(run.best.start)} – {fmt(run.best.end)}
        </p>
        {run.length > days && (
          <p className="mt-0.5 text-muted-foreground">
            Clear {short(run.start)} – {short(run.end)} ({run.length} days)
          </p>
        )}
        {note && <p className="mt-0.5 text-muted-foreground">{note}</p>}
        {bal?.losses?.map((l) => (
          <p key={l.date + l.kind} data-carry-loss className="mt-0.5 text-amber-700 dark:text-amber-300">
            {lossText(l)}
          </p>
        ))}
      </div>
      <StatBlock leaveDays={run.best.leaveDays} bal={bal} />
    </div>
  )
}

/**
 * Left-rail results for the Getaway query (B-17 / Plan 8): one card per trip
 * option, in the picked order (B-92: Best, Least PTO or Soonest). B-141: over
 * several months, top picks and then a row per month that opens to its trips
 * (see groupTrips); picking a card jumps the calendar there.
 */
export default function TripResults({ runs, misses = [], skipped, balances, days, rangeDays, knownUntil, bothOfUs, lenient, holidayNote, onPick, sort ='leastPto', today, onSort, range, onMonth }: Props) {
  const ordered = listedRuns(runs, balances, sort, today)
  const groups = range ? groupTrips(ordered, range[0], range[1]) : ({ flat: true } as const)
  /** The open month row (yyyy-MM), B-141: one at a time, opened by a click only. */
  const [openMonth, setOpenMonth] = useState<string | null>(null)
  const openRuns = groups.flat
    ? ordered
    : [...(groups.months.find((g) => g.month === openMonth)?.runs ?? [])].sort((a, b) => a.best.start.localeCompare(b.best.start))
  const shown = groups.flat ? ordered : [...groups.picks, ...openRuns]
  // B-67: name and count only repeats inside trips on screen.
  const ignored = skipped ? ignoredInRuns(shown, skipped) : []
  /** Trip (by tripKey) whose stat-block math is showing (B-44). */
  const [math, setMath] = useState<string | null>(null)
  /** B-65: a pointer press is about to focus a card, so that focus is not keyboard focus. */
  const pointerFocus = useRef(false)
  /** One trip card; `scope` keeps keys apart when a trip is both a pick and in its month. */
  const card = (run: TripRun, scope: string) => {
    const key = tripKey(run)
    const note = holidayNote?.(run.best.start) ?? holidayNote?.(run.best.end)
    const bal = balances?.get(key)
    const mathId = `trip-math-${scope}-${key}`
    const mathKey = `${scope}/${key}`
    const showMath = bal && math === mathKey
    const past = !!knownUntil && run.best.end > knownUntil
    const hover = (on: boolean) => setMath(on ? mathKey : (m) => (m === mathKey ? null : m))
    return (
      <li key={key} data-trip={key}>
        <Card className="relative gap-0 p-0 transition hover:border-ring focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
          <button
            type="button"
            onPointerDown={() => (pointerFocus.current = true)}
            onClick={() => {
              pointerFocus.current = false
              // B-84: a card focused by Tab already shows its math; a click on
              // it closes that, so it can't stay open over the next card.
              hover(false)
              onPick(run)
            }}
            onFocus={() => {
              // B-65: only keyboard focus opens the math (like :focus-visible);
              // focus from a click doesn't, so it can't stay open over the next card.
              if (!pointerFocus.current) hover(true)
              pointerFocus.current = false
            }}
            onBlur={() => hover(false)}
            aria-describedby={showMath ? mathId : undefined}
            className="flex w-full items-start justify-between gap-2 rounded-xl px-3 py-2 text-left outline-none"
          >
            <span className="min-w-0">
              <span className="block text-sm font-medium text-card-foreground">
                {fmt(run.best.start)} – {fmt(run.best.end)}
              </span>
              {(run.length > days || note) && (
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {run.length > days && `Clear ${short(run.start)} – ${short(run.end)} (${run.length} days)`}
                  {run.length > days && note && ' · '}
                  {note}
                </span>
              )}
              {past && (
                <span
                  className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"
                  title={`Your Horizon calendars have nothing after ${short(knownUntil!)}, so days past it look clear but may not be.`}
                >
                  <Clock aria-hidden data-icon="past-known" className="size-3 shrink-0" />
                  Past your known schedule
                </span>
              )}
            </span>
            <StatBlock leaveDays={run.best.leaveDays} bal={bal} onHover={hover} />
          </button>
          {showMath && <MathPopover id={mathId} lines={mathLines(run.best.leaveDays, bal)} />}
        </Card>
      </li>
    )
  }
  return (
    <div className="space-y-3">
      {/* B-130: the heading and ✕ live on the Travel Planner card above; here the
          count on the left and the sort on the right. */}
      {ordered.length > 0 && (
        <div className="flex min-h-7 items-center justify-between gap-2 px-1">
          <p className="text-sm font-medium text-foreground" aria-live="polite">
            {runs.length} {runs.length === 1 ? 'trip' : 'trips'}
            <span className="sr-only">{bothOfUs ? ' together' : ''} of {days} days</span>
          </p>
          {onSort && runs.length > 1 && <SortControl sort={sort} onSort={onSort} />}
        </div>
      )}
      {ordered.length === 0 ? (
        <div className="space-y-2">
          <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <CalendarX2 aria-hidden data-icon="no-trips" className="mt-0.5 size-4 shrink-0" />
            {rangeDays !== undefined && rangeDays < days ? (
              // B-131: the When range itself can't hold the trip.
              <span data-range-short="">
                Those dates are {rangeDays} {rangeDays === 1 ? 'day' : 'days'}, shorter than the trip.
              </span>
            ) : (
              <span>
                No {days} clear days in a row in that time.
                {!lenient && ' Try ignoring short events, or a shorter trip.'}
              </span>
            )}
          </p>
          {misses.length > 0 && !(rangeDays !== undefined && rangeDays < days) && <NearMisses misses={misses} />}
        </div>
      ) : (
        groups.flat ? (
          <ul className="space-y-2" aria-label="Trip options">
            {ordered.map((run) => card(run, 'list'))}
          </ul>
        ) : (
          <>
            {groups.picks.length > 0 && (
              <section aria-label="Top picks" className="space-y-2">
                <h3 className={SECTION_HEADING}>Top picks</h3>
                <ul className="space-y-2" aria-label="Trip options">
                  {groups.picks.map((run) => card(run, 'pick'))}
                </ul>
              </section>
            )}
            <section aria-label="By month" className="space-y-1">
              <h3 className={SECTION_HEADING}>By month</h3>
              <ul className="space-y-1">
                {groups.months.map((g) => {
                  const open = openMonth === g.month
                  return (
                    <li key={g.month} data-month={g.month}>
                      <MonthRow
                        group={g}
                        open={open}
                        onToggle={() => {
                          setOpenMonth(open ? null : g.month)
                          if (!open) onMonth?.(g.month + '-01')
                        }}
                      />
                      {open && (
                        <ul className="mt-1 mb-2 space-y-2 pl-2" aria-label={`Trips in ${monthName(g.month)}`}>
                          {openRuns.map((run) => card(run, 'month'))}
                        </ul>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          </>
        )
      )}
      {shown.length > 0 && ignored.length > 0 && (
        <IgnoreLink ignored={ignored} />
      )}
    </div>
  )
}

const SECTION_HEADING = 'px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground'
/** "July", or "July 2028" outside the current year. */
const monthName = (m: string) => format(day(m + '-01'), m.slice(0, 4) === format(new Date(), 'yyyy') ? 'MMMM' : 'MMMM yyyy')

/**
 * B-141: one month of the When window — its name, its best trip's PTO and how
 * many trips start in it. A month without trips stays, faded, and doesn't open.
 */
function MonthRow({ group, open, onToggle }: { group: MonthGroup; open: boolean; onToggle: () => void }) {
  const best = group.runs[0]
  const n = group.runs.length
  const Icon = open ? ChevronDown : ChevronRight
  return (
    <button
      type="button"
      disabled={!best}
      aria-expanded={best ? open : undefined}
      onClick={onToggle}
      className={`flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
        best ? 'hover:bg-accent' : 'cursor-default text-muted-foreground'
      } ${open ? 'bg-accent' : ''}`}
    >
      <span className={`min-w-0 flex-1 ${best ? 'font-medium text-foreground' : ''}`}>{monthName(group.month)}</span>
      {best ? (
        <>
          <span className="text-xs tabular-nums">
            <PtoText leaveDays={best.best.leaveDays} />
          </span>
          <span className="w-12 text-right text-xs tabular-nums text-muted-foreground">
            {n} {n === 1 ? 'trip' : 'trips'}
          </span>
          <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </>
      ) : (
        <span className="pr-6 text-xs">No trips</span>
      )}
    </button>
  )
}

/** "No PTO" in green, or "▼ 2 PTO" in amber (the card's cost line, B-87/B-91). */
function PtoText({ leaveDays }: { leaveDays: number }) {
  return leaveDays === 0 ? (
    <span className={`font-medium ${GOOD_TEXT}`}>No PTO</span>
  ) : (
    <span className="font-medium text-amber-700 dark:text-amber-300">
      <ArrowDown aria-hidden data-icon="pto-down" className="inline size-3 align-[-1px] text-rose-600 dark:text-rose-400" /> {leaveDays}
      {' '}<span className="sr-only">{dayWord(leaveDays)} of</span>{' '}PTO
    </span>
  )
}

/** What got in the way: the longest shorter runs and the days that ended them. */
function NearMisses({ misses }: { misses: NearMiss[] }) {
  const skipped = new Map<string, string[]>()
  for (const m of misses) for (const s of m.skipped) skipped.set(s.date, s.titles)
  const skippedList = [...skipped].sort(([a], [b]) => a.localeCompare(b))
  return (
    <div className="space-y-2 text-xs text-muted-foreground">
      <p className="font-medium text-foreground">What got in the way</p>
      <ul className="space-y-1.5" aria-label="Near misses">
        {misses.map((m) => (
          <li key={m.start} className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-card-foreground">
            <p className="font-medium">
              {m.length === 1 ? `Only ${short(m.start)}` : `${short(m.start)} – ${short(m.end)}`} clear ({m.length}{' '}
              {m.length === 1 ? 'day' : 'days'})
            </p>
            {m.blockers.map((r) => (
              <p key={r.date}>{reasonText(r)}</p>
            ))}
          </li>
        ))}
      </ul>
      {skippedList.length > 0 && (
        <div aria-label="Repeating events not counted">
          <ul>
            {skippedList.map(([date, titles]) => (
              <li key={date}>
                {format(day(date), 'EEE MMM d')}: {titles.map((t) => `"${t}"`).join(', ')}
              </li>
            ))}
          </ul>
          <p className="mt-0.5">
            Not counted as blockers because they repeat.{' '}
            <IgnoreLink ignored={[...new Set(skippedList.flatMap(([, t]) => t))]} />
          </p>
        </div>
      )}
    </div>
  )
}
