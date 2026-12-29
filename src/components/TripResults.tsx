import { format } from 'date-fns'
import { useRef, useState } from 'react'
import type { DayKind } from '../lib/leave'
import { ignoredInRuns, type BlockReason, type NearMiss, type TripRun } from '../lib/trips'
import type { CarryLoss, TripBalance } from '../lib/leaveBalance'
import { settingsHash } from '../lib/hashRoute'

import { KIND_CHIP as KIND_CLASS, KIND_LABEL } from './dayKinds'

/** Each day of a trip window with what it costs (B-41). */
function DayBreakdown({ days }: { days: { date: string; kind: DayKind }[] }) {
  return (
    <ul aria-label="Trip days" className="mt-1 space-y-0.5 px-1 text-xs">
      {days.map((d) => (
        <li key={d.date} className="flex items-center justify-between gap-2">
          <span className="text-slate-600 dark:text-slate-300">{format(new Date(d.date + 'T12:00:00'), 'EEE, MMM d')}</span>
          <span className={`rounded px-1.5 py-0.5 ${KIND_CLASS[d.kind]}`}>{KIND_LABEL[d.kind]}</span>
        </li>
      ))}
    </ul>
  )
}

interface Props {
  runs: TripRun[]
  /** With no runs: the longest shorter runs and what ended them (B-29). */
  misses?: NearMiss[]
  /**
   * Repeating all-day events skipped, by date (B-37). The "Ignore…" link
   * names and counts only those inside the listed cards' runs (B-67).
   */
  skipped?: Map<string, string[]>
  /** Leave balance per run (by start) when a balance is entered (B-42). */
  balances?: Map<string, TripBalance>
  /** Trip length searched for. */
  days: number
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
  onClear: () => void
  /**
   * Run (by start) whose day list is open, when the parent tracks it (B-51:
   * the calendar focuses that window). Omit to keep it local.
   */
  openDays?: string | null
  onOpenDays?: (run: TripRun | null) => void
}

const MAX_CARDS = 8

/**
 * The runs that get a card, in card order: trips that would leave the balance
 * short sort after all others (B-42), then the top 8. The calendar's window
 * blocks and hover stats (B-45/B-46) use the same list.
 */
export function listedRuns(runs: TripRun[], balances?: Map<string, TripBalance>): TripRun[] {
  const isShort = (r: TripRun) => (balances?.get(r.start)?.shortBy ?? 0) > 0
  const ordered = balances ? [...runs].sort((a, b) => Number(isShort(a)) - Number(isShort(b))) : runs
  return ordered.slice(0, MAX_CARDS)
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
      className="text-xs text-slate-500 underline decoration-dotted underline-offset-2 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400"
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
 * `▼ 3 days` over `68 h → 44 h`, "No leave" in green, "Short by 12 h" in rose.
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
      {leaveDays === 0 ? (
        <span className="font-medium text-emerald-600 dark:text-emerald-400">No PTO</span>
      ) : (
        <span className="font-medium text-amber-700 dark:text-amber-300">
          <span aria-hidden className="text-rose-500 dark:text-rose-400">▼</span> {leaveDays} {dayWord(leaveDays)}
          <span className="sr-only"> of PTO</span>
        </span>
      )}
      {bal && (
        <span className="text-slate-500 dark:text-slate-400">
          <span className="sr-only">Balance </span>
          {hrs(bal.before)} →{' '}
          <span
            className={
              bal.after < 0
                ? 'font-medium text-rose-600 dark:text-rose-400'
                : dropped
                  ? 'font-medium text-amber-700 dark:text-amber-300'
                  : 'font-medium text-emerald-600 dark:text-emerald-400'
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
      className="pointer-events-none absolute right-0 top-full z-20 mt-1 w-72 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900"
    >
      {lines.map(([label, value], i) => (
        <div
          key={i}
          className={`flex justify-between gap-3 tabular-nums ${
            label === 'After'
              ? 'mt-0.5 border-t border-slate-200 pt-0.5 font-medium text-slate-800 dark:border-slate-700 dark:text-slate-100'
              : value === ''
                ? 'pl-2 text-[11px] text-slate-500 dark:text-slate-400'
                : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <span>{label}</span>
          <span>{value}</span>
        </div>
      ))}
      <p className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">In hours</p>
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
          <p className="mt-0.5 text-slate-500 dark:text-slate-400">
            Clear {short(run.start)} – {short(run.end)} ({run.length} days)
          </p>
        )}
        {note && <p className="mt-0.5 text-slate-500 dark:text-slate-400">{note}</p>}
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
 * Left-rail results for the Getaway query (B-17 / Plan 8): one card per clear
 * run, best first (fewest leave days, then most breathing room, then soonest).
 * Each card shows the best `days`-long window in the run; picking it jumps the
 * calendar there.
 */
export default function TripResults({ runs, misses = [], skipped, balances, days, knownUntil, bothOfUs, lenient, holidayNote, onPick, onClear, openDays, onOpenDays }: Props) {
  const shown = listedRuns(runs, balances)
  // B-67: name and count only repeats inside trips that get a card.
  const ignored = skipped ? ignoredInRuns(shown, skipped) : []
  /** Run (by start) whose per-day leave breakdown is open (B-41). */
  const [localOpen, setLocalOpen] = useState<string | null>(null)
  const open = openDays !== undefined ? openDays : localOpen
  const toggleDays = (run: TripRun) => {
    const next = open === run.start ? null : run
    setLocalOpen(next?.start ?? null)
    onOpenDays?.(next)
  }
  /** Run (by start) whose stat-block math is showing (B-44). */
  const [math, setMath] = useState<string | null>(null)
  /** B-65: a pointer press is about to focus a card, so that focus is not keyboard focus. */
  const pointerFocus = useRef(false)
  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
            {bothOfUs ? `When can we both get away for ${days} days?` : `When can I get away for ${days} days?`}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            One-off all-day events count as busy; repeating ones don’t
            {lenient ? '; nor do events under an hour.' : '.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          title="Clear query (Esc)"
          aria-label="Clear query"
          className="shrink-0 rounded-lg px-2 py-1 text-sm text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
        >
          ✕
        </button>
      </div>
      {shown.length === 0 ? (
        <div className="space-y-2">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No {days} clear days in a row in that time.
            {!lenient && ' Try ignoring short events, or a shorter trip.'}
          </p>
          {misses.length > 0 && <NearMisses misses={misses} />}
        </div>
      ) : (
        <ul className="space-y-2" aria-label="Getaway options">
          {shown.map((run) => {
            const note = holidayNote?.(run.best.start) ?? holidayNote?.(run.best.end)
            const bal = balances?.get(run.start)
            const mathId = `trip-math-${run.start}`
            const showMath = bal && math === run.start
            const past = !!knownUntil && run.best.end > knownUntil
            const hover = (on: boolean) => setMath(on ? run.start : (m) => (m === run.start ? null : m))
            return (
              <li key={run.start} data-trip={run.start}>
                <div className="relative">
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
                    className="flex w-full items-start justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left transition hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-emerald-500"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">
                        {fmt(run.best.start)} – {fmt(run.best.end)}
                      </span>
                      {(run.length > days || note) && (
                        <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                          {run.length > days && `Clear ${short(run.start)} – ${short(run.end)} (${run.length} days)`}
                          {run.length > days && note && ' · '}
                          {note}
                        </span>
                      )}
                      {past && (
                        <span
                          className="mt-0.5 block text-xs text-slate-400 dark:text-slate-500"
                          title={`Your Horizon calendars have nothing after ${short(knownUntil!)}, so days past it look clear but may not be.`}
                        >
                          Past your known schedule
                        </span>
                      )}
                    </span>
                    <StatBlock leaveDays={run.best.leaveDays} bal={bal} onHover={hover} />
                  </button>
                  {showMath && <MathPopover id={mathId} lines={mathLines(run.best.leaveDays, bal)} />}
                </div>
                <button
                  type="button"
                  aria-expanded={open === run.start}
                  onClick={() => toggleDays(run)}
                  className="mt-0.5 px-1 text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  {open === run.start ? 'Hide days' : 'Show days'}
                </button>
                {open === run.start && <DayBreakdown days={run.best.days} />}
              </li>
            )
          })}
        </ul>
      )}
      {runs.length > shown.length && (
        <p className="text-xs text-slate-400 dark:text-slate-500">+{runs.length - shown.length} more</p>
      )}
      {shown.length > 0 && ignored.length > 0 && (
        <IgnoreLink ignored={ignored} />
      )}
    </div>
  )
}

/** What got in the way: the longest shorter runs and the days that ended them. */
function NearMisses({ misses }: { misses: NearMiss[] }) {
  const skipped = new Map<string, string[]>()
  for (const m of misses) for (const s of m.skipped) skipped.set(s.date, s.titles)
  const skippedList = [...skipped].sort(([a], [b]) => a.localeCompare(b))
  return (
    <div className="space-y-2 text-xs text-slate-500 dark:text-slate-400">
      <p className="font-medium text-slate-600 dark:text-slate-300">What got in the way</p>
      <ul className="space-y-1.5" aria-label="Near misses">
        {misses.map((m) => (
          <li key={m.start} className="rounded-lg border border-slate-200 px-2 py-1.5 dark:border-slate-700">
            <p className="text-slate-700 dark:text-slate-200">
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
