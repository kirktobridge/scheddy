import { addDays, format } from 'date-fns'
import type { GCalendar, GEvent } from '../api/calendar'
import { bankHolidayList } from './leave'

/**
 * Built-in calendars (B-50 / Plan 20): local, read-only calendars whose events
 * the app works out itself. They are never fetched from or written to Google;
 * listEventsMulti answers them locally, and they only appear as rows in the
 * Settings → Calendars matrix (never in a write-target picker).
 */

export const BANK_HOLIDAYS_ID = 'builtin:us-bank-holidays'

export const BUILTIN_CALENDARS: GCalendar[] = [
  { id: BANK_HOLIDAYS_ID, summary: 'US bank holidays', backgroundColor: '#94a3b8', accessRole: 'reader' },
]

export function isBuiltinCalendar(id: string): boolean {
  return id.startsWith('builtin:')
}

/**
 * A built-in calendar's events overlapping [timeMin, timeMax): one all-day,
 * Free event per bank holiday (bankHolidayList's rules). Unknown ids give none.
 */
export function builtinEvents(calendarId: string, timeMin: Date, timeMax: Date): GEvent[] {
  if (calendarId !== BANK_HOLIDAYS_ID) return []
  const from = format(timeMin, 'yyyy-MM-dd')
  const to = format(timeMax, 'yyyy-MM-dd')
  const out: GEvent[] = []
  for (let y = timeMin.getFullYear(); y <= timeMax.getFullYear(); y++) {
    for (const h of bankHolidayList(y)) {
      // All-day [date, date+1): overlaps when it ends after timeMin's day and starts before timeMax.
      if (h.date < from || h.date > to) continue
      if (h.date === to && format(timeMax, 'HH:mm:ss.SSS') === '00:00:00.000') continue
      const end = format(addDays(new Date(h.date + 'T12:00:00'), 1), 'yyyy-MM-dd')
      out.push({
        id: `bank-${h.date}`,
        summary: h.name,
        status: 'confirmed',
        transparency: 'transparent',
        start: { date: h.date },
        end: { date: end },
        calendarId,
      })
    }
  }
  return out
}
