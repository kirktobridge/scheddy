import { useState } from 'react'
import { format } from 'date-fns'
import { monthFromKey } from '../lib/snapshots'
import { trendPhrase, type MetricYear } from '../lib/trends'
import { PRIMARY_BUTTON } from './ActionButton'

const mon = (m: string) => format(monthFromKey(m), 'MMM')
const monYear = (m: string) => format(monthFromKey(m), 'MMM yyyy')

/**
 * One metric's 12 months as columns (B-21). Single series in the metric's
 * layer color; values are labelled only on the latest month and the high month,
 * every column gives its month and value on hover/focus, and the table view
 * below carries all of them.
 */
function MonthColumns({ metric, color }: { metric: MetricYear; color: string }) {
  const max = Math.max(1, ...metric.series.map((p) => p.value ?? 0))
  const lastIdx = metric.series.map((p) => p.value !== null).lastIndexOf(true)
  const labelled = new Set([lastIdx, metric.best ? metric.series.findIndex((p) => p.month === metric.best!.month) : -1])
  return (
    <div className="flex h-28 items-stretch gap-0.5" role="list" aria-label={`${metric.label} by month`}>
      {metric.series.map((p, i) => {
        const pct = p.value === null ? 0 : (p.value / max) * 100
        const tip = `${monYear(p.month)}: ${p.value ?? 'no record'}`
        return (
          <div
            key={p.month}
            role="listitem"
            tabIndex={0}
            title={tip}
            aria-label={tip}
            className="group flex min-w-0 flex-1 flex-col items-center rounded outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <div className="relative flex w-full flex-1 flex-col items-center justify-end border-b border-slate-200 dark:border-slate-700">
              {p.value !== null && labelled.has(i) && (
                <span className="mb-0.5 text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">{p.value}</span>
              )}
              {p.value !== null && p.value > 0 && (
                <div
                  className="w-full max-w-6 rounded-t-[4px] transition group-hover:brightness-110"
                  style={{ height: `${Math.max(pct, 3)}%`, backgroundColor: color }}
                />
              )}
              {p.value === null && <span className="mb-0.5 text-[10px] text-slate-400 dark:text-slate-600">–</span>}
            </div>
            <span className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">{mon(p.month)}</span>
          </div>
        )
      })}
    </div>
  )
}

/**
 * The year-in-review (B-21): 12 closed months per metric with totals, the
 * high and low months, and the trend against the trailing average. Opened from
 * the calendar header; replaces the month canvas until closed.
 */
export default function YearReview({
  metrics,
  colorFor,
  missing,
  working,
  error,
  onBackfill,
  onClose,
}: {
  metrics: MetricYear[]
  colorFor: (key: string) => string
  /** Unrecorded months in the window; non-empty offers "Load past year". */
  missing: string[]
  working: boolean
  error: string | null
  onBackfill: () => void
  onClose: () => void
}) {
  const [table, setTable] = useState(false)
  const months = metrics[0]?.series.map((p) => p.month) ?? []
  const hasData = metrics.some((m) => m.series.some((p) => p.value !== null))
  return (
    <section className="flex h-full min-h-0 flex-col rounded-2xl bg-white p-4 shadow-sm dark:bg-slate-800 dark:shadow-none">
      <header className="mb-3 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-3 dark:border-slate-700">
        <button
          type="button"
          onClick={onClose}
          className="rounded-md px-2 py-1 text-sm text-slate-600 transition hover:text-emerald-600 dark:text-slate-300 dark:hover:text-emerald-400"
        >
          ‹ Calendar
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-bold uppercase tracking-tight text-slate-800 dark:text-slate-100">Year in review</h2>
          {months.length > 0 && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {monYear(months[0])} – {monYear(months[months.length - 1])} · closed months only
            </p>
          )}
        </div>
        {missing.length > 0 && (
          <button
            type="button"
            onClick={onBackfill}
            disabled={working}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition disabled:opacity-50 ${PRIMARY_BUTTON}`}
          >
            {working ? 'Loading history…' : `Load past year (${missing.length} ${missing.length === 1 ? 'month' : 'months'} missing)`}
          </button>
        )}
        {hasData && (
          <button
            type="button"
            onClick={() => setTable((v) => !v)}
            aria-pressed={table}
            className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
          >
            {table ? 'Charts' : 'Table'}
          </button>
        )}
      </header>
      {error && <p className="mb-2 text-sm text-rose-600 dark:text-rose-400">Couldn't load history: {error}</p>}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {!hasData ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No history yet. Each month is recorded when it ends; load the past year to fill it in now.
          </p>
        ) : table ? (
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-xs text-slate-500 dark:text-slate-400">
                <th className="py-1 pr-3 text-left font-medium">Metric</th>
                {months.map((m) => (
                  <th key={m} className="px-1 py-1 text-right font-medium">
                    {mon(m)}
                  </th>
                ))}
                <th className="py-1 pl-3 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {metrics.map((m) => (
                <tr key={m.key} className="border-t border-slate-100 text-slate-700 dark:border-slate-700 dark:text-slate-200">
                  <th scope="row" className="py-1.5 pr-3 text-left font-medium">{m.label}</th>
                  {m.series.map((p) => (
                    <td key={p.month} className="px-1 py-1.5 text-right">
                      {p.value ?? '–'}
                    </td>
                  ))}
                  <td className="py-1.5 pl-3 text-right font-semibold">{m.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="grid grid-cols-1 gap-x-8 gap-y-5 2xl:grid-cols-2">
            {metrics.map((m) => (
              <article key={m.key} aria-label={m.label}>
                <div className="mb-1 flex items-baseline gap-2">
                  <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: colorFor(m.key) }} />
                  <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-700 dark:text-slate-200">{m.label}</h3>
                  <span className="text-lg font-bold tabular-nums text-slate-800 dark:text-white">{m.total}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">total</span>
                </div>
                <MonthColumns metric={m} color={colorFor(m.key)} />
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  {!m.best || !m.worst || m.series.filter((p) => p.value !== null).length < 2 ? (
                    'Not enough months to compare'
                  ) : m.best.value === m.worst.value ? (
                    `${m.best.value} every recorded month`
                  ) : (
                    <>
                      Most: {monYear(m.best.month)} ({m.best.value}) · Fewest: {monYear(m.worst.month)} ({m.worst.value})
                    </>
                  )}
                  {m.trend && <> · {monYear(m.trend.month)} {trendPhrase(m.trend)}</>}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
