import { useEffect, useState } from 'react'
import { Input } from '@/components/ui/input'
import type { GCalendar } from '../../api/calendar'
import {
  addToBox,
  calendarBoxes,
  dropTargets,
  moveBetweenBoxes,
  partnerLabel,
  removeFromBox,
  type CalendarBox,
} from '../../lib/calendarRoles'
import { BUILTIN_CALENDARS } from '../../lib/builtinCalendars'
import { getColor } from '../../lib/designTokens'
import type { Settings } from '../../store/settings'
import type { Update } from './shared'
import { PARTNER_HEADING } from './CalendarsPanel'

/** What's in your hand: a calendar, and the box it was picked up from (none = the list). */
export type Held = { id: string; from?: CalendarBox }

/**
 * B-122 (in progress): Settings → Calendars as a "Who's busy?" grid. On the
 * left, the calendars in no box ("Not used"); on the right, You / partner /
 * Both × At work / Other plans, then "Which days are you off?". Click a
 * calendar to pick it up, click a box to drop it; click a card's box-mate
 * in the list area to take it out. Every drop is a settings patch from
 * calendarRoles.ts, so no new setting is stored.
 *
 * Not yet on the page: CalendarsPanel still renders the old list. Still to
 * come: pointer drag, the plus, the pop-up, the toast with Undo, the
 * new-user state.
 */
export default function CalendarGrid({
  calendars,
  settings,
  update,
}: {
  calendars: GCalendar[]
  settings: Settings
  update: Update
}) {
  const [query, setQuery] = useState('')
  const [held, setHeld] = useState<Held | null>(null)

  // Escape puts it back.
  useEffect(() => {
    if (!held) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHeld(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [held])

  const rel = settings.relationshipMode
  const partner = partnerLabel(settings)
  const all = [...calendars, ...BUILTIN_CALENDARS]
  const color = (cal: GCalendar) => cal.backgroundColor ?? getColor(settings, 'calendar.fallback')
  const inBox = (box: CalendarBox) => all.filter((c) => calendarBoxes(settings, c.id).includes(box))
  const q = query.trim().toLowerCase()
  const unused = all
    .filter((c) => calendarBoxes(settings, c.id).length === 0)
    .filter((c) => !q || c.summary.toLowerCase().includes(q))
  const targets = held ? dropTargets(settings, held.id, 'move', held.from) : []

  const drop = (box: CalendarBox) => {
    if (!held || !targets.includes(box)) return
    update(held.from ? moveBetweenBoxes(settings, held.id, held.from, box) : addToBox(settings, held.id, box))
    setHeld(null)
  }
  const dropInList = () => {
    if (!held?.from) return setHeld(null)
    update(removeFromBox(settings, held.id, held.from))
    setHeld(null)
  }
  const pickUp = (next: Held) =>
    setHeld((cur) => (cur && cur.id === next.id && cur.from === next.from ? null : next))

  const card = (cal: GCalendar, box: CalendarBox) => {
    const isHeld = held?.id === cal.id && held.from === box
    return (
      <button
        key={cal.id}
        type="button"
        data-card={cal.id}
        aria-pressed={isHeld}
        title={cal.summary}
        onClick={(e) => {
          e.stopPropagation()
          pickUp({ id: cal.id, from: box })
        }}
        className={`flex h-8 w-36 items-center gap-2 rounded-md bg-primary px-2.5 text-left text-sm text-primary-foreground shadow-xs focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none ${
          isHeld ? 'ring-2 ring-ring ring-offset-2 ring-offset-card' : ''
        }`}
      >
        <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color(cal) }} />
        <span className="min-w-0 flex-1 truncate">{cal.summary}</span>
      </button>
    )
  }

  const cell = (box: CalendarBox, label: string, extra = '') => {
    const lit = held !== null && targets.includes(box)
    const faded = held !== null && !lit && held.from !== box
    return (
      <div
        role="group"
        aria-label={label}
        data-box={box}
        data-lit={lit || undefined}
        onClick={() => drop(box)}
        className={`flex min-h-14 flex-wrap content-start items-center gap-2 p-3 transition-opacity ${extra} ${
          lit ? 'cursor-pointer bg-accent/60' : ''
        } ${faded ? 'opacity-40' : ''}`}
      >
        {inBox(box).map((c) => card(c, box))}
        {lit && (
          <button
            type="button"
            aria-label={`Drop in ${label}`}
            onClick={(e) => {
              e.stopPropagation()
              drop(box)
            }}
            className="sr-only focus:not-sr-only focus:rounded focus:px-2 focus:text-xs"
          >
            Drop here
          </button>
        )}
      </div>
    )
  }

  const rowHead = (text: string, partnerRow = false) => (
    <div
      className={`flex items-center px-4 text-sm font-medium ${
        partnerRow ? `border-t ${PARTNER_HEADING}` : 'text-foreground'
      }`}
    >
      {text}
    </div>
  )

  return (
    <div className="grid grid-cols-[13.5rem_minmax(0,46rem)] items-start gap-6" data-testid="calendar-grid">
      <section aria-labelledby="cal-unused" className="space-y-3">
        <h2 id="cal-unused" className="text-sm font-semibold text-foreground">
          Not used
        </h2>
        <div
          data-box="list"
          onClick={dropInList}
          className={`rounded-lg border border-border bg-card ${held?.from ? 'cursor-pointer bg-accent/60' : ''}`}
        >
          <div className="border-b border-border p-2">
            <Input
              type="text"
              aria-label="Search calendars"
              value={query}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="h-8 border-0 bg-transparent px-2 text-sm shadow-none"
            />
          </div>
          <ul className="max-h-[26rem] overflow-y-auto p-2" data-testid="unused-list">
            {unused.map((c) => {
              const isHeld = held?.id === c.id && held.from === undefined
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    data-calendar-row={c.id}
                    aria-pressed={isHeld}
                    title={c.summary}
                    onClick={(e) => {
                      e.stopPropagation()
                      pickUp({ id: c.id })
                    }}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none ${
                      isHeld ? 'bg-primary text-primary-foreground' : 'hover:bg-accent/60'
                    }`}
                  >
                    <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color(c) }} />
                    <span className="min-w-0 flex-1 truncate">{c.summary}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <div className="space-y-6">
        <section aria-labelledby="cal-busy" className="space-y-3">
          <h2 id="cal-busy" className="text-sm font-semibold text-foreground">
            Who's busy?
          </h2>
          <div className="grid grid-cols-[5.5rem_1fr_1fr] overflow-hidden rounded-lg border border-border bg-card [&>*]:border-border">
            <div className="border-b" />
            <div className="border-b border-l px-3 py-2 text-sm text-muted-foreground">At work</div>
            <div className="border-b border-l px-3 py-2 text-sm text-muted-foreground">Other plans</div>
            {rowHead('You')}
            {cell('you-work', 'You, at work', 'border-l')}
            {cell('you-other', 'You, other plans', 'border-l')}
            {rel && (
              <>
                {rowHead(partner, true)}
                {cell('partner-work', `${partner}, at work`, 'border-t border-l')}
                {cell('partner-other', `${partner}, other plans`, 'border-t border-l')}
                {rowHead('Both', true)}
                {cell('both', 'Both', 'col-span-2 border-t border-l')}
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="cal-off" className="space-y-3">
          <h2 id="cal-off" className="text-sm font-semibold text-foreground">
            Which days are you off?
          </h2>
          <div className="rounded-lg border border-border bg-card">{cell('days-off', 'Days off')}</div>
        </section>
      </div>
    </div>
  )
}
