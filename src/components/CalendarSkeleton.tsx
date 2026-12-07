import { eachWeekOfInterval, endOfMonth, format, startOfMonth } from 'date-fns'

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] // as FreeCalendar

/**
 * Cold-load placeholder for the desktop canvas (B-11). Mirrors FreePage's
 * three-column shell (left rail, single-month calendar card, right rail) and
 * the month's real week count, so nothing shifts when data lands. Only used on
 * a cold load — warm loads paint from the event cache (B-01).
 */
export default function CalendarSkeleton({ month }: { month: Date }) {
  const weeks = eachWeekOfInterval({ start: startOfMonth(month), end: endOfMonth(month) }).length
  const bar = 'rounded-md bg-slate-200 dark:bg-slate-700/60'
  return (
    <div
      role="status"
      aria-label="Loading calendars"
      className="flex items-start gap-4 xl:min-h-0 xl:flex-1 xl:items-stretch"
    >
      {/* Rails stay empty: fake rows would read as real picks/alerts. */}
      <aside className="w-96 shrink-0" />
      <div className="min-w-0 flex-1 xl:h-full">
        <div className="flex h-full min-h-0 flex-col rounded-2xl bg-white p-3 shadow-sm dark:bg-slate-800 dark:shadow-none">
          <div className="mb-3 border-b border-slate-200 pb-3 dark:border-slate-700">
            {/* Two chip rows, the height of QueryModeBar at desktop widths. */}
            <div className="space-y-1.5">
              <div className={`h-6 w-11/12 animate-pulse ${bar}`} />
              <div className={`h-6 w-28 animate-pulse ${bar}`} />
            </div>
          </div>
          <div className="mb-2 flex items-center justify-center">
            <span className="text-2xl font-bold uppercase tracking-tight text-slate-300 dark:text-slate-600">
              {format(month, 'MMMM yyyy')}
            </span>
          </div>
          <div
            className="grid min-h-0 flex-1 grid-cols-7 gap-1 [grid-template-rows:auto]"
            style={{ gridAutoRows: '1fr' }}
          >
            {WEEKDAYS.map((d) => (
              <div key={d} className="pb-1 text-center text-[10px] font-medium text-slate-400 dark:text-slate-500">
                {d}
              </div>
            ))}
            {Array.from({ length: weeks * 7 }, (_, i) => (
              <div key={i} className="min-h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-700/40" />
            ))}
          </div>
        </div>
      </div>
      <aside className="w-72 shrink-0" />
    </div>
  )
}
