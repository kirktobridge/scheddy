import { useState, type ReactNode } from 'react'
import { addDays, format, isSameYear, startOfDay } from 'date-fns'
import type { DateRange } from 'react-day-picker'
import { ChevronDown, Luggage, Minus, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import HelpLabel from './HelpLabel'
import { onAccentColor } from '../lib/colorMix'
import { RANGE_MAX_DAYS, TRIP_MAX, TRIP_MIN, type QueryState } from '../hooks/useQueryMode'

/** The day card's shape (DayTimelineCard), so the panel sits where it sat. */
const CARD = 'rounded-2xl bg-white p-4 shadow-sm dark:bg-ash-800 dark:shadow-none'
/** Every boxed control ends on the same right edge, at the same width and height. */
// B-131: w-40 (was w-36) so the When range ("Dec 30 – Feb 22") reads whole.
const BOX = 'h-8 w-40 shrink-0'

/**
 * B-130: the closed planner, a full-width button above the day card. B-134: a
 * solid fill in the Travel windows colour (`getaway.window`), centered capitals
 * "PLAN VACATION" with the suitcase; text and icon take the readable of dark or
 * white for that fill. Capitals come from CSS so screen readers hear the name.
 */
export function TravelPlannerButton({ onOpen, color }: { onOpen: () => void; color: string }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      data-travel-planner-button=""
      style={{ backgroundColor: color, color: onAccentColor(color) }}
      className="flex w-full items-center justify-center gap-2 rounded-2xl p-4 py-3 text-sm font-bold uppercase tracking-wide shadow-sm transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:shadow-none"
    >
      <Luggage aria-hidden data-icon="travel-planner" className="size-4 shrink-0" />
      <span>Plan Vacation</span>
    </button>
  )
}

/** "Jan 11 – Jan 30"; one day alone reads "Jan 11". */
export function rangeLabel([a, b]: [Date, Date]): string {
  const x = format(a, 'MMM d')
  const y = format(b, 'MMM d')
  return x === y && isSameYear(a, b) ? x : `${x} – ${y}`
}

/**
 * B-131 When: the range on a button; a small calendar picks a new one in two
 * clicks, in either order (the logic from B-103's Pick dates). The first click
 * turns the main calendar to its month; the second closes the picker. No
 * instructions, only Reset below the days. Esc or a click outside closes only
 * the picker and keeps the old range.
 */
function WhenPicker({ query, now, onFirstPick }: { query: QueryState; now: Date; onFirstPick?: (d: Date) => void }) {
  const [open, setOpen] = useState(false)
  // The first click of a range, while waiting for the second.
  const [anchor, setAnchor] = useState<Date | null>(null)
  const first = addDays(startOfDay(now), 1)
  const last = addDays(startOfDay(now), RANGE_MAX_DAYS)
  const range = query.range ?? [first, first]
  const selected: DateRange = anchor ? { from: anchor, to: undefined } : { from: range[0], to: range[1] }
  const label = rangeLabel(range)

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) setAnchor(null)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`When: ${label}`}
          data-when=""
          data-picked={query.rangePicked ? '' : undefined}
          className={`${BOX} justify-between gap-1 border-input px-2.5 text-sm font-normal tabular-nums`}
        >
          <span className="truncate">{label}</span>
          <ChevronDown aria-hidden className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      {/* Ends on the button's right edge, so it stays inside the left column. */}
      <PopoverContent align="end" className="w-auto p-2" data-when-picker="">
        <Calendar
          mode="range"
          selected={selected}
          onSelect={() => {}}
          onDayClick={(d) => {
            if (!anchor) {
              setAnchor(d)
              onFirstPick?.(d)
              return
            }
            query.setRange(anchor, d)
            setAnchor(null)
            setOpen(false)
          }}
          defaultMonth={range[0]}
          startMonth={first}
          endMonth={last}
          disabled={[{ before: first }, { after: last }]}
          // About 375px wide as shipped; smaller cells keep it inside the column.
          className="p-0 [--cell-size:1.75rem]"
          // Today can't be picked, so it gets no box of its own.
          classNames={{ day_button: 'px-0 text-xs', today: '' }}
        />
        <div className="mt-1 flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => {
              query.resetRange()
              setOpen(false)
            }}
          >
            Reset
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      {children}
    </div>
  )
}

interface Props {
  query: QueryState
  /** Relationship mode on: shows the Who row. */
  rel: boolean
  /** The relationship colour (`relationship.dateMarker`), for the word Together. */
  togetherColor: string
  /** Today, for which days the When picker allows. */
  now: Date
  /** The first click of a When range: the page turns the main calendar to that month. */
  onFirstPick?: (d: Date) => void
  /** The answers: count, sort and trip cards. */
  children: ReactNode
}

/**
 * B-130 Travel Planner (was Getaway): one card of questions, each a row with the
 * label left and the control right, and the answers below it. Replaces the day
 * card and Your next moves while open; the ✕ or Esc closes it.
 */
/**
 * Who tabs: the picked one gets a solid, inverted fill so it reads as on at a glance; the other
 * fades back. Together keeps the relationship colour either way (plan), so the fill, not the
 * text colour, carries "picked".
 */
const WHO_TAB =
  'text-xs opacity-60 hover:opacity-100 data-[state=active]:opacity-100 data-[state=active]:font-semibold data-[state=active]:bg-foreground data-[state=active]:text-background data-[state=active]:shadow-sm dark:data-[state=active]:bg-foreground dark:data-[state=active]:text-background dark:data-[state=active]:border-transparent'

export default function TravelPlanner({ query, rel, togetherColor, now, onFirstPick, children }: Props) {
  return (
    <section aria-label="Plan Vacation" data-travel-planner="" className="space-y-3">
      <div className={`${CARD} space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Luggage aria-hidden data-icon="travel-planner" className="size-4 shrink-0 text-muted-foreground" />
            Plan Vacation
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={query.clear}
            title="Close (Esc)"
            aria-label="Close Plan Vacation"
            className="-my-1 -mr-2 shrink-0 text-muted-foreground hover:text-foreground"
          >
            <X aria-hidden />
          </Button>
        </div>

        <Row label="Duration">
          <div role="group" aria-label="Duration" className={`${BOX} flex items-center rounded-md border border-input shadow-xs`}>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="h-full rounded-r-none"
              onClick={() => query.setTripDays(query.tripDays - 1)}
              disabled={query.tripDays <= TRIP_MIN}
              aria-label="Fewer days"
            >
              <Minus aria-hidden />
            </Button>
            <span className="flex-1 text-center text-sm font-medium tabular-nums text-foreground" aria-live="polite">
              {query.tripDays} days
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="h-full rounded-l-none"
              onClick={() => query.setTripDays(query.tripDays + 1)}
              disabled={query.tripDays >= TRIP_MAX}
              aria-label="More days"
            >
              <Plus aria-hidden />
            </Button>
          </div>
        </Row>

        {rel && (
          <Row label="Who">
            <Tabs value={query.bothOfUs ? 'together' : 'solo'} onValueChange={(v) => query.setBothOfUs(v === 'together')}>
              {/* Outlined like the Duration and When boxes: the muted fill alone vanishes on the dark card. */}
              <TabsList
                aria-label="Who"
                data-who-box=""
                className={`${BOX} rounded-md border border-input bg-transparent p-0.5 shadow-xs`}
              >
                <TabsTrigger value="solo" className={WHO_TAB}>
                  Solo
                </TabsTrigger>
                <TabsTrigger value="together" className={WHO_TAB} style={{ color: togetherColor }}>
                  Together
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </Row>
        )}

        <Row label="When">
          <WhenPicker query={query} now={now} onFirstPick={onFirstPick} />
        </Row>

        <Row
          label={
            <HelpLabel
              help={
                <>
                  Events under an hour don’t rule a day out. One-off all-day events count as busy; repeating ones
                  don’t.
                </>
              }
            >
              Ignore short events
            </HelpLabel>
          }
        >
          <Switch checked={query.lenient} onCheckedChange={query.setLenient} aria-label="Ignore short events" />
        </Row>
      </div>
      {children}
    </section>
  )
}
