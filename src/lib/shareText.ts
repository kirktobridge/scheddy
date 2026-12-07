import { differenceInCalendarDays, format } from 'date-fns'
import type { Slot, WindowKey } from './availability'
import { fmtTime } from './format'

/**
 * B-18 "times that work" composer: turns a basket of free slots into a short,
 * pasteable message fragment ("I'm free Thu evening (6–10pm) or Sat all day.")
 * plus an optional .ics of tentative holds. Pure — no React, no IO.
 */

/** A slot picked for sharing. `mutual` = free for both partners (from a "Both of us" query). */
export interface ShareItem {
  slot: Slot
  mutual: boolean
}

/** Stable basket key for a slot: one entry per day + window. */
export function shareKey(slot: Slot): string {
  return `${slot.date}|${slot.window}`
}

/**
 * Day phrasing for a message read by someone else, soon after it's sent:
 * "today", "tomorrow", a bare weekday within the coming week ("Thu"), then a
 * weekday + date ("Thu 8/27") — never "next Thu", which readers parse two ways.
 */
export function dayPhrase(date: string, now: Date): string {
  const d = new Date(date + 'T12:00:00')
  const diff = differenceInCalendarDays(d, now)
  if (diff === 0) return 'today'
  if (diff === 1) return 'tomorrow'
  if (diff > 1 && diff < 7) return format(d, 'EEE')
  return format(d, 'EEE M/d')
}

/** "6–10pm" when both ends share a meridiem, else "11am–2pm". */
export function fmtRange(start: Date, end: Date): string {
  const a = fmtTime(start)
  const b = fmtTime(end)
  const suffix = (s: string) => s.slice(-2)
  return suffix(a) === suffix(b) ? `${a.slice(0, -2)}–${b}` : `${a}–${b}`
}

/** "a", "a or b", "a, b, or c". */
function orList(parts: string[]): string {
  if (parts.length <= 1) return parts.join('')
  if (parts.length === 2) return `${parts[0]} or ${parts[1]}`
  return `${parts.slice(0, -1).join(', ')}, or ${parts[parts.length - 1]}`
}

/** Window names for one contiguous run: "evening", "afternoon & evening", "morning–evening". */
function runNames(names: WindowKey[]): string {
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]} & ${names[1]}`
  return `${names[0]}–${names[names.length - 1]}`
}

/**
 * One day's slots → "Sat all day (8am–10pm)" / "Sat afternoon & evening (12–10pm)"
 * / "Sat morning (8am–12pm) & evening (5–10pm)". Back-to-back windows collapse
 * into one run; "all day" only when every configured window is fully free.
 */
function phraseDay(date: string, slots: Slot[], now: Date, windowOrder: WindowKey[]): string {
  const sorted = [...slots].sort((a, b) => a.freeFrom.getTime() - b.freeFrom.getTime())
  const runs: { names: WindowKey[]; start: Date; end: Date }[] = []
  for (const s of sorted) {
    const last = runs[runs.length - 1]
    if (last && s.freeFrom.getTime() <= last.end.getTime()) {
      last.names.push(s.window)
      if (s.freeTo > last.end) last.end = s.freeTo
    } else {
      runs.push({ names: [s.window], start: s.freeFrom, end: s.freeTo })
    }
  }
  const allDay =
    runs.length === 1 &&
    windowOrder.length > 1 &&
    windowOrder.every((k) => sorted.some((s) => s.window === k)) &&
    sorted.every((s) => s.fullyFree)
  const day = dayPhrase(date, now)
  if (allDay) return `${day} all day (${fmtRange(runs[0].start, runs[0].end)})`
  return `${day} ${runs.map((r) => `${runNames(r.names)} (${fmtRange(r.start, r.end)})`).join(' & ')}`
}

/** The basket grouped per day, in date order, each phrased as one option ("Sat all day (8am–10pm)"). */
export function dayOptions(
  items: ShareItem[],
  { now, windowOrder }: { now: Date; windowOrder: WindowKey[] },
): { date: string; keys: string[]; label: string }[] {
  const byDate = new Map<string, Slot[]>()
  for (const { slot } of items) byDate.set(slot.date, [...(byDate.get(slot.date) ?? []), slot])
  return [...byDate.keys()].sort().map((date) => {
    const slots = byDate.get(date)!
    return { date, keys: slots.map(shareKey), label: phraseDay(date, slots, now, windowOrder) }
  })
}

export interface ComposeOptions {
  now: Date
  /** Full ordered set of configured window names (for the "all day" check). */
  windowOrder: WindowKey[]
  /** Most days to list before trailing off; default 4. */
  maxDays?: number
}

/**
 * Compose the share message. Speaks for both of you ("We're free") only when
 * every item is mutual — personal free time never gets promoted to "we".
 * Returns '' for an empty basket.
 */
export function composeShareText(items: ShareItem[], { now, windowOrder, maxDays = 4 }: ComposeOptions): string {
  if (items.length === 0) return ''
  const days = dayOptions(items, { now, windowOrder })
  const shown = days.slice(0, maxDays).map((d) => d.label)
  const we = items.every((i) => i.mutual)
  const more = days.length > maxDays ? ` — a few other days work too` : ''
  return `${we ? "We're" : "I'm"} free ${orList(shown)}${more}.`
}

/** iCalendar UTC timestamp: 20260827T220000Z. */
function icsStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

/**
 * The basket as an .ics of tentative, non-blocking holds (TRANSPARENT, so they
 * never mark anyone busy). A local file the user imports or attaches — it does
 * not touch the Google API.
 */
export function shareIcs(items: ShareItem[], { now, title = 'Free (tentative)' }: { now: Date; title?: string }): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//scheddy//times that work//EN', 'CALSCALE:GREGORIAN']
  const sorted = [...items].sort((a, b) => a.slot.freeFrom.getTime() - b.slot.freeFrom.getTime())
  for (const { slot } of sorted) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${shareKey(slot).replace('|', '-')}@scheddy`,
      `DTSTAMP:${icsStamp(now)}`,
      `DTSTART:${icsStamp(slot.freeFrom)}`,
      `DTEND:${icsStamp(slot.freeTo)}`,
      `SUMMARY:${title}`,
      'STATUS:TENTATIVE',
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}
