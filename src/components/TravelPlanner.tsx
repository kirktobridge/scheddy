import type { ReactNode } from 'react'
import { ChevronRight, Luggage, Minus, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import HelpLabel from './HelpLabel'
import { TRIP_MAX, TRIP_MIN, type QueryState } from '../hooks/useQueryMode'

/** The day card's shape (DayTimelineCard), so the panel sits where it sat. */
const CARD = 'rounded-2xl bg-white p-4 shadow-sm dark:bg-ash-800 dark:shadow-none'
/** Every boxed control ends on the same right edge, at the same width and height. */
const BOX = 'h-8 w-36 shrink-0'
const AHEAD_NONE = 'calendar'

/** B-130: the closed planner, a full-width button above the day card. */
export function TravelPlannerButton({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      data-travel-planner-button=""
      className={`${CARD} flex w-full items-center gap-2 py-3 text-left text-sm font-medium text-foreground transition hover:bg-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:hover:bg-ash-700`}
    >
      <Luggage aria-hidden data-icon="travel-planner" className="size-4 shrink-0 text-muted-foreground" />
      <span className="flex-1">Travel Planner</span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </button>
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

export default function TravelPlanner({ query, rel, togetherColor, children }: Props) {
  const ahead = query.aheadOptions.find((o) => o.value === query.searchAhead) ?? query.aheadOptions[0]
  return (
    <section aria-label="Travel Planner" data-travel-planner="" className="space-y-3">
      <div className={`${CARD} space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <Luggage aria-hidden data-icon="travel-planner" className="size-4 shrink-0 text-muted-foreground" />
            Travel Planner
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={query.clear}
            title="Close (Esc)"
            aria-label="Close Travel Planner"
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
          <Select
            value={query.searchAhead === null ? AHEAD_NONE : String(query.searchAhead)}
            onValueChange={(v) => query.setSearchAhead(v === AHEAD_NONE ? null : Number(v))}
          >
            <SelectTrigger size="sm" aria-label="When" data-value={query.searchAhead ?? ''} className={`${BOX} text-sm`}>
              <SelectValue>{ahead?.short}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {query.aheadOptions.map((o) => (
                <SelectItem key={o.value ?? AHEAD_NONE} value={o.value === null ? AHEAD_NONE : String(o.value)} data-value={o.value ?? ''}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
