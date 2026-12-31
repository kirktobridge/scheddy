import { Bed, CalendarDays, CalendarPlus, Handshake, Moon, PartyPopper, TriangleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SelectField } from '@/components/SelectField'
import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { dayTimeline, daySpan, freeGaps, mergeIntervals, type BusyInterval, type Slot, type WindowKey, type Windows } from '../lib/availability'
import { summarizeDay } from '../lib/annotate'
import { eventStart, fmtDay, fmtTime } from '../lib/format'
import { conflicts, holdWindow, initialWindow, moveWindow, resizeWindow, type Win } from '../lib/planWindow'
import type { GEvent } from '../api/calendar'
import { ShareToggle, type DayInfo, type ShareControl, type SlotInfo } from './SlotList'
import ActionButton from './ActionButton'
import { notifyError } from '../lib/notify'

interface Props {
  date: string
  /** That day's free slots (already capped/adjusted by the page). */
  slots: Slot[]
  windows: Windows
  /** Combined merged busy (non-work ∪ work) for the bar. */
  busy: BusyInterval[]
  now: Date
  /** Earliest clock time ("HH:mm") shown on the bar. */
  dayStart: string
  /** Full ordered set of window names — for the "free all day" check. */
  windowOrder: WindowKey[]
  dayInfo: (date: string) => DayInfo
  slotInfo: (slot: Slot) => SlotInfo
  /** When set, shade the mutual-free time (free of this merged busy) on the bar. */
  overlapBusy?: BusyInterval[]
  /** Color for the mutual-free overlap shading + relationship accents. */
  overlapShadeColor?: string
  /** Partner's merged busy — renders a second "who's free" lane (relationship mode). */
  partnerBusy?: BusyInterval[]
  /** Partner's display name for the lane label. */
  partnerName?: string
  /** Free-time tint (B-99): colours the "You" free time, or '' for the default. */
  freeTint?: string
  /**
   * Daylight (B-100): the day's sky, left to right, as a CSS gradient. Each
   * "You" free stretch shows its own part of it.
   */
  freeSky?: string
  /** Reason chips when this day is a date candidate. */
  reasons?: string[]
  /** That day's events for the schedule list; undefined hides the schedule entirely. */
  events?: GEvent[]
  /** calendarId → color for the schedule row dots. */
  calendarColors?: Map<string, string | undefined>
  /** Book a date in this day's longest mutual-free window (relationship mode). */
  onPlanDate?: (start: Date, end: Date) => Promise<void> | void
  /** Minimum date length (hours) used to size the proposed booking. */
  dateMinHours?: number
  /** When set, each free slot gets a share-basket toggle (B-18). */
  share?: ShareControl
  /** Quick-block (B-07): write a hold event over part of a free slot. Works in solo mode too. */
  onHold?: (start: Date, end: Date, title: string, calendarId: string) => Promise<void> | void
  /** Writable calendars the hold can go to, and the pre-selected defaults. */
  holdTargets?: { id: string; summary: string }[]
  holdDefaults?: { title: string; calendarId: string }
  /** Open the what-if preview (B-22) on this day. */
  onWhatIf?: () => void
}

const HALF_HOUR = 30 * 60 * 1000

function Chip({
  icon,
  tone = 'default',
  title,
  children,
}: {
  /** A short glyph ("●") or a lucide icon; never an emoji (B-110). */
  icon: ReactNode
  tone?: 'default' | 'warn'
  title?: string
  children: ReactNode
}) {
  const tones = {
    default: 'bg-ash-100 text-ash-600 dark:bg-ash-700/60 dark:text-ash-300',
    warn: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  }
  return (
    <Badge variant="secondary" title={title} className={`rounded-full text-[11px] ${tones[tone]}`}>
      <span aria-hidden className="inline-flex items-center">{icon}</span>
      {children}
    </Badge>
  )
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-ash-400 dark:text-ash-500">{children}</p>
  )
}

/** B-100: one stretch of the day card's free lane, cut out of the whole day's sky. */
function skyLane(sky: string, startFrac: number, endFrac: number) {
  const w = Math.max(endFrac - startFrac, 1e-6)
  const at = w >= 1 ? 0 : (startFrac / (1 - w)) * 100
  return {
    '--sky': sky,
    backgroundImage: 'var(--sky)',
    backgroundSize: `${(100 / w).toFixed(2)}% 100%`,
    backgroundPosition: `${at.toFixed(2)}% 0`,
    backgroundRepeat: 'no-repeat',
  } as CSSProperties
}

/**
 * B-135: the part of today already gone. A light wash mutes it, so the free and
 * busy stretches and ticks stay readable underneath, and a thin line marks now.
 */
function Elapsed({ nowFrac }: { nowFrac: number }) {
  return (
    <>
      <div
        data-elapsed
        className="pointer-events-none absolute inset-y-0 left-0 bg-white/45 dark:bg-black/35"
        style={{ width: `${nowFrac * 100}%` }}
      />
      {nowFrac < 1 && (
        <div
          data-now-marker
          className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ash-900 dark:bg-white"
          style={{ left: `${nowFrac * 100}%` }}
        />
      )}
    </>
  )
}

export default function DayTimelineCard({ date, slots, windows, busy, now, dayStart, windowOrder, dayInfo, slotInfo, overlapBusy, overlapShadeColor, partnerBusy, partnerName, freeTint = '', freeSky, reasons, events, calendarColors, onPlanDate, dateMinHours, share, onHold, holdTargets, holdDefaults, onWhatIf }: Props) {
  const info = dayInfo(date)
  const { segments, nowFrac, ticks } = dayTimeline(busy, windows, date, now, dayStart)
  const overlapSegments = overlapBusy ? dayTimeline(overlapBusy, windows, date, now, dayStart).segments : []

  const summary = summarizeDay(slots, windowOrder)
  const allDay = summary === 'free all day'
  const ranges = slots.map((s) => `${fmtTime(s.freeFrom)}–${fmtTime(s.freeTo)}`)
  const afterWork = slots.some((s) => s.freeAfterWork)
  const warning = slots.map((s) => slotInfo(s).warning).find(Boolean)

  // Relationship insight: partner lane + the times you're both free.
  const partnerSegments = partnerBusy ? dayTimeline(partnerBusy, windows, date, now, dayStart).segments : []
  const span = daySpan(windows, date, dayStart)
  const mutualGaps =
    span && partnerBusy
      ? freeGaps(mergeIntervals([...busy, ...partnerBusy]), span.start, span.end).filter(
          (g) => g.end.getTime() - g.start.getTime() >= HALF_HOUR,
        )
      : []
  const fmtDur = (ms: number) => `${Math.round((ms / 3_600_000) * 10) / 10}h`

  const freeTotal = slots.reduce((ms, s) => ms + (s.freeTo.getTime() - s.freeFrom.getTime()), 0)
  const mutualTotal = mutualGaps.reduce((ms, g) => ms + (g.end.getTime() - g.start.getTime()), 0)
  const mutualRanges = mutualGaps.map((g) => `${fmtTime(g.start)}–${fmtTime(g.end)}`).join('  ·  ')
  // Short chip label + full detail (tooltip) for the next-day warning.
  const warnLabel = warning?.startsWith('next day:') ? 'next day busy' : warning ? 'early start tomorrow' : undefined
  // Together chip already conveys mutual time, so drop any "together" reason.
  const factReasons = (reasons ?? []).filter((r) => !/together/i.test(r))
  // Route the remaining reasons by concern. Wording is generated in
  // FreePage.tsx (~L354) — keep these predicates in sync with it.
  const weekendReason = factReasons.find((r) => /weekend/i.test(r))
  const partnerOffReason = factReasons.find((r) => /\boff\b/i.test(r))
  const opennessReasons = factReasons.filter((r) => r !== weekendReason && r !== partnerOffReason)

  // Holiday: a full banner when the day *is* the holiday; a small inline tag for
  // near-holiday phrasing ("day before X", "3 days after X").
  const isNearHoliday = info.note ? /\b(before|after)\b/.test(info.note) : false
  const holidayBanner = info.note && !isNearHoliday ? info.note : undefined
  const holidayTag = info.note && isNearHoliday ? info.note : undefined

  // Booking: a draggable/resizable window over the bars (relationship mode).
  const canPlan = !!onPlanDate && !!span
  const unionBusy = mergeIntervals([...busy, ...(partnerBusy ?? [])])
  const barsRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ mode: 'move' | 'start' | 'end'; startX: number; orig: Win } | null>(null)
  const [win, setWin] = useState<Win | null>(null)
  // One draggable window serves both writes: a date (mutual time, pink) or a
  // quick-block hold over your own free time (B-07, emerald).
  const [mode, setMode] = useState<'date' | 'hold'>('date')
  const [holdTitle, setHoldTitle] = useState(holdDefaults?.title ?? 'Hold')
  // '' = follow the page default, which can arrive after mount (calendar list loads async).
  const [holdCalPick, setHoldCal] = useState('')
  const holdCal = holdCalPick || holdDefaults?.calendarId || ''
  const [booking, setBooking] = useState(false)

  const spanStart = span ? span.start.getTime() : 0
  const spanLen = span ? span.end.getTime() - spanStart : 1
  const frac = (ms: number) => Math.min(1, Math.max(0, (ms - spanStart) / spanLen))
  const pxToMs = (clientX: number) => {
    const r = barsRef.current?.getBoundingClientRect()
    if (!r || r.width === 0) return spanStart
    return spanStart + Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * spanLen
  }

  const openPlanner = () => {
    if (!span) return
    setMode('date')
    setWin(initialWindow(mutualGaps, span, (dateMinHours ?? 3) * 3_600_000))
  }
  const canHold = !!onHold && !!span
  const openHold = (slot: Slot) => {
    if (!span) return
    setMode('hold')
    setWin(holdWindow(slot.freeFrom, slot.freeTo, span))
  }
  const startDrag = (mode: 'move' | 'start' | 'end') => (e: ReactPointerEvent) => {
    if (!win) return
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { mode, startX: e.clientX, orig: win }
  }
  const onDragMove = (e: ReactPointerEvent) => {
    const d = dragRef.current
    if (!d || !span) return
    if (d.mode === 'move') setWin(moveWindow(d.orig, pxToMs(e.clientX) - pxToMs(d.startX), span))
    else setWin(resizeWindow(d.orig, d.mode, pxToMs(e.clientX), span))
  }
  const endDrag = (e: ReactPointerEvent) => {
    dragRef.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
  }
  const book = async () => {
    if (!win) return
    if (mode === 'date' && !onPlanDate) return
    if (mode === 'hold' && (!onHold || !holdCal)) return
    setBooking(true)
    try {
      if (mode === 'hold') await onHold!(win.start, win.end, holdTitle.trim() || 'Hold', holdCal)
      else await onPlanDate!(win.start, win.end)
      setWin(null)
    } catch (err) {
      // B-96: a failed booking is an error message that stays until closed.
      notifyError(err instanceof Error ? err.message : String(err))
    } finally {
      setBooking(false)
    }
  }
  // A hold only protects your own time, so only your busy counts as a conflict.
  const winConflicts = win ? conflicts(win, mode === 'hold' ? busy : unionBusy) : []
  const winTone =
    mode === 'hold'
      ? { box: 'border-brand-400 bg-brand-400/20', handle: 'bg-brand-400' }
      : { box: 'border-pink-500 bg-pink-500/20', handle: 'bg-pink-500' }
  const dragHandlers = { onPointerMove: onDragMove, onPointerUp: endDrag, onPointerCancel: endDrag }

  return (
    <div className="break-inside-avoid rounded-2xl bg-white p-4 shadow-sm dark:bg-ash-800 dark:shadow-none">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base font-semibold text-ash-800 dark:text-ash-100">{fmtDay(date)}</p>
          {(info.label || weekendReason || holidayTag) && (
            <p className="text-xs text-ash-500 dark:text-ash-400">
              {info.label && <span className="capitalize">{info.label}</span>}
              {weekendReason && <span>{info.label ? ' · ' : ''}Weekend</span>}
              {holidayTag && (
                <span className="text-violet-500 dark:text-violet-300">
                  {info.label || weekendReason ? ' · ' : ''}
                  <PartyPopper aria-hidden data-icon="holiday" className="inline size-3 align-[-2px]" /> {holidayTag}
                </span>
              )}
            </p>
          )}
        </div>
        {(canPlan || onWhatIf) && !win && (
          <div className="flex shrink-0 gap-1.5">
            {onWhatIf && (
              <ActionButton variant="ghost" onClick={onWhatIf}>
                What if…
              </ActionButton>
            )}
            {canPlan && (
              <ActionButton variant="accent" onClick={openPlanner}>
                Plan date
              </ActionButton>
            )}
          </div>
        )}
      </div>

      {holidayBanner && (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-violet-100 px-3 py-2 text-sm font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
          <PartyPopper aria-hidden data-icon="holiday" className="size-4 shrink-0" />
          <span className="min-w-0 truncate">{holidayBanner}</span>
        </div>
      )}

      <div className="mt-4">
        {partnerBusy && (
          <p className="mb-0.5 text-[10px] font-medium uppercase tracking-wide text-ash-400 dark:text-ash-500">You</p>
        )}
        <div ref={barsRef} className="relative">
        <div className="relative h-3 overflow-hidden rounded-full bg-ash-200 dark:bg-ash-700">
          {segments
            .filter((s) => s.kind === 'free')
            .map((s, i) => (
              <div
                key={i}
                data-you-free
                className="absolute inset-y-0 bg-brand-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),inset_0_-2px_3px_rgba(0,0,0,0.25)]"
                style={{
                  left: `${s.startFrac * 100}%`,
                  width: `${(s.endFrac - s.startFrac) * 100}%`,
                  // B-99: the free-time tint colours "You", never the buttons.
                  ...(freeTint ? { backgroundColor: freeTint } : {}),
                  ...(freeSky ? skyLane(freeSky, s.startFrac, s.endFrac) : {}),
                }}
              />
            ))}
          {overlapShadeColor &&
            overlapSegments
              .filter((s) => s.kind === 'free')
              .map((s, i) => (
                <div
                  key={`o${i}`}
                  className="absolute inset-y-0"
                  style={{ left: `${s.startFrac * 100}%`, width: `${(s.endFrac - s.startFrac) * 100}%`, backgroundColor: overlapShadeColor }}
                />
              ))}
          {ticks.slice(1, -1).map((t, i) => (
            <div
              key={i}
              className="absolute inset-y-0 w-px bg-white/70 dark:bg-ash-900/60"
              style={{ left: `${t.frac * 100}%` }}
            />
          ))}
          {nowFrac > 0 && <Elapsed nowFrac={nowFrac} />}
        </div>
        {partnerBusy && (
          <div className="mt-2">
            <p className="mb-0.5 text-[10px] font-medium uppercase tracking-wide text-ash-400 dark:text-ash-500">
              {partnerName || 'Partner'}
            </p>
            <div className="relative h-3 overflow-hidden rounded-full bg-ash-200 dark:bg-ash-700">
              {partnerSegments
                .filter((s) => s.kind === 'free')
                .map((s, i) => (
                  <div
                    key={i}
                    className="absolute inset-y-0 bg-indigo-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),inset_0_-2px_3px_rgba(0,0,0,0.25)]"
                    style={{ left: `${s.startFrac * 100}%`, width: `${(s.endFrac - s.startFrac) * 100}%` }}
                  />
                ))}
              {ticks.slice(1, -1).map((t, i) => (
                <div
                  key={`t${i}`}
                  className="absolute inset-y-0 w-px bg-white/70 dark:bg-ash-900/60"
                  style={{ left: `${t.frac * 100}%` }}
                />
              ))}
              {nowFrac > 0 && <Elapsed nowFrac={nowFrac} />}
            </div>
          </div>
        )}
        {win && span && (
          <>
            {winConflicts.map((c, i) => (
              <div
                key={`c${i}`}
                className="pointer-events-none absolute inset-y-0 z-10 bg-rose-500/40"
                style={{ left: `${frac(c.start.getTime()) * 100}%`, width: `${(frac(c.end.getTime()) - frac(c.start.getTime())) * 100}%` }}
              />
            ))}
            <div
              {...dragHandlers}
              onPointerDown={startDrag('move')}
              className={`absolute inset-y-0 z-20 cursor-grab touch-none rounded-md border-2 active:cursor-grabbing ${winTone.box}`}
              style={{ left: `${frac(win.start.getTime()) * 100}%`, width: `${(frac(win.end.getTime()) - frac(win.start.getTime())) * 100}%` }}
            >
              <span
                {...dragHandlers}
                onPointerDown={startDrag('start')}
                className={`absolute -left-1 inset-y-0 z-30 w-2 cursor-ew-resize touch-none rounded-full ${winTone.handle}`}
                aria-label="Adjust start"
              />
              <span
                {...dragHandlers}
                onPointerDown={startDrag('end')}
                className={`absolute -right-1 inset-y-0 z-30 w-2 cursor-ew-resize touch-none rounded-full ${winTone.handle}`}
                aria-label="Adjust end"
              />
            </div>
          </>
        )}
        </div>
        <div className="relative mt-1 h-3">
          {ticks.map((t, i) => (
            <span
              key={i}
              className="absolute text-[10px] text-ash-400 dark:text-ash-500"
              style={{
                left: `${t.frac * 100}%`,
                transform: i === 0 ? 'none' : i === ticks.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)',
              }}
            >
              {t.label}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <SectionLabel>Your time</SectionLabel>
        <div className="flex flex-wrap gap-1.5">
          <Chip icon="●">{slots.length === 0 ? 'Fully booked' : allDay ? 'Free all day' : `${fmtDur(freeTotal)} free`}</Chip>
          {afterWork && <Chip icon={<Moon data-icon="after-work" className="size-3" />}>free after work</Chip>}
          {warning && (
            <Chip icon={<TriangleAlert data-icon="warning" className="size-3" />} tone="warn" title={warning}>
              {warnLabel}
            </Chip>
          )}
          {opennessReasons.map((r, i) => (
            <Chip key={i} icon={<CalendarDays data-icon="openness" className="size-3" />}>
              {r}
            </Chip>
          ))}
        </div>
        {(share || canHold) && slots.length > 0 ? (
          <ul className="mt-1.5 space-y-0.5">
            {slots.map((s) => (
              <li key={s.window} className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <span className="w-16 capitalize">{s.window}</span>
                <span className="flex-1 tabular-nums">
                  {fmtTime(s.freeFrom)}–{fmtTime(s.freeTo)}
                </span>
                {canHold && !win && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => openHold(s)}
                    aria-label={`Hold ${s.window}`}
                    title="Block this time on your calendar"
                    className="h-5 shrink-0 gap-1 px-1.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  >
                    <CalendarPlus aria-hidden data-icon="hold" className="size-3" />
                    Hold
                  </Button>
                )}
                {share && <ShareToggle slot={s} share={share} label={`${fmtDay(date)} ${s.window}`} />}
              </li>
            ))}
          </ul>
        ) : (
          !allDay &&
          slots.length > 0 && <p className="mt-1.5 text-[11px] text-muted-foreground">{ranges.join('  ·  ')}</p>
        )}
      </div>

      {partnerBusy && (
        <div className="mt-4">
          <SectionLabel>Together</SectionLabel>
          <div className="flex flex-wrap gap-1.5">
            {mutualGaps.length > 0 ? (
              <Chip icon={<Handshake data-icon="together" className="size-3" />} title={mutualRanges}>{`${fmtDur(mutualTotal)} together`}</Chip>
            ) : (
              <Chip icon={<Handshake data-icon="together" className="size-3" />}>no shared time</Chip>
            )}
            {partnerOffReason && <Chip icon={<Bed data-icon="partner-off" className="size-3" />}>{partnerOffReason}</Chip>}
          </div>
        </div>
      )}

      {win && mode === 'hold' && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <Input
            type="text"
            aria-label="Hold title"
            value={holdTitle}
            onChange={(e) => setHoldTitle(e.target.value)}
            className="h-auto w-28 bg-background px-2 py-1 text-xs md:text-xs"
          />
          <SelectField
            aria-label="Hold calendar"
            value={holdCal}
            onValueChange={setHoldCal}
            className="max-w-[9rem] truncate rounded-md border border-input bg-background px-1.5 py-1 text-xs"
          >
            {!holdCal && <option value="">Pick a calendar</option>}
            {(holdTargets ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.summary}
              </option>
            ))}
          </SelectField>
        </div>
      )}

      {win && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <span data-slot="plan-window" className="font-medium text-foreground">
            {fmtTime(win.start)}–{fmtTime(win.end)}{' '}
            <span className="text-muted-foreground">({fmtDur(win.end.getTime() - win.start.getTime())})</span>
          </span>
          {winConflicts.length > 0 && <span className="text-rose-600 dark:text-rose-400">overlaps busy</span>}
          {mode === 'hold' ? (
            <ActionButton variant="primary" onClick={book} disabled={booking || !holdCal}>
              {booking ? 'Holding…' : 'Hold'}
            </ActionButton>
          ) : (
            <ActionButton variant="accent" onClick={book} disabled={booking}>
              {booking ? 'Booking…' : 'Book'}
            </ActionButton>
          )}
          <ActionButton variant="ghost" onClick={() => setWin(null)} disabled={booking}>
            Cancel
          </ActionButton>
        </div>
      )}

      {events && (
        <div className="mt-4 border-t border-border pt-3">
          <SectionLabel>Schedule</SectionLabel>
          {events.length === 0 ? (
            <p className="text-xs text-ash-400 dark:text-ash-500">Nothing scheduled</p>
          ) : (
            <ul className="space-y-1">
              {events.map((ev) => (
                <li key={ev.id} className="flex items-center gap-2 text-sm">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: calendarColors?.get(ev.calendarId ?? '') ?? '#94a3b8' }}
                  />
                  <span className="w-24 shrink-0 text-xs tabular-nums text-ash-400 dark:text-ash-500">
                    {ev.start?.dateTime
                      ? `${fmtTime(eventStart(ev))}${ev.end?.dateTime ? `–${fmtTime(new Date(ev.end.dateTime))}` : ''}`
                      : 'all day'}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-ash-700 dark:text-ash-300">{ev.summary ?? '(no title)'}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
