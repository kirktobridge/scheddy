import { Heart, Luggage, Minus, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { QUERY_PRESETS, TRIP_MAX, TRIP_MIN, type QueryState } from '../hooks/useQueryMode'
import type { WindowKey } from '../lib/availability'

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

const SELECT =
  'h-7 rounded-md border border-input bg-secondary px-2 text-xs text-slate-600 shadow-xs dark:text-slate-300'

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
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs font-semibold tracking-wide text-slate-400 dark:text-slate-500">
          When are we free?
        </span>
        {QUERY_PRESETS.map((p) => (
          <Toggle
            key={p.id}
            {...FILTER}
            pressed={mode.kind === 'preset' && mode.preset === p.id}
            onPressedChange={() => query.setPreset(p.id)}
          >
            {p.label}
          </Toggle>
        ))}
        {query.monthOptions.length > 0 && (
          <select
            value={mode.kind === 'month' ? mode.iso : ''}
            onChange={(e) => e.target.value && query.setMonth(e.target.value)}
            data-state={mode.kind === 'month' ? 'on' : 'off'}
            className={`${SELECT} data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:font-medium data-[state=on]:text-primary-foreground`}
          >
            <option value="">Month…</option>
            {query.monthOptions.map((m) => (
              <option key={m.iso} value={m.iso}>
                {m.label}
              </option>
            ))}
          </select>
        )}
        <Toggle {...FILTER} pressed={mode.kind === 'custom'} onPressedChange={query.setCustom}>
          Custom…
        </Toggle>
        <Toggle {...FILTER} pressed={mode.kind === 'getaway'} onPressedChange={query.setGetaway}>
          <Luggage aria-hidden="true" />
          Getaway
        </Toggle>
        {rel && (
          <Toggle {...FILTER} pressed={query.bothOfUs} onPressedChange={(on) => query.setBothOfUs(on)}>
            <Heart aria-hidden="true" />
            Both of us
          </Toggle>
        )}
        {active && (
          <Button type="button" variant="ghost" size="xs" onClick={query.clear} title="Clear query (Esc)" className="ml-auto">
            <X aria-hidden="true" />
            Clear
          </Button>
        )}
      </div>

      {mode.kind === 'custom' && (
        <div className="flex items-center gap-2 text-xs">
          <input
            type="date"
            value={query.customStart}
            onChange={(e) => query.setCustomStart(e.target.value)}
            aria-label="Range start"
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          />
          <span className="text-slate-500">to</span>
          <input
            type="date"
            value={query.customEnd}
            onChange={(e) => query.setCustomEnd(e.target.value)}
            aria-label="Range end"
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          />
        </div>
      )}

      {mode.kind === 'getaway' && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400">Away for</span>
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
          <span className="min-w-14 text-center font-medium text-slate-800 dark:text-slate-200" aria-live="polite">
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
            Ignore short events
          </Toggle>
          <label
            className="flex items-center gap-1.5"
            title="Calendar searches as far as the calendar shows. Past the last event on your Horizon calendars (a shift rota not out yet), days look clear but may not be."
          >
            <span className="text-slate-500 dark:text-slate-400">Search ahead:</span>
            <select
              value={query.searchAhead ?? ''}
              onChange={(e) => query.setSearchAhead(e.target.value ? Number(e.target.value) : null)}
              aria-label="Search ahead"
              className={SELECT}
            >
              {query.aheadOptions.map((o) => (
                <option key={o.value ?? 'calendar'} value={o.value ?? ''}>
                  {o.label}
                </option>
              ))}
            </select>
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
