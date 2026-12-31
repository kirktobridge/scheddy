import { addDays, format, set, startOfDay, startOfMonth, subMonths } from 'date-fns'
import type { DailySnapshot, MonthlyRecord } from '../lib/snapshots'
import type { GCalendar, GEvent } from './calendar'
import { BANK_HOLIDAYS_ID } from '../lib/builtinCalendars'
import { bankHolidays } from '../lib/leave'
import { DEFAULT_SETTINGS, getSettings, importSettings, updateSettings, type Settings } from '../store/settings'

// Mock mode lets the app run with seeded fake calendar data instead of Google —
// useful for developing/screenshotting without real credentials. Toggle with
// the `?mock=1` URL param (`?mock=0` turns it off); the choice persists.
const FLAG = 'scheddy.mock'
const BACKUP = 'scheddy.settings.backup'
const STORAGE_KEY = 'scheddy.settings'

export const MOCK_CALENDARS: GCalendar[] = [
  { id: 'mock-personal', summary: 'Personal (mock)', backgroundColor: '#10b981', primary: true, accessRole: 'owner' },
  { id: 'mock-work', summary: 'Work (mock)', backgroundColor: '#6366f1', accessRole: 'owner' },
  { id: 'mock-holidays', summary: 'Holidays (mock)', backgroundColor: '#f59e0b', accessRole: 'reader' },
  { id: 'mock-us', summary: 'Us (mock)', backgroundColor: '#ec4899', accessRole: 'owner' },
  { id: 'mock-partner', summary: 'Robin (mock)', backgroundColor: '#a855f7', accessRole: 'reader' },
]

// A fuller calendar list for checking the Calendars grid at its busiest (B-127): with
// `scheddy.mock.calendars` set to 'many' in localStorage, the demo lists 13 calendars
// (14 with US bank holidays). Settings stay the demo's; a check patches them.
const MANY_KEY = 'scheddy.mock.calendars'
export const MOCK_EXTRA_CALENDARS: GCalendar[] = [
  { id: 'mock-gym', summary: 'Gym (mock)', backgroundColor: '#22c55e', accessRole: 'owner' },
  { id: 'mock-family', summary: 'Family (mock)', backgroundColor: '#0ea5e9', accessRole: 'reader' },
  { id: 'mock-friends', summary: 'Friends (mock)', backgroundColor: '#f97316', accessRole: 'reader' },
  { id: 'mock-classes', summary: 'Classes (mock)', backgroundColor: '#14b8a6', accessRole: 'owner' },
  { id: 'mock-oncall', summary: 'On call (mock)', backgroundColor: '#ef4444', accessRole: 'reader' },
  { id: 'mock-robin-social', summary: 'Robin social (mock)', backgroundColor: '#8b5cf6', accessRole: 'reader' },
  { id: 'mock-school', summary: 'School (mock)', backgroundColor: '#eab308', accessRole: 'reader' },
  { id: 'mock-birthdays', summary: 'Birthdays (mock)', backgroundColor: '#64748b', accessRole: 'reader' },
]

/** The demo's calendar list: MOCK_CALENDARS, plus the extras when `scheddy.mock.calendars` is 'many'. */
export function mockCalendars(): GCalendar[] {
  try {
    if (localStorage.getItem(MANY_KEY) === 'many') return [...MOCK_CALENDARS, ...MOCK_EXTRA_CALENDARS]
  } catch {
    // localStorage unavailable: the plain demo list.
  }
  return MOCK_CALENDARS
}

export const MOCK_SETTINGS: Partial<Settings> = {
  blockingCalendarIds: ['mock-personal', 'mock-work'],
  workCalendarIds: ['mock-work'],
  holidayCalendarIds: ['mock-holidays'],
  // Day off (B-50): the mock holiday plus the built-in US bank holidays.
  dayOffCalendarIds: ['mock-holidays', BANK_HOLIDAYS_ID],
  dayEventCalendarIds: ['mock-personal', 'mock-work', 'mock-us', 'mock-partner'],
  // Work events run ~55 days out, anchoring the Free view horizon past the floor.
  horizonCalendarIds: ['mock-work'],
  metricRules: [
    { id: 'trips', name: 'Trips', keyword: 'trip', icon: 'plane', matchDescription: false },
    // Dates live on the shared "Us" calendar — scoped so only those count.
    { id: 'date-nights', name: 'Planned dates', keyword: 'Date,date', icon: 'heart', matchDescription: false, calendarIds: ['mock-us'], cadence: { every: 14, unit: 'days' } },
    // A ritual (B-20): gym three times a week.
    { id: 'gym', name: 'Gym', keyword: 'gym,workout', icon: 'dumbbell', matchDescription: false, cadence: { every: 1, unit: 'weeks', count: 3 } },
  ],
  // Relationship mode wired up so the Free page's "Me & Robin" card is demoable.
  relationshipMode: true,
  partnerName: 'Robin',
  partnerBlockingCalendarIds: ['mock-partner'],
  partnerWorkCalendarIds: ['mock-partner'],
  jointCalendarIds: ['mock-us'],
  dateRuleId: 'date-nights',
  relationshipPanelOpen: true,
  // Time budgets (B-15) so the defense rail's budget rows have something to show.
  budgets: [
    { id: 'mock-evenings', name: 'Downtime', window: 'evening', min: 3, per: 'week' },
    // This weekend is the only clear one in reach, so the row runs tight and demos Protect.
    { id: 'mock-weekend', name: 'Weekend off', window: 'clear-weekend', min: 1, per: 'week' },
  ],
  // A made-up leave balance (B-42), entered today. "Trip to Tokyo" matches the
  // default "trip" word, so it is planned time off and longer getaways run short.
  // In hours (B-49), 8-hour workdays: 64 h = 8 days, 10 h a month.
  leaveBalance: 64,
  leaveAccrualAmount: 10,
  leaveAccrualPeriod: 'month',
  leaveCarriedOver: 16,
  leaveCarryLimit: '40',
  leaveHoursPerDay: 8,
  // Hybrid office rules (B-54): 2 home days a week, never back to back, so a
  // Wed–Sun getaway reads home, PTO, home.
  workLocation: 'hybrid',
  homeDaysPerWeek: 2,
  homeDaysBackToBack: false,
}

/** MOCK_SETTINGS with the leave balance dated today and a Mar 31 carry-over expiry (call when applying them). */
export function mockSettings(): Partial<Settings> {
  const now = new Date()
  return { ...MOCK_SETTINGS, leaveBalanceDate: format(now, 'yyyy-MM-dd'), leaveCarryExpiry: `${now.getFullYear()}-03-31` }
}

export function isMockMode(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return localStorage.getItem(FLAG) === '1'
  } catch {
    return false
  }
}

/**
 * Read the `?mock` URL param and flip mock mode on/off. Turning it on backs up
 * the real settings and swaps in mock calendars/rules; turning it off restores
 * the backup. Call once, before rendering.
 */
export function initMockMode(): void {
  if (typeof window === 'undefined') return
  const param = new URLSearchParams(window.location.search).get('mock')
  const active = isMockMode()
  const want = param === null ? active : param !== '0' && param !== 'false'
  try {
    if (want && !active) {
      localStorage.setItem(BACKUP, localStorage.getItem(STORAGE_KEY) ?? JSON.stringify(getSettings()))
      localStorage.setItem(FLAG, '1')
      updateSettings({ ...DEFAULT_SETTINGS, ...mockSettings() })
    } else if (want && active && param !== null) {
      // An explicit ?mock=1 while already in demo mode starts the demo afresh (B-128):
      // saved demo settings can be weeks old (stale marker colours, old rules) while
      // the app moved on. The real-settings backup stays as it is.
      updateSettings({ ...DEFAULT_SETTINGS, ...mockSettings() })
    } else if (want && active) {
      // Already in demo mode, no param: keep what the user changed in the demo, but
      // saved mock settings can predate a rename ("Ana" before B-36), so the demo
      // partner name always wins (B-77).
      if (getSettings().partnerName !== MOCK_SETTINGS.partnerName) updateSettings({ partnerName: MOCK_SETTINGS.partnerName })
    } else if (!want && active) {
      localStorage.setItem(FLAG, '0')
      const backup = localStorage.getItem(BACKUP)
      if (backup) {
        localStorage.setItem(STORAGE_KEY, backup)
        // Replace every setting (migrated like a load), not a merge: a merge would
        // keep mock-only values (e.g. budgets) the older backup doesn't mention.
        importSettings(backup)
      }
    }
  } catch {
    // localStorage unavailable — nothing to persist.
  }
  // Applied, so take `mock` out of the address bar (B-128): a reload or bookmark of a
  // ?mock=1 page would otherwise reset the demo each time. The saved flag keeps the
  // mode; the path, hash and any other params stay.
  if (param !== null) {
    const url = new URL(window.location.href)
    url.searchParams.delete('mock')
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  }
}

const iso = (day: Date, h: number, m = 0) =>
  set(day, { hours: h, minutes: m, seconds: 0, milliseconds: 0 }).toISOString()
const ymd = (day: Date) => format(day, 'yyyy-MM-dd')

// The partner's weekly shift days (0 = Sunday), cycled by calendar week. Keyed
// to the absolute week rather than "today", so a given date always has the same
// shifts no matter when the app loads.
const SHIFT_PATTERNS = [
  [1, 2, 4],
  [0, 3, 5],
  [2, 3, 6],
  [1, 4, 5],
  [0, 2, 3],
]
export function partnerShiftDays(day: Date): number[] {
  const sunday = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate() - day.getDay())
  const week = Math.round(sunday / (7 * 86400000))
  return SHIFT_PATTERNS[((week % SHIFT_PATTERNS.length) + SHIFT_PATTERNS.length) % SHIFT_PATTERNS.length]
}

/**
 * The partner's shift days (0 = Sunday) for `day`'s week, with any shift on an
 * `away` day (yyyy-MM-dd) moved to the nearest day that week that is neither a
 * shift nor away.
 */
export function shiftsThisWeek(day: Date, away: Set<string>): number[] {
  const sunday = addDays(startOfDay(day), -day.getDay())
  const isAway = (dow: number) => away.has(ymd(addDays(sunday, dow)))
  const pattern = partnerShiftDays(day)
  const days = pattern.filter((dow) => !isAway(dow))
  for (const dow of pattern) {
    if (!isAway(dow)) continue
    const moved = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]
      .map((k) => dow + k)
      .find((d) => d >= 0 && d <= 6 && !days.includes(d) && !isAway(d))
    if (moved !== undefined) days.push(moved)
  }
  return days.sort((a, b) => a - b)
}

/** Seeded events anchored to "today" so they always land in the visible range. */
function buildEvents(): GEvent[] {
  const today = startOfDay(new Date())
  const monthStart = startOfMonth(today)
  const out: GEvent[] = []
  let n = 0
  const add = (e: Omit<GEvent, 'id' | 'iCalUID'>) => {
    const id = `mock-${n++}`
    out.push({ id, iCalUID: id, ...e })
  }
  const timed = (cal: string, summary: string, day: Date, sh: number, eh: number) =>
    add({ summary, calendarId: cal, start: { dateTime: iso(day, sh) }, end: { dateTime: iso(day, eh) } })
  // Google marks new all-day events "Free" by default, so the mock does too.
  const allDay = (cal: string, summary: string, start: Date, days: number) =>
    add({
      summary,
      calendarId: cal,
      transparency: 'transparent',
      start: { date: ymd(start) },
      end: { date: ymd(addDays(start, days)) },
    })

  // Two trips: one early this month (likely in the trimmed past weeks — exercises
  // the "counted but not highlighted" edge case) and one upcoming and multi-day.
  allDay('mock-personal', 'Trip to Portland', addDays(monthStart, 2), 4)
  allDay('mock-personal', 'Trip to Tokyo', addDays(today, 10), 5)
  // A week off far past any search horizon: the leave balance still counts it (B-42).
  allDay('mock-personal', 'Summer vacation', addDays(today, 200), 5)
  // A weekly all-day reminder (B-29): recurring, so it must not block trips.
  for (let w = -3; w < 52; w++) {
    add({
      summary: 'Trash day',
      calendarId: 'mock-personal',
      transparency: 'transparent',
      recurringEventId: 'mock-trash',
      start: { date: ymd(addDays(today, w * 7 + 2)) },
      end: { date: ymd(addDays(today, w * 7 + 3)) },
    })
  }

  // Date-night rule matches. Dates live on the shared "Us" calendar; one in the
  // past (exercises the "last date" look-back) and one upcoming (the "next").
  timed('mock-us', 'Date night 🍷', addDays(today, -17), 18, 22)
  timed('mock-us', 'Dinner date', addDays(today, 18), 19, 22)
  // A personal "date" that must NOT count — it's off the scoped calendar.
  timed('mock-personal', 'Coffee date', addDays(today, 12), 15, 16)

  // Robin works like a nurse: three 12-hour shifts a week (7am–7pm) on days that
  // change week to week, weekends included — plus a weekend away.
  // Shifts never land on the family visit (B-77): a clashing shift moves to a
  // free day in the same week, so the week still has three.
  const visit = addDays(today, 24)
  const away = new Set([ymd(visit), ymd(addDays(visit, 1))])
  for (let d = -21; d < 56; d++) {
    const day = addDays(today, d)
    if (shiftsThisWeek(day, away).includes(day.getDay())) timed('mock-partner', 'Robin — work', day, 7, 19)
  }
  allDay('mock-partner', 'Robin — visiting family', visit, 2)
  // A one-off conference on Robin's work calendar: it blocks a "Both of us"
  // getaway even though weekday work doesn't (B-30, B-40).
  allDay('mock-partner', 'Robin — conference', addDays(today, 33), 3)

  // Gym rule matches (comma keyword: gym OR workout).
  timed('mock-personal', 'Morning gym', addDays(today, 1), 7, 8)
  timed('mock-personal', 'Workout', addDays(today, 8), 18, 19)

  // A holiday next week.
  allDay('mock-holidays', 'Public holiday', addDays(today, 7), 1)

  // A 9–5 office job, Monday to Friday, off on the holiday and on US bank
  // holidays (the built-in Day off calendar, B-50).
  const bank = new Set([...bankHolidays(today.getFullYear()), ...bankHolidays(today.getFullYear() + 1)])
  for (let d = 0; d < 56; d++) {
    const day = addDays(today, d)
    const dow = day.getDay()
    if (dow >= 1 && dow <= 5 && d !== 7 && !bank.has(ymd(day))) timed('mock-work', 'Work', day, 9, 17)
  }
  // …except a short on-call check-in on the holiday, which still blocks a
  // getaway that day (B-31).
  timed('mock-work', 'On-call check-in', addDays(today, 7), 10, 11)

  return out
}

let cache: { day: string; events: GEvent[] } | null = null
function allEvents(): GEvent[] {
  const day = ymd(startOfDay(new Date()))
  if (!cache || cache.day !== day) cache = { day, events: buildEvents() }
  return cache.events
}

function instants(ev: GEvent): [number, number] {
  if (ev.start?.dateTime) return [new Date(ev.start.dateTime).getTime(), new Date(ev.end?.dateTime ?? ev.start.dateTime).getTime()]
  const start = new Date((ev.start?.date ?? '') + 'T00:00:00').getTime()
  const end = new Date((ev.end?.date ?? ev.start?.date ?? '') + 'T00:00:00').getTime()
  return [start, end]
}

/** Mock replacement for createEvent: append to the seeded cache so it shows on refresh. */
export function mockCreateEvent(
  calendarId: string,
  event: { summary: string; description?: string; start: { dateTime: string }; end: { dateTime: string } },
): GEvent {
  const id = `mock-new-${Date.now()}`
  const ev: GEvent = { id, iCalUID: id, calendarId, ...event }
  allEvents().push(ev)
  return ev
}

/** Mock replacement for listEventsMulti: filter seeded events to the window + calendars. */
export function mockEventsMulti(calendarIds: string[], timeMin: Date, timeMax: Date): GEvent[] {
  const ids = new Set(calendarIds)
  const min = timeMin.getTime()
  const max = timeMax.getTime()
  return allEvents().filter((ev) => {
    if (!ev.calendarId || !ids.has(ev.calendarId)) return false
    const [s, e] = instants(ev)
    return s < max && e > min
  })
}

/**
 * A seeded year of closed-month history (B-21) for mock mode: the 12 months
 * before this one, oldest first. Hand-shaped so the trends read: unbooked
 * evenings slide down over the year, date nights dip in the last quarter.
 * Keys match MOCK_SETTINGS.metricRules.
 */
export function mockMonthlyHistory(today = new Date()): MonthlyRecord[] {
  const evenings = [19, 21, 18, 20, 17, 18, 16, 15, 16, 13, 12, 11]
  const weekend = [4, 3, 5, 2, 4, 3, 1, 3, 2, 2, 3, 1]
  const trips = [0, 1, 0, 0, 2, 1, 0, 1, 0, 0, 1, 1]
  const dates = [3, 2, 3, 4, 3, 3, 2, 3, 3, 1, 2, 1]
  const gym = [6, 8, 7, 9, 8, 10, 9, 8, 7, 9, 8, 10]
  const labels = {
    evenings: 'Unbooked evenings',
    weekend: 'Free weekend days',
    'rule:trips': 'Trips',
    'rule:date-nights': 'Date nights',
    'rule:gym': 'Gym',
  }
  return evenings.map((_, i) => ({
    v: 1 as const,
    month: format(subMonths(startOfMonth(today), 12 - i), 'yyyy-MM'),
    perMetric: {
      evenings: evenings[i],
      weekend: weekend[i],
      'rule:trips': trips[i],
      'rule:date-nights': dates[i],
      'rule:gym': gym[i],
    },
    labels,
    computedAt: 0,
    source: 'backfill' as const,
  }))
}

/**
 * Four weeks of daily snapshots (B-16) behind `latest`, oldest first, shaped so
 * next month is "filling fast": eight of its days that are partly booked in
 * `latest` were still fully free a week ago, and filled over the last week.
 * Every other day matches `latest`, so no other month moves.
 */
export function mockDailyHistory(latest: DailySnapshot, days = 28): DailySnapshot[] {
  const at = (k: string) => new Date(k + 'T12:00:00')
  const nextMonth = format(addDays(startOfMonth(at(latest.date)), 32), 'yyyy-MM')
  const latestOn = (k: string) => {
    const i = Math.round((at(k).getTime() - at(latest.date).getTime()) / 86400000)
    return i >= 0 && i < latest.free.length ? Number(latest.free[i]) : latest.windows
  }
  // The days that "filled" this week: next month's partly booked days.
  const hot: string[] = []
  for (let i = 0; i < latest.free.length && hot.length < 8; i++) {
    const k = format(addDays(at(latest.date), i), 'yyyy-MM-dd')
    if (k.startsWith(nextMonth) && Number(latest.free[i]) < latest.windows) hot.push(k)
  }
  const out: DailySnapshot[] = []
  for (let back = days; back >= 1; back--) {
    const date = format(addDays(at(latest.date), -back), 'yyyy-MM-dd')
    // Bookings land gradually over the last week; before that the days were free.
    const share = back >= 7 ? hot.length : Math.round((hot.length * back) / 7)
    const freed = new Set(hot.slice(0, share))
    let free = ''
    let slots = 0
    let weekend = 0
    for (let i = 0; i < latest.free.length; i++) {
      const k = format(addDays(at(date), i), 'yyyy-MM-dd')
      const n = freed.has(k) ? latest.windows : latestOn(k)
      free += String(n)
      slots += n
      const dow = at(k).getDay()
      if (n === latest.windows && (dow === 0 || dow === 6)) weekend++
    }
    out.push({ ...latest, date, free, freeSlotsInHorizon: slots, freeWeekendDays: weekend })
  }
  return out
}
