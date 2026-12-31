import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Plus, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import type { GCalendar } from '../../api/calendar'
import {
  addToBox,
  allDayOn,
  boxDifferences,
  calendarBoxes,
  canCopy,
  dropTargets,
  moveBetweenBoxes,
  partnerLabel,
  removeFromBox,
  stopUsingCalendar,
  toggleAllDay,
  toggleBlocking,
  isBothBox,
  toggleDayEvents,
  toggleDayOff,
  toggleHoliday,
  toggleHorizon,
  type CalendarBox,
} from '../../lib/calendarRoles'
import { BUILTIN_CALENDARS, isBuiltinCalendar } from '../../lib/builtinCalendars'
import { getColor } from '../../lib/designTokens'
import type { Settings } from '../../store/settings'
import { notifyUndo } from '../../lib/notify'
import { buildHash } from '../../lib/hashRoute'
import { SelectField } from '@/components/SelectField'
import { INPUT, PARTNER_HEADING, type Update } from './shared'

/** B-127: a tray's corners are its padding (p-1.5) rounder than a calendar's (rounded-md), so the curves run parallel. */
const TRAY = 'rounded-[calc(var(--radius-md)+0.375rem)]'
/** Row names, then two same-width columns; a wide tray's column gap (gap-x-5 = 2 × p-1.5 + gap-2) lines its calendars up with them. */
const GRID = 'grid grid-cols-[5.5rem_13rem_13rem] gap-2'
/**
 * A tray that can take what's in your hand. Light theme: accent is the page's own grey, so the
 * tray stays white (the others fade); dark theme: one step lighter than a tray.
 */
const LIT = 'bg-card dark:bg-accent'
/** B-125: the box under the cursor (or with the focus) that can take what's in your hand. */
const HOT = 'ring-2 ring-foreground/70'

/** B-125: the calendar following the cursor: where the pointer is, and where on the calendar it was grabbed. */
type Ghost = { x: number; y: number; dx: number; dy: number; w: number; h: number }
/** The calendar under a row or plus: the whole list row, or the card the plus sits on. */
const ghostSource = (el: HTMLElement): Element =>
  el.hasAttribute('data-calendar-row')
    ? (el.parentElement ?? el)
    : el.hasAttribute('data-plus')
      ? (el.parentElement?.querySelector('[data-card]') ?? el)
      : el
const ghostAt = (el: HTMLElement, x: number, y: number): Ghost => {
  const r = ghostSource(el).getBoundingClientRect()
  return { x, y, dx: x - r.left, dy: y - r.top, w: r.width, h: r.height }
}

/** What's in your hand: a calendar, and the box it was picked up from (none = the list). */
export type Held = { id: string; from?: CalendarBox; copy?: boolean }

/**
 * B-122: Settings → Calendars as a "Time-Blocking Calendars" grid. On the
 * left, the calendars in no box ("Not used"); on the right, You / partner /
 * Both × Working Hours / Social/Other, then "Holiday Calendars". Click a list
 * row to pick it up and a box to drop it, or drag a row or card; a card
 * dropped on the list leaves that box. Click a card for its switches. Every
 * drop is a settings patch from calendarRoles.ts, so no new setting is stored.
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
  // Which pop-up is open: `${box}:${id}`, or `list:${id}` for a "Not used" row.
  const [openKey, setOpenKey] = useState<string | null>(null)
  // B-125: the calendar under the cursor (none from the keyboard), the box under it, and the box with the focus.
  const [ghost, setGhost] = useState<Ghost | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [focusBox, setFocusBox] = useState<CalendarBox | null>(null)
  const heldRef = useRef(held)
  heldRef.current = held

  // Escape, or a click anywhere that isn't a box, a row, a card or a plus, puts it back.
  const holding = held !== null
  useEffect(() => {
    if (!holding) {
      // Dropped or put back: nothing stays at the cursor.
      setGhost(null)
      setHover(null)
      setFocusBox(null)
      return
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHeld(null)
    }
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element | null)?.closest?.('[data-box],[data-card],[data-plus],[data-calendar-row]')) setHeld(null)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('click', onClick)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('click', onClick)
    }
  }, [holding])

  // A new user: nothing blocks your own time yet. Only someone who opened the
  // page that way gets "See your free time" once something does.
  const newUser = settings.blockingCalendarIds.length === 0
  const [startedNew] = useState(newUser)
  const rel = settings.relationshipMode
  const partner = partnerLabel(settings)
  const all = [...calendars, ...BUILTIN_CALENDARS]
  const color = (cal: GCalendar) => cal.backgroundColor ?? getColor(settings, 'calendar.fallback')
  const inBox = (box: CalendarBox) => all.filter((c) => calendarBoxes(settings, c.id).includes(box))
  const q = query.trim().toLowerCase()
  const unused = all
    .filter((c) => calendarBoxes(settings, c.id).length === 0)
    .filter((c) => !q || c.summary.toLowerCase().includes(q))
  const targets = held
    ? held.copy
      ? dropTargets(settings, held.id, 'copy')
      : dropTargets(settings, held.id, 'move', held.from)
    : []

  const boxLabel: Record<CalendarBox, string> = {
    'you-work': 'You, Working Hours',
    'you-other': 'You, Social/Other',
    'partner-work': `${partner}, Working Hours`,
    'partner-other': `${partner}, Social/Other`,
    'both-work': 'Both, Working Hours',
    'both-other': 'Both, Social/Other',
    'days-off': 'Holiday Calendars',
  }

  /** Applies a grid change and toasts where the calendar is now, with Undo back to every switch as it was. */
  const place = (id: string, patch: Partial<Settings>) => {
    const keys = Object.keys(patch) as (keyof Settings)[]
    if (keys.length === 0) return
    const before = Object.fromEntries(keys.map((k) => [k, settings[k]])) as Partial<Settings>
    update(patch)
    const name = all.find((c) => c.id === id)?.summary ?? id
    const now = calendarBoxes({ ...settings, ...patch }, id).map((b) => boxLabel[b])
    notifyUndo(`${name}: ${now.length ? now.join(' and ') : 'Not used'}`, () => update(before))
  }

  const drop = (box: CalendarBox) => {
    if (!held) return
    // A box that can't take it: put it back, nothing changes.
    if (!targets.includes(box)) return setHeld(null)
    place(
      held.id,
      held.from && !held.copy ? moveBetweenBoxes(settings, held.id, held.from, box) : addToBox(settings, held.id, box),
    )
    setHeld(null)
  }
  const dropInList = () => {
    if (!held?.from || held.copy) return setHeld(null)
    place(held.id, removeFromBox(settings, held.id, held.from))
    setHeld(null)
  }
  /** Click to pick up (or put back). A mouse click (`detail` > 0) puts it under the cursor; Enter doesn't. */
  const pickUp = (next: Held, e?: React.MouseEvent<HTMLElement>) => {
    const same = held && held.id === next.id && held.from === next.from && !!held.copy === !!next.copy
    setHeld(same ? null : next)
    setGhost(!same && e && e.detail > 0 ? ghostAt(e.currentTarget, e.clientX, e.clientY) : null)
    setHover(null)
  }

  // Pointer drag: press on a card or row, move a few pixels → it's in your hand;
  // let go over a box (or the list) → dropped there. No drag package (plan).
  const press = useRef<{ held: Held; ghost: Ghost; moved: boolean } | null>(null)
  const swallowClick = useRef(false)
  const latest = useRef({ drop, dropInList })
  latest.current = { drop, dropInList }
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const p = press.current
      if (p && !p.moved) {
        if (Math.abs(e.clientX - p.ghost.x) + Math.abs(e.clientY - p.ghost.y) < 5) return
        p.moved = true
        heldRef.current = p.held
        setHeld(p.held)
        setGhost(p.ghost)
        setOpenKey(null)
      }
      if (!heldRef.current) return
      // The calendar follows the cursor; it doesn't catch the pointer, so the target is what's under it.
      setGhost((g) => (g ? { ...g, x: e.clientX, y: e.clientY } : g))
      setHover((e.target as Element | null)?.closest?.('[data-box]')?.getAttribute('data-box') ?? null)
    }
    const onUp = (e: PointerEvent) => {
      const p = press.current
      press.current = null
      if (!p?.moved) return
      // The click that follows this pointerup (if any) comes before the next
      // task; if it lands on no row/card/plus (say the grid itself), the flag
      // mustn't outlive it and eat the user's next real click.
      swallowClick.current = true
      setTimeout(() => {
        swallowClick.current = false
      }, 0)
      const target = (e.target as Element | null)?.closest?.('[data-box]')?.getAttribute('data-box')
      if (target === 'list') latest.current.dropInList()
      else if (target) latest.current.drop(target as CalendarBox)
      else setHeld(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [])
  const startPress = (next: Held) => (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return
    swallowClick.current = false
    press.current = { held: next, ghost: ghostAt(e.currentTarget, e.clientX, e.clientY), moved: false }
  }
  /** The box to highlight strongly: under the cursor, or (without a mouse) the one with the focus. */
  const hot = ghost ? hover : focusBox
  /** A click that ended a drag isn't also a click. */
  const clicked = () => {
    if (!swallowClick.current) return true
    swallowClick.current = false
    return false
  }

  const switchRow = (label: string, checked: boolean, toggle: () => void, disabled = false) => (
    <label key={label} className="flex items-center justify-between gap-3 border-t border-border py-2 text-sm text-foreground">
      {label}
      <Switch checked={checked} disabled={disabled} onCheckedChange={toggle} aria-label={label} />
    </label>
  )

  /** The pop-up's switches: the list ones always, the rest by box (plan, "The pop-up"). */
  const popUp = (cal: GCalendar) => {
    const id = cal.id
    const boxes = calendarBoxes(settings, id)
    const has = (ids: string[]) => ids.includes(id)
    const builtin = isBuiltinCalendar(id)
    const busy = boxes.some((b) => b !== 'days-off')
    return (
      <div role="group" aria-label={`${cal.summary} switches`}>
        <p className="flex items-center gap-2 pb-2 text-sm font-semibold text-foreground">
          <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color(cal) }} />
          <span className="truncate">{cal.summary}</span>
        </p>
        {!builtin && (
          <>
            {switchRow('List events in day card', has(settings.dayEventCalendarIds), () =>
              update(toggleDayEvents(settings, id)),
            )}
            {switchRow('Sets the horizon', has(settings.horizonCalendarIds), () => update(toggleHorizon(settings, id)))}
          </>
        )}
        {busy &&
          switchRow(
            'All-day events block time',
            allDayOn(settings, id),
            () => update(toggleAllDay(settings, id)),
            settings.blockAllDayEvents,
          )}
        {boxes.some(isBothBox) &&
          switchRow('Blocks your time', has(settings.blockingCalendarIds), () => update(toggleBlocking(settings, id)))}
        {boxes.includes('days-off') && (
          <>
            {switchRow('Holiday notes', has(settings.holidayCalendarIds), () => update(toggleHoliday(settings, id)))}
            {switchRow('Day off', has(settings.dayOffCalendarIds), () => update(toggleDayOff(settings, id)))}
          </>
        )}
        {boxes.length > 0 && (
          <Button
            variant="secondary"
            size="sm"
            className="mt-2 w-full"
            onClick={() => {
              place(id, stopUsingCalendar(settings, id))
              setOpenKey(null)
            }}
          >
            Stop using
          </Button>
        )}
      </div>
    )
  }

  const card = (cal: GCalendar, box: CalendarBox) => {
    const isHeld = held?.id === cal.id && held.from === box && !held.copy
    const key = `${box}:${cal.id}`
    // B-125: while it follows the cursor, its spot stays, faded; from the keyboard, it's ringed.
    const left = isHeld && ghost !== null
    // A ringed card shows only its ring: the plus would sit on top of it.
    const ringed = (isHeld && !left) || openKey === key
    const diffs = boxDifferences(settings, cal.id)
    const copyable = canCopy(settings, cal.id)
    const copyHeld = !!held?.copy && held.id === cal.id && held.from === box
    return (
      <div key={cal.id} className="group/card relative min-w-0">
      <Popover open={openKey === key} onOpenChange={(o) => setOpenKey(o ? key : null)}>
        <PopoverTrigger asChild>
          <button
            type="button"
            data-card={cal.id}
            aria-pressed={isHeld}
            tabIndex={held ? -1 : undefined}
            title={cal.summary}
            onPointerDown={startPress({ id: cal.id, from: box })}
            onClick={(e) => {
              e.stopPropagation()
              if (!clicked()) e.preventDefault()
            }}
            className={`flex h-8 w-full touch-none items-center gap-2 rounded-md bg-primary px-2.5 text-left text-sm text-primary-foreground shadow-xs select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none ${
              ringed ? 'ring-2 ring-ring ring-offset-2 ring-offset-card' : ''
            } ${left ? 'opacity-40' : ''}`}
          >
            <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color(cal) }} />
            <span className="min-w-0 flex-1 truncate">{cal.summary}</span>
            {diffs.length > 0 && (
              <span data-differences title={diffs.join('\n')} className="shrink-0">
                <SlidersHorizontal aria-label={diffs.join(', ')} className="size-3.5" />
              </span>
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent side="bottom" align="start" className="w-72 p-3" onClick={(e) => e.stopPropagation()}>
          {popUp(cal)}
        </PopoverContent>
      </Popover>
        {copyable && !ringed && !left && (
          // The plus: a copy in your hand, the original stays. Badge on the top right corner.
          <button
            type="button"
            data-plus={cal.id}
            // While something is in your hand, Tab only goes through the boxes that can take it.
            tabIndex={held && !copyHeld ? -1 : undefined}
            aria-label={`Also put ${cal.summary} in another box`}
            onPointerDown={startPress({ id: cal.id, from: box, copy: true })}
            onClick={(e) => {
              e.stopPropagation()
              if (clicked()) pickUp({ id: cal.id, from: box, copy: true }, e)
            }}
            data-covered={(copyHeld && ghost !== null) || undefined}
            className={`absolute -top-2 -right-2 flex size-5 touch-none items-center justify-center rounded-full border border-border bg-popover text-popover-foreground shadow-xs focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none ${
              // B-125: the copy following the cursor starts on top of the plus, so the plus hides
              // (still there to click and put it back) instead of peeking out from under it.
              copyHeld && ghost
                ? 'opacity-0'
                : copyHeld
                  ? 'opacity-100'
                  : 'opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100'
            }`}
          >
            <Plus aria-hidden className="size-3" />
          </button>
        )}
      </div>
    )
  }

  /**
   * B-127: a box is a rounded tray of its own, filled by same-size calendars with
   * the same gap all round. Empty spots are faint dashed outlines: two lines at
   * least in a person's box, one line (two spots) in the wide holiday box.
   */
  const tray = (box: CalendarBox, label: string) => {
    const lit = held !== null && targets.includes(box)
    const isHot = lit && hot === box
    const faded =
      (held !== null && !lit && held.from !== box) || (newUser && held === null && !box.startsWith('you-'))
    const wide = box === 'days-off'
    const cals = inBox(box)
    const spots = wide ? Math.max(2, cals.length + (cals.length % 2)) : Math.max(2, cals.length)
    return (
      <div
        role="group"
        aria-label={label}
        data-box={box}
        data-lit={lit || undefined}
        data-hot={isHot || undefined}
        onClick={() => drop(box)}
        className={`grid content-start gap-1.5 p-1.5 transition-opacity ${TRAY} ${
          wide ? 'col-span-2 grid-cols-2 gap-x-5' : ''
        } ${lit ? `cursor-pointer ${LIT}` : 'bg-card'} ${isHot ? HOT : ''} ${faded ? 'opacity-60' : ''}`}
      >
        {cals.map((c) => card(c, box))}
        {Array.from({ length: spots - cals.length }, (_, i) => (
          <div key={`spot-${i}`} aria-hidden data-spot className="h-8 rounded-md border border-dashed border-foreground/15" />
        ))}
        {lit && (
          <button
            type="button"
            aria-label={`Drop in ${label}`}
            onFocus={() => setFocusBox(box)}
            onBlur={() => setFocusBox((f) => (f === box ? null : f))}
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
    <div className={`flex items-center text-sm font-medium ${partnerRow ? PARTNER_HEADING : 'text-foreground'}`}>
      {text}
    </div>
  )

  const listLit = !!held?.from && !held.copy
  const ghostCal = held && ghost ? all.find((c) => c.id === held.id) : undefined

  return (
    <div className="grid grid-cols-[13rem_auto] items-start justify-start gap-6" data-testid="calendar-grid">
      <section aria-labelledby="cal-unused" className="space-y-3">
        <h2 id="cal-unused" className="text-sm font-semibold text-foreground">
          {newUser ? 'Your calendars' : 'Not used'}
        </h2>
        <div
          data-box="list"
          data-hot={(listLit && hot === 'list') || undefined}
          onClick={dropInList}
          className={`p-1.5 ${TRAY} ${listLit ? `cursor-pointer ${LIT}` : 'bg-card'} ${listLit && hot === 'list' ? HOT : ''}`}
        >
          <div className="pb-1.5">
            <Input
              type="text"
              aria-label="Search calendars"
              value={query}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="h-8 border-0 bg-transparent px-2 text-sm shadow-none dark:bg-transparent"
            />
          </div>
          <ul className="flex max-h-[26rem] flex-col gap-1.5 overflow-y-auto" data-testid="unused-list">
            {unused.length === 0 && (
              <li data-testid="unused-empty" className="flex h-8 items-center px-2.5 text-sm text-muted-foreground">
                {q ? 'No match' : 'None'}
              </li>
            )}
            {unused.map((c) => {
              const isHeld = held?.id === c.id && held.from === undefined
              const left = isHeld && ghost !== null
              const key = `list:${c.id}`
              const anyOn = settings.dayEventCalendarIds.includes(c.id) || settings.horizonCalendarIds.includes(c.id)
              return (
                <li
                  key={c.id}
                  className={`group/row flex h-8 shrink-0 items-center rounded-md ${
                    isHeld && !left ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground'
                  } ${left ? 'opacity-40' : ''}`}
                >
                  <button
                    type="button"
                    data-calendar-row={c.id}
                    aria-pressed={isHeld}
                    tabIndex={held && !isHeld ? -1 : undefined}
                    title={c.summary}
                    onPointerDown={startPress({ id: c.id })}
                    onClick={(e) => {
                      e.stopPropagation()
                      if (clicked()) pickUp({ id: c.id }, e)
                    }}
                    className="flex h-full min-w-0 flex-1 touch-none items-center gap-2 rounded-md px-2.5 text-left text-sm select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color(c) }} />
                    <span className="min-w-0 flex-1 truncate">{c.summary}</span>
                  </button>
                  {!isBuiltinCalendar(c.id) && (
                    <Popover open={openKey === key} onOpenChange={(o) => setOpenKey(o ? key : null)}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`${c.summary} switches`}
                          tabIndex={held ? -1 : undefined}
                          onClick={(e) => e.stopPropagation()}
                          className={`size-7 shrink-0 ${isHeld && !left ? 'text-primary-foreground' : 'text-muted-foreground'} ${
                            anyOn || openKey === key
                              ? ''
                              : 'opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100'
                          }`}
                        >
                          <SlidersHorizontal className="size-3.5" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent side="right" align="start" className="w-72 p-3" onClick={(e) => e.stopPropagation()}>
                        {popUp(c)}
                      </PopoverContent>
                    </Popover>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <div className="w-fit min-w-0 space-y-6">
        <section aria-labelledby="cal-busy" className="space-y-3">
          {/* B-137: the heading sits in the boxes' column, so it starts where the table does. */}
          <div className={GRID}>
            <div data-heading-row className="col-span-2 col-start-2 flex items-center justify-between gap-3">
              <h2 id="cal-busy" className="text-sm font-semibold text-foreground">
                Time-Blocking Calendars
              </h2>
              {startedNew && !newUser && (
                <Button size="sm" onClick={() => (window.location.hash = buildHash('free'))}>
                  See your free time
                </Button>
              )}
            </div>
          </div>
          <div className={GRID}>
            <div />
            <div className="px-1.5 text-sm text-muted-foreground">Working Hours</div>
            <div className="px-1.5 text-sm text-muted-foreground">Social/Other</div>
            {rowHead('You')}
            {tray('you-work', boxLabel['you-work'])}
            {tray('you-other', boxLabel['you-other'])}
            {newUser && (
              <p data-testid="new-user-line" className="col-span-2 col-start-2 px-1.5 text-sm text-foreground">
                Drag in the calendars that make you busy
              </p>
            )}
            {rel && (
              <>
                {rowHead(partner, true)}
                {tray('partner-work', boxLabel['partner-work'])}
                {tray('partner-other', boxLabel['partner-other'])}
                {rowHead('Both', true)}
                {tray('both-work', boxLabel['both-work'])}
                {tray('both-other', boxLabel['both-other'])}
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="cal-off" className="space-y-3">
          <div className={GRID}>
            <h2 id="cal-off" data-heading-row className="col-span-2 col-start-2 text-sm font-semibold text-foreground">
              Holiday Calendars
            </h2>
          </div>
          <div className={GRID}>
            <div />
            {tray('days-off', boxLabel['days-off'])}
          </div>
        </section>
      </div>

      <HoldsStrip calendars={calendars} settings={settings} update={update} />
      {ghostCal &&
        ghost &&
        createPortal(
          // B-125: the calendar in your hand, held where it was grabbed. Outside the grid so nothing clips it;
          // it never catches the pointer, so the box under it is still found.
          <div
            aria-hidden
            data-testid="drag-ghost"
            className="pointer-events-none fixed z-50 flex items-center gap-2 rounded-md bg-primary px-2.5 text-sm text-primary-foreground shadow-lg select-none"
            style={{ left: ghost.x - ghost.dx, top: ghost.y - ghost.dy, width: ghost.w, height: ghost.h }}
          >
            <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color(ghostCal) }} />
            <span className="min-w-0 flex-1 truncate">{ghostCal.summary}</span>
          </div>,
          document.body,
        )}
    </div>
  )
}

/** Holds (B-07) in one strip under the grid: which calendar they go to, and their title. */
export function HoldsStrip({
  calendars,
  settings,
  update,
}: {
  calendars: GCalendar[]
  settings: Settings
  update: Update
}) {
  // Quick-block holds go to a calendar you can write to.
  const writable = calendars.filter((c) => c.accessRole === 'owner' || c.accessRole === 'writer')
  const fallback = settings.blockingCalendarIds.find((id) => writable.some((c) => c.id === id)) ?? writable[0]?.id ?? ''
  return (
    <section
      aria-labelledby="cal-holds"
      data-testid="holds-strip"
      className="col-span-2 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-border bg-card px-4 py-2.5"
    >
      <h2 id="cal-holds" className="text-sm font-semibold text-foreground">
        Holds
      </h2>
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        Add to
        <SelectField
          value={settings.holdTargetCalendarId || fallback}
          onValueChange={(v) => update({ holdTargetCalendarId: v })}
          className={`w-48 truncate px-2 py-1 ${INPUT}`}
        >
          {writable.length === 0 && <option value="">(no writable calendars)</option>}
          {writable.map((c) => (
            <option key={c.id} value={c.id}>
              {c.summary}
            </option>
          ))}
        </SelectField>
      </label>
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        Title
        <Input
          type="text"
          value={settings.holdEventTitle}
          onChange={(e) => update({ holdEventTitle: e.target.value })}
          placeholder="Hold"
          className={`h-8 w-40 px-2 py-1 text-sm ${INPUT}`}
        />
      </label>
    </section>
  )
}
