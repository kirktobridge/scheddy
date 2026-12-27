import { format } from 'date-fns'
import type { TripRun } from '../lib/trips'

interface Props {
  runs: TripRun[]
  /** Trip length searched for. */
  days: number
  /** Searched until (inclusive). */
  until: Date
  bothOfUs: boolean
  lenient: boolean
  /** Holiday context for a date ("day before Labor Day"), if any. */
  holidayNote?: (date: string) => string | undefined
  /** Show this run on the calendar. */
  onPick: (run: TripRun) => void
  onClear: () => void
}

const MAX_CARDS = 8
const day = (d: string) => new Date(d + 'T12:00:00')
const fmt = (d: string) => format(day(d), 'EEE, MMM d')
const short = (d: string) => format(day(d), 'MMM d')

function leaveText(n: number): string {
  if (n === 0) return 'No leave days'
  return n === 1 ? '1 leave day' : `${n} leave days`
}

/**
 * Left-rail results for the Getaway query (B-17 / Plan 8): one card per clear
 * run, best first (fewest leave days, then most breathing room, then soonest).
 * Each card shows the best `days`-long window in the run; picking it jumps the
 * calendar there.
 */
export default function TripResults({ runs, days, until, bothOfUs, lenient, holidayNote, onPick, onClear }: Props) {
  const shown = runs.slice(0, MAX_CARDS)
  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
            {bothOfUs ? `When can we both get away for ${days} days?` : `When can I get away for ${days} days?`}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Through {format(until, 'MMM d, yyyy')}. All-day events always count as busy
            {lenient ? '; events under an hour don’t.' : '.'}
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
        <p className="text-sm text-slate-500 dark:text-slate-400">
          No {days} clear days in a row before then.
          {!lenient && ' Try ignoring short events, or a shorter trip.'}
        </p>
      ) : (
        <ul className="space-y-2" aria-label="Getaway options">
          {shown.map((run) => {
            const note = holidayNote?.(run.best.start) ?? holidayNote?.(run.best.end)
            return (
              <li key={run.start}>
                <button
                  type="button"
                  onClick={() => onPick(run)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-left transition hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-emerald-500"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                      {fmt(run.best.start)} – {fmt(run.best.end)}
                    </span>
                    <span
                      className={`shrink-0 text-xs ${run.best.leaveDays === 0 ? 'font-medium text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}
                    >
                      {leaveText(run.best.leaveDays)}
                    </span>
                  </div>
                  {(run.length > days || note) && (
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {run.length > days && `Clear ${short(run.start)} – ${short(run.end)} (${run.length} days)`}
                      {run.length > days && note && ' · '}
                      {note}
                    </p>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {runs.length > shown.length && (
        <p className="text-xs text-slate-400 dark:text-slate-500">+{runs.length - shown.length} more</p>
      )}
    </div>
  )
}
