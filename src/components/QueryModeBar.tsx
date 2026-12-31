import { useState } from 'react'
import { endOfMonth, format, isSameMonth, isSameYear, startOfDay } from 'date-fns'
import type { DateRange } from 'react-day-picker'
import { CalendarRange, ChevronDown, Heart, Luggage, Minus, Plus, Timer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Toggle } from '@/components/ui/toggle'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { SelectField } from '@/components/SelectField'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { QUERY_PRESETS, TRIP_MAX, TRIP_MIN, type QueryState } from '../hooks/useQueryMode'
import type { WindowKey } from '../lib/availability'

const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
const day = (iso: string) => new Date(iso + 'T12:00:00')

/** What the Pick dates button reads while a range or month is on. */
function pickedLabel(query: QueryState): string | null {
  const { mode } = query
  if (mode.kind === 'month') return format(day(mode.iso + '-01'), 'MMMM')
  if (mode.kind !== 'custom') return null
  const a = day(query.customStart)
  const b = day(query.customEnd)
  if (ymd(a) === ymd(b)) return format(a, 'MMM d')
  if (isSameMonth(a, b)) return `${format(a, 'MMM d')}–${format(b, 'd')}`
  return `${format(a, 'MMM d')} – ${format(b, isSameYear(a, b) ? 'MMM d' : 'MMM d, yyyy')}`
}

/**
 * B-103: "Pick dates" replaces "Month…" and "Custom…". A Popover holds the
 * months of the horizon (one click searches the whole month) and a range
 * Calendar (two clicks search those days, inclusive).
 */
function PickDates({ query }: { query: QueryState }) {
  const [open, setOpen] = useState(false)
  // The first click of a range, while waiting for the second.
  const [anchor, setAnchor] = useState<Date | null>(null)
  const on = query.mode.kind === 'month' || query.mode.kind === 'custom'
  const months = query.monthOptions
  const first = months.length ? day(months[0].iso + '-01') : new Date()
  const last = months.length ? endOfMonth(day(months[months.length - 1].iso + '-01')) : new Date()
  const today = startOfDay(new Date())
  // Month names alone are clear unless the horizon passes a year.
  const monthLabel = (iso: string) => format(day(iso + '-01'), months.length > 12 ? 'MMM yyyy' : 'MMMM')
  const selected: DateRange | undefined = anchor
    ? { from: anchor, to: undefined }
    : query.mode.kind === 'custom'
      ? { from: day(query.customStart), to: day(query.customEnd) }
      : undefined
  const label = pickedLabel(query)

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
          variant={on ? 'default' : 'outline'}
          size="sm"
          aria-label="Pick dates"
          aria-pressed={on}
          title={label ? `Pick dates: ${label}` : 'Pick dates'}
          // B-129: the same height and text size as the filter toggles beside it.
          className="h-7 gap-1 text-xs has-[>svg]:px-2"
        >
          {label ?? 'Pick dates'}
          <ChevronDown aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-3">
        {months.length > 0 && (
          <div role="group" aria-label="Whole month" className="mb-2 flex flex-wrap gap-1">
            {months.map((m) => (
              <Toggle
                key={m.iso}
                {...FILTER}
                title={`Search all of ${m.label}`}
                pressed={query.mode.kind === 'month' && query.mode.iso === m.iso}
                onPressedChange={(pressed) => {
                  if (pressed) query.setMonth(m.iso)
                  else query.clear()
                  setOpen(false)
                }}
              >
                {monthLabel(m.iso)}
              </Toggle>
            ))}
          </div>
        )}
        <p className="mb-1 px-1 text-xs text-muted-foreground">
          {anchor ? `From ${format(anchor, 'EEE, MMM d')}: now pick the last day` : 'Or pick the first and last day'}
        </p>
        <Calendar
          mode="range"
          selected={selected}
          onSelect={() => {}}
          onDayClick={(d) => {
            if (!anchor) {
              setAnchor(d)
              return
            }
            const [a, b] = d < anchor ? [d, anchor] : [anchor, d]
            query.setCustomStart(ymd(a))
            query.setCustomEnd(ymd(b))
            query.setCustom()
            setAnchor(null)
            setOpen(false)
          }}
          defaultMonth={query.mode.kind === 'custom' ? day(query.customStart) : today}
          startMonth={first}
          endMonth={last}
          disabled={[{ before: today }, { after: last }]}
        />
      </PopoverContent>
    </Popover>
  )
}

interface Props {
  query: QueryState
  /** Ordered window names for the per-window filter chips. */
  winKeys: WindowKey[]
  /** Relationship mode on — surfaces the "Both of us" mutual-availability chip. */
  rel: boolean
}

/**
 * Filter pills are shadcn Toggles (B-95) in the `outline` variant: off is a
 * bordered secondary fill that still shows against the card in the dark theme
 * (B-80), on is the solid primary fill. Each is a button with `aria-pressed`.
 */
const FILTER = { variant: 'outline', size: 'sm' } as const
/** B-129: Getaway / Both of us a little tighter, so the row keeps its Clear on one line. */
const TIGHT = 'gap-1 px-2'

const SELECT =
  'h-7 rounded-md border border-input bg-secondary px-2 text-xs text-secondary-foreground shadow-xs'

/**
 * Query lens for the Free canvas (B-24) — the controls that used to be CheckPage,
 * mounted in FreeCalendar's headerSlot. Idle by default; picking a preset / month /
 * custom range activates the query, which the page reflects on the canvas and in
 * the left rail. "Both of us" (relationship mode) scopes results to mutual-free time.
 */
export default function QueryModeBar({ query, winKeys, rel }: Props) {
  const { mode, active } = query

  return (
    <div className="space-y-2">
      {/* B-129: kept tight (gaps, preset padding, Getaway / Both of us padding) so it is
          one line from about 1430px wide. Below that it may still wrap, rather than
          squeeze buttons into each other. */}
      <div data-filter-row="" className="flex flex-wrap items-center gap-x-1 gap-y-2">
        {/* B-103: the mockup draws no label; screen readers still get one. */}
        <span className="sr-only">When are we free?</span>
        {/* B-103: the four presets sit together in one segmented box, as in the mockup. */}
        <div data-presets="" className="flex items-center gap-0.5 rounded-lg bg-muted p-0.5">
          {QUERY_PRESETS.map((p) => (
            <Toggle
              key={p.id}
              size="sm"
              className="px-1.5 data-[state=off]:text-muted-foreground"
              pressed={mode.kind === 'preset' && mode.preset === p.id}
              // Clicking the filter that is on turns it off, like Clear and Escape.
              onPressedChange={(on) => (on ? query.setPreset(p.id) : query.clear())}
            >
              {p.label}
            </Toggle>
          ))}
        </div>
        <PickDates query={query} />
        <Toggle
          {...FILTER}
          className={TIGHT}
          pressed={mode.kind === 'getaway'}
          onPressedChange={(on) => (on ? query.setGetaway() : query.clear())}
        >
          <Luggage aria-hidden="true" />
          Getaway
        </Toggle>
        {rel && (
          <Toggle {...FILTER} className={TIGHT} pressed={query.bothOfUs} onPressedChange={(on) => query.setBothOfUs(on)}>
            <Heart aria-hidden="true" />
            Both of us
          </Toggle>
        )}
        {active && (
          // B-129: words only (no X icon), to fit the row on one line at ~1430px.
          <Button type="button" variant="ghost" size="xs" onClick={query.clear} title="Clear query (Esc)" className="ml-auto px-1.5">
            Clear
          </Button>
        )}
      </div>

      {mode.kind === 'getaway' && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">Away for</span>
          <Button
            type="button"
            variant="outline"
            size="icon-xs"
            onClick={() => query.setTripDays(query.tripDays - 1)}
            disabled={query.tripDays <= TRIP_MIN}
            aria-label="Fewer days"
          >
            <Minus aria-hidden="true" />
          </Button>
          <span className="min-w-14 text-center font-medium tabular-nums text-foreground" aria-live="polite">
            {query.tripDays} days
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon-xs"
            onClick={() => query.setTripDays(query.tripDays + 1)}
            disabled={query.tripDays >= TRIP_MAX}
            aria-label="More days"
          >
            <Plus aria-hidden="true" />
          </Button>
          <Toggle
            {...FILTER}
            pressed={query.lenient}
            onPressedChange={(on) => query.setLenient(on)}
            title="Events under an hour (a dentist visit) don't rule a day out"
          >
            <Timer aria-hidden="true" />
            Ignore short events
          </Toggle>
          <label
            className="flex items-center gap-1.5"
            title="Calendar searches as far as the calendar shows. Past the last event on your Horizon calendars (a shift rota not out yet), days look clear but may not be."
          >
            <CalendarRange aria-hidden="true" className="size-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">Search ahead:</span>
            <SelectField
              value={query.searchAhead ?? ''}
              onValueChange={(v) => query.setSearchAhead(v ? Number(v) : null)}
              aria-label="Search ahead"
              className={SELECT}
            >
              {query.aheadOptions.map((o) => (
                <option key={o.value ?? 'calendar'} value={o.value ?? ''}>
                  {o.label}
                </option>
              ))}
            </SelectField>
          </label>
        </div>
      )}

      {active && mode.kind !== 'getaway' && (
        <ToggleGroup
          type="multiple"
          {...FILTER}
          aria-label="Time of day"
          value={query.windowFilter}
          onValueChange={(next) => {
            // One item changes per click; toggle whichever one it was.
            const changed = winKeys.find((k) => next.includes(k) !== query.windowFilter.includes(k))
            if (changed) query.toggleWindow(changed)
          }}
        >
          {winKeys.map((key) => (
            <ToggleGroupItem key={key} value={key} className="capitalize">
              {key}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
    </div>
  )
}
