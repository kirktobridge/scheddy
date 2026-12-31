import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, ChevronLeft, ChevronRight, Star, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { busyOutsideWindow, dayTimeline, freeHours, type BusyInterval, type Slot, type WindowKey, type Windows } from '../lib/availability'
import { fmtDay, fmtTime } from '../lib/format'
import { onAccentColor } from '../lib/colorMix'
import { useMediaQuery } from '../hooks/useMediaQuery'
import type { DayKind } from '../lib/leave'
import { KIND_SHORT, KIND_TAG } from './dayKinds'
import { placePopover, type Placement } from '../lib/popoverPlacement'
import {
  DEFAULT_DAYLIGHT,
  daylightDayHoursColor,
  freeBackground,
  freeHoursColor,
  freeShadow,
  skyFrost,
  skyGradient,
  skySlice,
  type DaylightStops,
} from '../lib/freeFill'
import type { FreeFinish } from '../store/settings'

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
/** Top-pick star in a day's icon row (B-98): gold, like the mockup's `--star`. */
const PICK_COLOR = '#f59e0b'

interface Props {
  /** Top free-day picks (most-free), ordered by date: [yyyy-MM-dd, that day's slots]. */
  days: [string, Slot[]][]
  windows: Windows
  /** Combined merged busy (non-work ∪ work) for the mini bars. */
  busy: BusyInterval[]
  now: Date
  /** Last day with valid availability data — days past this aren't selectable. */
  maxDate: Date
  /** Earliest clock time ("HH:mm") shown on the bars. */
  dayStart: string
  /** When true, star the top free-day picks. */
  highlightPicks: boolean
  /** Currently selected day (yyyy-MM-dd); controlled by the parent. */
  selected?: string
  /** B-102: the day drawn as selected (the day card's day) when none is
   *  clicked. Visual only: keyboard focus still starts from `selected`/today. */
  outlined?: string
  /** Called when a day cell is clicked. */
  onSelectDay: (date: string) => void
  /** Free slots for any day — powers the desktop hover preview. Omit to disable. */
  slotsForDate?: (date: string) => Slot[]
  /**
   * Replaces the free-time hover preview for a day when it returns content
   * (B-46: a Getaway window's card stats). `undefined` keeps the usual preview.
   */
  hoverContent?: (date: string) => ReactNode | undefined
  /** Lit metric-overlay cells: yyyy-MM-dd → highlight color (blended if several metrics overlap). */
  overlay?: Map<string, string> | null
  /**
   * Extra highlight layers drawn on top of the metric overlay, each on its own
   * visual channel so they stack without clobbering: a background `tint`, an
   * inset `ring`, or a corner `marker` glyph.
   */
  layers?: OverlayLayer[]
  /** When set, shade the mutual-free time (free of this merged busy) on the bars. */
  overlapBusy?: BusyInterval[]
  /** Color for the mutual-free overlap shading. */
  overlapShadeColor?: string
  /** Limit the overlap shading to these dates (omit = all days). */
  overlapShadeDates?: Set<string>
  /**
   * B-114: layers drawn as shading on the free hours instead of an icon, lowest
   * priority first (a later shade covers an earlier one where hours meet). The
   * overlap shading always sits on top of these.
   */
  shades?: DayShade[]
  /** Month whose card is selected (drives the Metrics section). */
  selectedMonth: Date
  onSelectMonth: (month: Date) => void
  /** Content rendered at the top of the xl single-month card, above the days. */
  headerSlot?: ReactNode
  /**
   * Active query range (epoch ms). When set, active days outside it dim so the
   * queried span reads as the focus of the canvas. Omit for idle (no dimming).
   */
  queryRange?: { start: number; end: number } | null
  /** Opens the year-in-review (B-21); shows a "Year" control beside the month title. */
  onOpenYear?: () => void
  /**
   * B-113: selects today when the "Today" button in the month header is
   * clicked. Defaults to `onSelectDay`; FreePage passes a plain setter so the
   * button never moves a What if event.
   */
  onSelectToday?: (date: string) => void
  /**
   * Getaway windows (B-45): each is shaded and outlined as one block per week
   * row, bridging the gaps between cells. `strong` = the picked window.
   */
  windowBlocks?: WindowBlock[]
  /** Colour for `windowBlocks` (hex): the `getaway.window` token, green (B-93). */
  windowColor?: string
  /** Free-time tint for the Milky blocks (B-98): a hex colour, or '' for grey. */
  freeTint?: string
  /** Free-time finish (B-99, B-100): Milky (default), Glass or Daylight. */
  freeFinish?: FreeFinish
  /** Daylight's sky colours per theme (B-100). */
  daylightStops?: DaylightStops
}

export interface WindowBlock {
  /** First and last day, yyyy-MM-dd (inclusive). */
  start: string
  end: string
  strong?: boolean
  /**
   * Window days that get a tag, date → what the day costs: the PTO days of
   * every window (B-55), and every day of the picked one (B-90).
   */
  tags?: Record<string, DayKind>
}

/** B-132: the Today control, a small calendar page with today's date inside. */
function TodayIcon({ day }: { day: string }) {
  return (
    <svg
      aria-hidden="true"
      data-icon="today"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-6"
    >
      <path d="M8 2v4M16 2v4" />
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M3 9h18" />
      <text
        x="12"
        y="15.8"
        textAnchor="middle"
        dominantBaseline="central"
        fill="currentColor"
        stroke="none"
        fontSize="10"
        fontWeight="700"
        fontFamily="inherit"
      >
        {day}
      </text>
    </svg>
  )
}

/**
 * The tag on a window day (B-55, B-90): "PTO", "HOME", "HOL" or "WKD" on the
 * kind's hue. PTO tags keep `data-pto` (B-55 tests and screenshots find them by it).
 */
function DayTag({ date, kind }: { date: string; kind: DayKind }) {
  return (
    <span
      data-tag={kind}
      data-tag-day={date}
      data-pto={kind === 'leave' ? date : undefined}
      className={`absolute bottom-1 left-1.5 rounded px-1 text-[9px] font-semibold uppercase leading-tight tracking-wide ${KIND_TAG[kind]}`}
    >
      {KIND_SHORT[kind]}
    </span>
  )
}

/** A layer that shades its days' free hours (B-114). */
export interface DayShade {
  key: string
  dates: Set<string>
  color: string
  /** Only the free hours inside this window (e.g. 'evening'); omit = the whole day. */
  window?: WindowKey
  /** Spoken name, listed in the day's accessible name. */
  label?: string
}

/** One shading pass inside a day's free-time block: free of `busy`, in `color`. */
interface ShadePass {
  key: string
  busy: BusyInterval[]
  color: string
}

export interface OverlayLayer {
  key: string
  dates: Set<string>
  color: string
  /**
   * `hatch` stripes the cell (a tentative event on that day) and `strike` washes
   * it red with a diagonal rule (something the tentative event would cost); both
   * are what-if ghost styles (B-22). A hatched cell draws no strike (B-82).
   */
  style: 'tint' | 'ring' | 'marker' | 'hatch' | 'strike'
  /**
   * Line icon drawn in the day's icon row (B-98). Any layer with one shows as
   * that icon instead of its wash or ring (B-101), in layer order, at most three.
   */
  icon?: LucideIcon
  /** Spoken name, listed in the day's accessible name when its icon shows (B-101). */
  label?: string
  /**
   * Also draw on greyed next/previous-month days. Off by default: the metric
   * layers describe the month on screen, so only a direct answer (the query
   * ring) carries over the month edge (B-64).
   */
  spillover?: boolean
}

/** Vertical free/busy fill for a free day's cell: top = start of day, bottom = end. */
function DayFill({
  busy,
  windows,
  date,
  now,
  dayStart,
  shades,
  daylight,
}: {
  busy: BusyInterval[]
  windows: Windows
  date: string
  now: Date
  dayStart: string
  /** Drawn in order, so the last pass wins where hours meet (B-114). */
  shades: ShadePass[]
  /** B-100: cut each block out of the full-day sky instead of a rounded block. */
  daylight?: boolean
}) {
  const { segments, nowFrac } = dayTimeline(busy, windows, date, now, dayStart)
  return (
    <>
      {segments
        .filter((s) => s.kind === 'free')
        .map((s, i) => {
          const slice = daylight ? skySlice(s.startFrac, s.endFrac) : null
          return (
            <div
              key={i}
              data-free-block
              className={`milky-block absolute inset-x-0${slice ? '' : ' rounded-[5px]'}`}
              style={{
                top: `${s.startFrac * 100}%`,
                height: `${(s.endFrac - s.startFrac) * 100}%`,
                ...(slice ? { backgroundSize: slice.size, backgroundPosition: slice.position, backgroundRepeat: 'no-repeat' } : {}),
              }}
            />
          )
        })}
      {shades.flatMap((p) =>
        dayTimeline(p.busy, windows, date, now, dayStart)
          .segments.filter((s) => s.kind === 'free')
          .map((s, i) => (
            <div
              key={`${p.key}${i}`}
              data-overlap={p.key === 'overlap' || undefined}
              data-shade={p.key}
              className="absolute inset-x-0"
              style={{ top: `${s.startFrac * 100}%`, height: `${(s.endFrac - s.startFrac) * 100}%`, backgroundColor: p.color }}
            />
          )),
      )}
      {nowFrac > 0 && (
        <div data-passed className="absolute inset-x-0 top-0 bg-white/70 dark:bg-ash-800/70" style={{ height: `${nowFrac * 100}%` }} />
      )}
    </>
  )
}

/** Fixed-positioned popover anchored to a cell, portaled to body so the
 *  cell's overflow-hidden can't clip it. */
function HoverShell({ rect, className, children }: { rect: DOMRect; className: string; children: ReactNode }) {
  // B-66: measure the card after it renders, then place it so it never runs
  // off the bottom or right edge. Hidden until measured, so it never flashes
  // in the wrong spot.
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<Placement | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const { width, height } = el.getBoundingClientRect()
    const next = placePopover(rect, { width, height }, { width: window.innerWidth, height: window.innerHeight })
    setPos((p) => (p && p.top === next.top && p.left === next.left && p.above === next.above ? p : next))
  })
  return createPortal(
    <div
      ref={ref}
      aria-hidden
      data-hover-preview
      data-placement={pos ? (pos.above ? 'above' : 'below') : undefined}
      className={`pointer-events-none fixed z-50 w-max max-w-[18rem] rounded-lg px-3 py-2 text-xs shadow-lg ${className}`}
      style={pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, visibility: 'hidden' }}
    >
      {children}
    </div>,
    document.body,
  )
}

/** Lightweight free-time summary shown on cell hover (desktop). */
function HoverPreview({ date, slots, rect }: { date: string; slots: Slot[]; rect: DOMRect }) {
  const hours = freeHours(slots)
  const ranges = slots.slice(0, 2).map((s) => `${fmtTime(s.freeFrom)}–${fmtTime(s.freeTo)}`)
  return (
    <HoverShell rect={rect} className="border border-border bg-popover text-popover-foreground">
      <p className="font-semibold">{fmtDay(date)}</p>
      <p className="mt-0.5 font-medium">{slots.length === 0 ? 'Fully booked' : `${hours}h free`}</p>
      {ranges.length > 0 && <p className="mt-0.5 text-muted-foreground">{ranges.join('  ·  ')}</p>}
    </HoverShell>
  )
}

/**
 * Day-number pill looks (B-81). Every pill is opaque, so its text contrast
 * (≥ 4.5:1 in both themes, tests/dayNumber.test.ts) holds whatever is under
 * it: free/busy fill, overlay tint, window shade. Faded days (past days and
 * days outside the card's month, including Nov 29–30 and Jan 1–2 on a
 * December card) share one quiet look: normal weight, mid-grey text, on a pill
 * in the card's own colour, so on a bare past cell it reads as no pill at all.
 * Upcoming days of the month get a semibold, high-contrast pill.
 */
export const DAY_NUM = {
  // brand-500 is the accent itself, so a custom accent recolours the pill
  // and its on-accent text together (B-86).
  selected: 'bg-brand-500 font-semibold text-brand-950',
  today: 'bg-white font-bold text-brand-700 dark:bg-ash-900 dark:text-brand-300',
  upcoming: 'bg-white font-semibold text-ash-800 dark:bg-ash-900 dark:text-ash-100',
  faded: 'bg-white font-normal text-ash-500 dark:bg-ash-800 dark:text-ash-400',
} as const

/**
 * The day-number pill's look for `day` on `month`'s card. `onShade`: repeated
 * on top of a Getaway window piece (B-63), where a next-month day in the data
 * range reads as upcoming, so the window's days all match.
 */
export function dayNumberClass(
  day: Date,
  o: { selected?: string; month: Date; todayMs: number; maxMs: number; onShade?: boolean },
): string {
  const t = day.getTime()
  if (format(day, 'yyyy-MM-dd') === o.selected) return DAY_NUM.selected
  if (isToday(day)) return DAY_NUM.today
  if (!o.onShade && !isSameMonth(day, o.month)) return DAY_NUM.faded
  if (t >= o.todayMs && t <= o.maxMs) return DAY_NUM.upcoming
  return DAY_NUM.faded
}

export default function FreeCalendar({
  days,
  windows,
  busy,
  now,
  maxDate,
  dayStart,
  highlightPicks,
  selected,
  outlined,
  onSelectDay,
  slotsForDate,
  hoverContent,
  overlay,
  layers,
  overlapBusy,
  overlapShadeColor,
  overlapShadeDates,
  shades,
  selectedMonth,
  onSelectMonth,
  onOpenYear,
  onSelectToday,
  headerSlot,
  queryRange,
  windowBlocks,
  windowColor = '#6ee7b7',
  freeTint = '',
  freeFinish = 'milky',
  daylightStops = DEFAULT_DAYLIGHT,
}: Props) {
  /** The day drawn with the selection ring: the clicked day, else `outlined`. */
  const shownSel = selected ?? outlined
  // B-98/B-99: the free-time finish's per-theme values, picked by the theme class in index.css.
  // B-100: Daylight cuts free blocks out of one full-day sky and frosts busy
  // time; the tint doesn't apply (it is kept for when Milky or Glass is back).
  const milkyVars = useMemo(() => {
    if (freeFinish === 'daylight') {
      const vars: Record<string, string> = {}
      for (const t of ['light', 'dark'] as const) {
        const c = daylightStops[t]
        vars[`--milky-bg-${t}`] = skyGradient(c, t)
        vars[`--milky-shadow-${t}`] = 'none'
        vars[`--milky-fill-${t}`] = skyFrost(c)
        // B-124: each day's number sets its own colour (`hoursOnSky`).
      }
      return vars as CSSProperties
    }
    return {
      '--milky-bg-light': freeBackground(freeFinish, freeTint, 'light'),
      '--milky-bg-dark': freeBackground(freeFinish, freeTint, 'dark'),
      '--milky-shadow-light': freeShadow(freeFinish, 'light'),
      '--milky-shadow-dark': freeShadow(freeFinish, 'dark'),
      '--milky-hours-light': freeHoursColor(freeFinish, freeTint, 'light'),
      '--milky-hours-dark': freeHoursColor(freeFinish, freeTint, 'dark'),
    } as CSSProperties
  }, [freeTint, freeFinish, daylightStops])
  const daylight = freeFinish === 'daylight'
  // B-124: under Daylight the free-hours number is bare text in black, white or
  // theme text, picked per day for what is under it: the evening end of the
  // sky (free to the end of the day) or of its frost (busy at the end).
  const hoursOnSky = useMemo(() => {
    if (!daylight) return null
    const pick = (bottomFree: boolean) =>
      ({
        '--milky-hours-light': daylightDayHoursColor(daylightStops.light, 'light', bottomFree),
        '--milky-hours-dark': daylightDayHoursColor(daylightStops.dark, 'dark', bottomFree),
      }) as CSSProperties
    return { free: pick(true), busy: pick(false) }
  }, [daylight, daylightStops])
  const freeSet = useMemo(() => new Set(days.map(([d]) => d)), [days])
  const todayMs = startOfDay(now).getTime()
  const maxMs = maxDate.getTime()

  // Desktop-only hover preview: a lightweight popover anchored to the cell.
  const canHover = useMediaQuery('(min-width: 1280px) and (pointer: fine)')
  const [hover, setHover] = useState<{ date: string; rect: DOMRect } | null>(null)
  // Fixed-positioned popover goes stale on scroll — drop it.
  useEffect(() => {
    if (!hover) return
    const clear = () => setHover(null)
    window.addEventListener('scroll', clear, true)
    return () => window.removeEventListener('scroll', clear, true)
  }, [hover])

  const months = useMemo(() => {
    const first = startOfMonth(now)
    const last = startOfMonth(maxDate)
    const out: Date[] = []
    for (let m = first; m.getTime() <= last.getTime(); m = addMonths(m, 1)) out.push(m)
    return out
  }, [now, maxDate])
  // Months that have their own card — spillover days belonging to these are
  // hidden to avoid showing the same date on two cards.
  const monthKeys = useMemo(() => new Set(months.map((m) => format(m, 'yyyy-MM'))), [months])

  const nowMonth = startOfMonth(now)
  const maxMonth = startOfMonth(maxDate)
  // Single-month (xl) navigation operates on the lifted selectedMonth so the
  // viewed month also drives the Metrics section.
  const viewMonth = startOfMonth(selectedMonth)
  const prevMonth = addMonths(viewMonth, -1)
  const nextMonth = addMonths(viewMonth, 1)
  const prevDisabled = viewMonth.getTime() <= nowMonth.getTime()
  const nextDisabled = nextMonth.getTime() > maxMonth.getTime()

  // Wheel over the single-month (xl) card pages months instead of scrolling.
  // A short cooldown keeps one flick/notch from skipping several months.
  const wheelCardRef = useRef<HTMLDivElement>(null)
  const wheelLock = useRef(0)
  useEffect(() => {
    const el = wheelCardRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return // ignore horizontal scroll
      e.preventDefault()
      if (Date.now() - wheelLock.current < 350) return
      if (e.deltaY > 0 && !nextDisabled) {
        wheelLock.current = Date.now()
        onSelectMonth(nextMonth)
      } else if (e.deltaY < 0 && !prevDisabled) {
        wheelLock.current = Date.now()
        onSelectMonth(prevMonth)
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [nextDisabled, prevDisabled, nextMonth, prevMonth, onSelectMonth])

  // Keyboard navigation (single-month card): roving tabindex. One cell is in the
  // tab order — the keyboard-focused day if it's on the visible grid, else the
  // selected day, else today, else the 1st of the viewed month.
  const gridRef = useRef<HTMLDivElement>(null)
  const [focusDate, setFocusDate] = useState<string | null>(null)
  /** The day a key press is moving focus to, until it gets there. */
  const pendingFocus = useRef<string | null>(null)
  const viewGridStart = startOfWeek(viewMonth)
  const viewGridEnd = endOfWeek(endOfMonth(viewMonth))
  const onViewGrid = (d: string | undefined | null): d is string => {
    if (!d) return false
    const t = new Date(`${d}T00:00:00`).getTime()
    return t >= viewGridStart.getTime() && t <= viewGridEnd.getTime()
  }
  const todayStr = format(now, 'yyyy-MM-dd')
  const rovingDate = onViewGrid(focusDate)
    ? focusDate
    : onViewGrid(selected)
      ? selected
      : onViewGrid(todayStr)
        ? todayStr
        : format(viewMonth, 'yyyy-MM-dd')

  // Move DOM focus after a key moved the roving cell (possibly across a month
  // change, which re-renders the grid first). An earlier render's effect can still
  // run after the key press; it has the old rovingDate, so it must not count.
  useEffect(() => {
    if (!pendingFocus.current || pendingFocus.current !== rovingDate) return
    const el = gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${rovingDate}"]`)
    if (el) {
      pendingFocus.current = null
      el.focus()
    }
  })

  const onGridKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const from = new Date(`${rovingDate}T00:00:00`)
    let to: Date
    switch (e.key) {
      case 'ArrowLeft': to = addDays(from, -1); break
      case 'ArrowRight': to = addDays(from, 1); break
      case 'ArrowUp': to = addDays(from, -7); break
      case 'ArrowDown': to = addDays(from, 7); break
      case 'Home': to = startOfWeek(from); break
      case 'End': to = endOfWeek(from); break
      case 'PageUp': to = addMonths(from, -1); break
      case 'PageDown': to = addMonths(from, 1); break
      default: return
    }
    e.preventDefault()
    const toStr = format(to, 'yyyy-MM-dd')
    if (!onViewGrid(toStr) || e.key === 'PageUp' || e.key === 'PageDown') {
      // Leaving the visible grid pages the month — within the same bounds as
      // the ‹ › buttons; out-of-range moves are ignored.
      const toMonth = startOfMonth(to)
      if (toMonth.getTime() < nowMonth.getTime() || toMonth.getTime() > maxMonth.getTime()) return
      if (toMonth.getTime() !== viewMonth.getTime()) onSelectMonth(toMonth)
    }
    pendingFocus.current = toStr
    setFocusDate(toStr)
  }

  /** B-113: back to the current month, today selected and keyboard-focused. */
  const goToday = () => {
    if (viewMonth.getTime() !== nowMonth.getTime()) onSelectMonth(nowMonth)
    ;(onSelectToday ?? onSelectDay)(todayStr)
    pendingFocus.current = todayStr
    setFocusDate(todayStr)
  }

  /** One month's grid card. `blankSpillover` blanks adjacent-month days that have
   *  their own card (multi-month view); single view greys them instead. */
  const renderMonth = (month: Date, blankSpillover: boolean, fill = false) => {
    // Always show the whole month; past days render inactive (greyed, unselectable).
    const gridStart = startOfWeek(startOfMonth(month))
    const gridDays = eachDayOfInterval({ start: gridStart, end: endOfWeek(endOfMonth(month)) })
    const isBlank = (day: Date) => blankSpillover && !isSameMonth(day, month) && monthKeys.has(format(day, 'yyyy-MM'))
    // Getaway windows (B-45): one piece per window per week row, over the days it
    // covers on this card (blanked spillover days split it). Cells and pieces are
    // placed explicitly on the grid so a piece can span cells and their gaps.
    const pieces: { key: string; row: number; col: number; span: number; strong: boolean; dates: string[]; days: Date[]; tags: Record<string, DayKind> }[] = []
    if (windowBlocks?.length) {
      let cur: (typeof pieces)[number] | null = null
      let curBlock = -1
      gridDays.forEach((day, i) => {
        const d = format(day, 'yyyy-MM-dd')
        const b = isBlank(day) ? -1 : windowBlocks.findIndex((w) => d >= w.start && d <= w.end)
        const row = Math.floor(i / 7)
        if (b >= 0 && cur && b === curBlock && cur.row === row) {
          cur.span++
          cur.dates.push(d)
          cur.days.push(day)
          return
        }
        cur = null
        curBlock = b
        if (b < 0) return
        cur = { key: `${windowBlocks[b].start}-${row}`, row, col: i % 7, span: 1, strong: !!windowBlocks[b].strong, dates: [d], days: [day], tags: windowBlocks[b].tags ?? {} }
        pieces.push(cur)
      })
    }
    // B-83/B-111: a selected day under a window piece gets no box: the cell's
    // offset ring would poke out of the block, and picking a card selects its
    // window's first day, so a box there reads as a stray highlight.
    const underPiece = new Set(pieces.flatMap((p) => p.dates))
    /** The day-number pill's look. Shared by the cell and the window piece that
     *  repeats it on top of its shade (B-63). `onShade`: inside a window piece a
     *  next-month day reads at full strength, not faded, so Jan 1–2 stay legible. */
    const dayNumClass = (day: Date, onShade = false) =>
      dayNumberClass(day, { selected: shownSel, month, todayMs, maxMs, onShade })
    const place = (i: number) => ({ gridRow: Math.floor(i / 7) + 2, gridColumn: (i % 7) + 1 })
    // fill: stretch the grid to its container's height with the weekday header row
    // auto-sized and the week rows sharing the remaining height equally.
    return (
      <div
        ref={fill ? gridRef : undefined}
        onKeyDown={fill ? onGridKeyDown : undefined}
        style={milkyVars}
        data-free-finish={freeFinish}
        className={`grid grid-cols-7 gap-1${
          fill ? ' min-h-0 flex-1 [grid-auto-rows:1fr] [grid-template-rows:auto]' : ''
        }`}
      >
        {WEEKDAYS.map((d, i) => (
          <div key={d} style={{ gridRow: 1, gridColumn: i + 1 }} className="pb-1 text-center text-[10px] font-medium text-ash-400 dark:text-ash-500">
            {d}
          </div>
        ))}
        {gridDays.map((day, i) => {
          const dateStr = format(day, 'yyyy-MM-dd')
          const inMonth = isSameMonth(day, month)
          // Spillover day shown on its own month's card — blank it here.
          if (isBlank(day)) {
            return <div key={dateStr} style={place(i)} className={fill ? '' : 'h-12 xl:h-24'} />
          }
          // `active` = within the data range [today, maxDate]; drives the
          // availability fill, hover preview, and interactive background. Cells
          // outside it are still selectable, just without those affordances.
          const active = day.getTime() >= todayMs && day.getTime() <= maxMs
          // Query mode: days outside the active range recede so the queried span
          // reads as the canvas focus.
          const dimmed = !!queryRange && (day.getTime() < queryRange.start || day.getTime() > queryRange.end)
          const pick = freeSet.has(dateStr)
          const today = isToday(day)
          const isSel = dateStr === shownSel
          // The metric overlay and layers describe this card's month (the panel
          // only counts it), so greyed spillover days draw only trip highlights:
          // Getaway window pieces and PTO tags, plus layers flagged `spillover`
          // (the query ring), so a range crossing the edge shows whole (B-33, B-64).
          const overlayColor = inMonth ? overlay?.get(dateStr) : undefined
          const cellLayers = (layers ?? []).filter((l) => l.dates.has(dateStr) && (inMonth || l.spillover))

          // Each channel stacks independently: metric overlay + tint layers wash
          // the background; ring layers nest as inset borders; markers sit in the corner.
          const plain = cellLayers.filter((l) => !l.icon)
          const tints = [
            ...(overlayColor ? [overlayColor] : []),
            ...plain.filter((l) => l.style === 'tint').map((l) => l.color),
          ]
          const rings = [
            ...(overlayColor ? [overlayColor] : []),
            ...plain.filter((l) => l.style === 'ring').map((l) => l.color),
          ]
          const markers = cellLayers.filter((l) => l.icon)
          // B-98: top picks and marker layers are line icons in the day's top row.
          // B-101: every layer with an icon is drawn that way, in layer order; a
          // `picks` layer from the page replaces the built-in star.
          const ownStar = highlightPicks && pick && inMonth && !(layers ?? []).some((l) => l.key === 'picks')
          const icons: { key: string; Icon: LucideIcon; color: string; label?: string }[] = [
            ...(ownStar ? [{ key: 'pick', Icon: Star, color: PICK_COLOR, label: 'Top pick' }] : []),
            ...markers.map((l) => ({ key: l.key, Icon: l.icon!, color: l.color, label: l.label })),
          ]
          // B-114: shading layers on this day (the month's own days only, like
          // the other layers); the overlap goes on top of them.
          const dayShades = inMonth ? (shades ?? []).filter((sh) => sh.dates.has(dateStr)) : []
          const iconNames = [
            ...icons.flatMap((ic) => (ic.label ? [ic.label] : [])),
            ...dayShades.flatMap((sh) => (sh.label ? [sh.label] : [])),
          ]
          // The same number the hover preview and day card show (B-98).
          const hours = active && slotsForDate ? freeHours(slotsForDate(dateStr)) : 0
          // B-101: overlap is solid shading. The hours number sits at the bottom of
          // the day, so only when shared time runs to the end of the day is the
          // pink under it: then pick black or white text by contrast. Otherwise
          // the number sits on the finish and keeps the finish's colours.
          const dayOverlap = overlapShadeDates && !overlapShadeDates.has(dateStr) ? undefined : overlapBusy
          const passes: ShadePass[] = active
            ? [
                ...dayShades.map((sh) => ({
                  key: sh.key,
                  busy: sh.window ? busyOutsideWindow(busy, windows, sh.window, dateStr) : busy,
                  color: sh.color,
                })),
                ...(dayOverlap && overlapShadeColor ? [{ key: 'overlap', busy: dayOverlap, color: overlapShadeColor }] : []),
              ]
            : []
          // B-114: the topmost pass whose shading reaches the bottom of the day
          // is under the hours number (the overlap's rule from B-101).
          const bottomShade =
            hours > 0
              ? [...passes]
                  .reverse()
                  .find((p) => dayTimeline(p.busy, windows, dateStr, now, dayStart).segments.some((s) => s.kind === 'free' && s.endFrac >= 0.999))
              : undefined
          // B-124: on the sky, whether the number sits on free time or its frost.
          const onSky =
            hours > 0 && !bottomShade && hoursOnSky
              ? dayTimeline(busy, windows, dateStr, now, dayStart).segments.some((s) => s.kind === 'free' && s.endFrac >= 0.999)
                ? 'free'
                : 'busy'
              : undefined
          const hatches = cellLayers.filter((l) => l.style === 'hatch')
          // B-82: a hatched day (the what-if event's own day) skips the red strike,
          // whose wash would turn the grey stripes pink; the hatch already says it.
          const strikes = hatches.length ? [] : cellLayers.filter((l) => l.style === 'strike')
          const boxShadow = rings.map((c, i) => `inset 0 0 0 ${2 + i * 2}px ${c}`).join(', ')
          const highlighted = tints.length > 0 || rings.length > 0 || markers.length > 0 || hatches.length > 0 || strikes.length > 0

          return (
            <button
              key={dateStr}
              type="button"
              style={place(i)}
              aria-current={today ? 'date' : undefined}
              data-date={fill ? dateStr : undefined}
              tabIndex={fill ? (dateStr === rovingDate ? 0 : -1) : undefined}
              onClick={() => {
                if (fill) setFocusDate(dateStr)
                onSelectDay(dateStr)
              }}
              onPointerEnter={
                canHover && active && slotsForDate
                  ? (e) => {
                      if (e.pointerType !== 'touch') setHover({ date: dateStr, rect: e.currentTarget.getBoundingClientRect() })
                    }
                  : undefined
              }
              onPointerLeave={canHover ? () => setHover(null) : undefined}
              onPointerDown={canHover ? () => setHover(null) : undefined}
              className={`relative flex flex-col gap-1 border p-1 ${fill ? 'h-full min-h-12' : 'h-12 xl:h-24'} overflow-hidden rounded-lg text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-ash-900 dark:focus-visible:outline-white ${
                dimmed ? 'opacity-30 saturate-50' : ''
              } ${
                active ? 'border-ash-200 dark:border-ash-700' : 'border-transparent'
              } ${
                isSel && !underPiece.has(dateStr)
                  ? 'z-10 shadow-md ring-2 ring-brand-500 ring-offset-1 ring-offset-white dark:ring-offset-ash-800'
                  : active
                    ? 'hover:brightness-95 dark:hover:brightness-110'
                    : ''
              } ${highlighted ? 'z-20' : ''}`}
            >
              {/* B-98: the day number and its icons in a row above the free-time block. */}
              {/* At 1280px a day is ~55px inside its border and padding: a two-digit
                  number (~16px) + gap + three 10px icons with 1px gaps is ~50px. The
                  icons may shrink rather than be clipped if a cell is ever tighter. */}
              <span data-day-row className="relative z-30 flex h-4 min-w-0 shrink-0 items-center gap-0.5">
                <span data-day-num className={`shrink-0 rounded px-0.5 text-[10px] leading-tight ${dayNumClass(day)}`}>{format(day, 'd')}</span>
                {icons.length > 0 && (
                  <span data-day-icons className="ml-auto flex min-w-0 items-center gap-px">
                    {icons.slice(0, 3).map(({ key, Icon, color }) => (
                      <Icon key={key} aria-hidden data-day-icon={key} className="size-2.5 min-w-0" strokeWidth={2.5} style={{ color }} />
                    ))}
                    {icons.length > 3 && (
                      <span aria-hidden data-day-more className="text-[9px] font-medium leading-none tabular-nums text-ash-500 dark:text-ash-400">
                        +{icons.length - 3}
                      </span>
                    )}
                  </span>
                )}
                {iconNames.length > 0 && <span className="sr-only">, {iconNames.join(', ')}</span>}
              </span>
              {active && (
                <span data-day-fill className={`relative block min-h-0 flex-1 overflow-hidden rounded${daylight ? ' milky-fill' : ''}`}>
                  <DayFill
                    daylight={daylight}
                    busy={busy}
                    windows={windows}
                    date={dateStr}
                    now={now}
                    dayStart={dayStart}
                    shades={passes}
                  />
                  {hours > 0 && (
                    <span
                      data-free-hours
                      data-on-overlap={bottomShade?.key === 'overlap' || undefined}
                      data-on-shade={bottomShade?.key}
                      data-on-sky={onSky}
                      className="milky-hours absolute bottom-0 left-1 text-[11px] font-medium leading-[13px] tabular-nums"
                      style={bottomShade ? { color: onAccentColor(bottomShade.color) } : onSky && hoursOnSky ? hoursOnSky[onSky] : undefined}
                    >
                      {hours}h
                    </span>
                  )}
                </span>
              )}
              {/* Metric/layer tints wash over the availability fill, not under it. */}
              {tints.map((c, i) => (
                <div key={i} className="pointer-events-none absolute inset-0" style={{ backgroundColor: `${c}4d` }} />
              ))}
              {hatches.map((l) => (
                <div
                  key={l.key}
                  data-layer={l.key}
                  className="pointer-events-none absolute inset-0"
                  style={{ backgroundImage: `repeating-linear-gradient(135deg, ${l.color}99 0 3px, transparent 3px 8px)` }}
                />
              ))}
              {strikes.map((l) => (
                <div
                  key={l.key}
                  data-layer={l.key}
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundColor: `${l.color}33`,
                    backgroundImage: `linear-gradient(to top right, transparent calc(50% - 1px), ${l.color} calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1px))`,
                  }}
                />
              ))}
              {/* Rings sit on their own layer above the fills: an inset shadow on the
                  button itself is painted under the availability fill and vanishes
                  on fully free days. */}
              {boxShadow && (
                <div aria-hidden data-ring className="pointer-events-none absolute inset-0 rounded-lg" style={{ boxShadow }} />
              )}
            </button>
          )
        })}
        {pieces.map((p) => {
          // B-63: an opaque card-coloured base under the shade hides the cells'
          // gaps, borders and fills, so each week row's piece reads as one solid
          // block. The day numbers (and day tags) are repeated on top at full
          // strength, on the calendar's own columns (stretched back over the
          // border) so each lands exactly over its cell. The picked window is a
          // much deeper shade with a 3 px outline in the theme's strong colour;
          // the others keep a thin, faint outline.
          const bw = p.strong ? 3 : 1
          return (
            <div
              key={p.key}
              aria-hidden
              data-window-piece={p.dates.join(' ')}
              data-strong={p.strong ? 'true' : undefined}
              className={`pointer-events-none relative z-30 rounded-lg bg-card ${
                p.strong ? 'border-foreground' : ''
              }`}
              style={{
                gridRow: p.row + 2,
                gridColumn: `${p.col + 1} / span ${p.span}`,
                borderWidth: bw,
                borderStyle: 'solid',
                ...(p.strong ? {} : { borderColor: `${windowColor}80` }),
              }}
            >
              <div
                data-window-shade
                className="absolute inset-0 rounded-[inherit]"
                style={{ backgroundColor: `${windowColor}${p.strong ? '94' : '33'}` }}
              />
              <div className="absolute grid gap-1" style={{ inset: -bw, gridTemplateColumns: `repeat(${p.span}, minmax(0, 1fr))` }}>
                {p.days.map((day, k) => (
                  <div key={p.dates[k]} className="relative">
                    <span
                      data-piece-day={p.dates[k]}
                      className={`absolute left-[5px] top-[6px] shrink-0 rounded px-0.5 text-[10px] leading-tight ${dayNumClass(day, true)}`}
                    >
                      {format(day, 'd')}
                    </span>
                    {p.tags[p.dates[k]] && <DayTag date={p.dates[k]} kind={p.tags[p.dates[k]]} />}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div className="space-y-4 xl:flex xl:h-full xl:flex-col xl:space-y-0">
      {/* Below xl: existing multi-month compact grid. */}
      <div className="grid gap-4 md:grid-cols-2 xl:hidden">
        {months.map((month) => {
          const monthSelected = isSameMonth(month, selectedMonth)
          return (
            <div
              key={month.toISOString()}
              className={`break-inside-avoid rounded-2xl bg-white p-3 shadow-sm transition dark:bg-ash-800 dark:shadow-none ${
                monthSelected ? 'ring-2 ring-brand-500' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectMonth(month)}
                title="Show this month's metrics"
                className={`mb-2 w-full rounded-md px-1 py-0.5 text-left text-sm font-semibold transition ${
                  monthSelected
                    ? 'text-brand-700 dark:text-brand-300'
                    : 'text-ash-800 hover:text-brand-600 dark:text-ash-100 dark:hover:text-brand-400'
                }`}
              >
                {format(month, 'MMMM yyyy')}
                {monthSelected && <span className="ml-1.5 text-[10px] font-medium uppercase tracking-wide text-brand-600 dark:text-brand-400">metrics</span>}
              </button>
              {renderMonth(month, true)}
            </div>
          )
        })}
      </div>

      {/* xl and up: one month at a time with prev/next navigation. */}
      <Card
        ref={wheelCardRef}
        className="hidden break-inside-avoid gap-0 rounded-2xl p-3 xl:flex xl:min-h-0 xl:flex-1 xl:flex-col"
      >
        {headerSlot && (
          <div className="mb-3 border-b border-ash-200 pb-3 dark:border-ash-700">{headerSlot}</div>
        )}
        {/* B-132: the title alone on the left, lined up with the day numbers; the
            controls sit in the right corner so they stay put as the month name changes. */}
        <div className="mb-2 flex items-center gap-2">
          <h2 className="min-w-0 flex-1 whitespace-nowrap pl-[5px] text-2xl font-bold uppercase tracking-tight text-ash-800 dark:text-ash-100">
            {format(viewMonth, 'MMMM')}{' '}
            {onOpenYear ? (
              <button
                type="button"
                onClick={onOpenYear}
                aria-label={`${format(viewMonth, 'yyyy')}, year in review`}
                className="group relative inline-flex items-center gap-1 rounded-sm uppercase text-ash-500 outline-none transition-colors hover:text-brand-500 focus-visible:text-brand-500 focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:text-ash-400 dark:hover:text-brand-500"
              >
                {format(viewMonth, 'yyyy')}
                {/* B-133: a hover/focus-only cue that the year goes somewhere; its
                    space is kept while hidden so the title never shifts. */}
                <ArrowRight
                  aria-hidden="true"
                  data-year-arrow=""
                  className="size-4 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                  strokeWidth={2.5}
                />
                {/* The app's own tooltip (no browser `title` delay); aria-hidden
                    because the button's label already says it. The text is drawn
                    from data-label so the heading's text stays "December 2026". */}
                <span
                  aria-hidden="true"
                  data-year-tooltip=""
                  data-label="Year In Review"
                  className="pointer-events-none invisible absolute top-full left-0 z-20 mt-1 whitespace-nowrap rounded-md border bg-popover px-2 py-1 text-xs leading-4 font-normal normal-case tracking-normal text-popover-foreground shadow-md after:content-[attr(data-label)] group-hover:visible group-focus-visible:visible"
                />
              </button>
            ) : (
              <span className="text-ash-500 dark:text-ash-400">{format(viewMonth, 'yyyy')}</span>
            )}
          </h2>
          <div className="flex shrink-0 items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={goToday}
              aria-label="Back to today"
              title="Back to today"
              className="text-ash-600 dark:text-ash-300"
            >
              <TodayIcon day={todayStr.slice(8).replace(/^0/, '')} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onSelectMonth(prevMonth)}
              disabled={prevDisabled}
              aria-label="Previous month"
              title="Previous month"
              className="text-ash-600 disabled:opacity-30 dark:text-ash-300"
            >
              <ChevronLeft aria-hidden="true" className="size-5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onSelectMonth(nextMonth)}
              disabled={nextDisabled}
              aria-label="Next month"
              title="Next month"
              className="text-ash-600 disabled:opacity-30 dark:text-ash-300"
            >
              <ChevronRight aria-hidden="true" className="size-5" />
            </Button>
          </div>
        </div>
        {renderMonth(viewMonth, false, true)}
      </Card>

      {hover && slotsForDate && (() => {
        const custom = hoverContent?.(hover.date)
        return custom ? (
          <HoverShell
            rect={hover.rect}
            className="border border-ash-200 bg-white text-ash-800 dark:border-ash-700 dark:bg-ash-900 dark:text-ash-100"
          >
            {custom}
          </HoverShell>
        ) : (
          <HoverPreview date={hover.date} slots={slotsForDate(hover.date)} rect={hover.rect} />
        )
      })()}
    </div>
  )
}
