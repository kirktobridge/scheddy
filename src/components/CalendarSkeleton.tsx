import { eachWeekOfInterval, endOfMonth, format, startOfMonth } from 'date-fns'
import { Card } from '@/components/ui/card'

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] // as FreeCalendar

/** An empty card shape: a title bar and a few blank lines, no words. */
function RailCard({ lines, slot }: { lines: number; slot: string }) {
  const bar = 'animate-pulse rounded-md bg-muted'
  return (
    <Card data-skeleton={slot} className="rounded-2xl">
      <div className={`h-4 w-1/2 ${bar}`} />
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className={`h-3 ${i % 2 ? 'w-2/3' : 'w-5/6'} ${bar}`} />
      ))}
    </Card>
  )
}

/**
 * Cold-load placeholder for the desktop canvas (B-11). Mirrors FreePage's
 * three-column shell and the month's real week count, so nothing shifts when
 * data lands. B-109: the new layout's shape — two cards on the left (day card,
 * next moves), the calendar card, one card on the right (Defense). The cards
 * hold blank bars only: fake rows would read as real picks/alerts. Only used on
 * a cold load — warm loads paint from the event cache (B-01).
 */
export default function CalendarSkeleton({ month }: { month: Date }) {
  const weeks = eachWeekOfInterval({ start: startOfMonth(month), end: endOfMonth(month) }).length
  const bar = 'rounded-md bg-muted'
  return (
    <div
      role="status"
      aria-label="Loading calendars"
      className="flex items-start gap-4 xl:min-h-0 xl:flex-1 xl:items-stretch"
    >
      <aside className="w-96 shrink-0 space-y-4 px-1">
        <RailCard slot="left-1" lines={4} />
        <RailCard slot="left-2" lines={3} />
      </aside>
      <div className="min-w-0 flex-1 xl:h-full">
        <div className="flex h-full min-h-0 flex-col rounded-2xl border border-border bg-card p-3 shadow-sm dark:shadow-none">
          <div className="mb-3 border-b border-border pb-3">
            {/* Two chip rows, the height of QueryModeBar at desktop widths. */}
            <div className="space-y-1.5">
              <div className={`h-6 w-11/12 animate-pulse ${bar}`} />
              <div className={`h-6 w-28 animate-pulse ${bar}`} />
            </div>
          </div>
          <div className="mb-2 flex items-center justify-center">
            <span className="text-2xl font-bold uppercase tracking-tight text-muted-foreground">
              {format(month, 'MMMM yyyy')}
            </span>
          </div>
          <div
            className="grid min-h-0 flex-1 grid-cols-7 gap-1 [grid-template-rows:auto]"
            style={{ gridAutoRows: '1fr' }}
          >
            {WEEKDAYS.map((d) => (
              <div key={d} className="pb-1 text-center text-[10px] font-medium text-muted-foreground">
                {d}
              </div>
            ))}
            {Array.from({ length: weeks * 7 }, (_, i) => (
              <div key={i} className="min-h-12 animate-pulse rounded-lg bg-muted/60" />
            ))}
          </div>
        </div>
      </div>
      <aside className="w-72 shrink-0">
        <RailCard slot="right-1" lines={5} />
      </aside>
    </div>
  )
}
