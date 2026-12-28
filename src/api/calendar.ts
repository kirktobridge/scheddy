import { getAccessToken, clearToken } from '../auth/google'
import { isMockMode, mockCreateEvent, mockEventsMulti, MOCK_CALENDARS } from './mock'
import { cacheKey, dedupe, evictCalendar, getCached, isStale, store } from './eventCache'
import { builtinEvents, isBuiltinCalendar } from '../lib/builtinCalendars'

const BASE = 'https://www.googleapis.com/calendar/v3'

export interface GEvent {
  id: string
  iCalUID?: string
  summary?: string
  description?: string
  status?: string
  transparency?: string
  start?: { dateTime?: string; date?: string }
  end?: { dateTime?: string; date?: string }
  calendarId?: string
  /** Set by Google on expanded instances of a recurring event (read-only). */
  recurringEventId?: string
  /**
   * App-set, never from Google: a keyword rule with `allDay: 'free'` matched
   * this all-day event, so it never blocks, whatever the all-day settings say
   * (see applyRuleOverrides).
   */
  ruleFreed?: boolean
}

export interface GCalendar {
  id: string
  summary: string
  backgroundColor?: string
  primary?: boolean
  accessRole?: string
}

async function gfetch<T>(path: string, params: Record<string, string>): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await getAccessToken()
    const url = new URL(BASE + path)
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    if (res.status === 401 && attempt === 0) {
      clearToken()
      continue
    }
    if (!res.ok) throw new Error(`Google Calendar API error ${res.status}: ${await res.text()}`)
    return (await res.json()) as T
  }
  throw new Error('unreachable')
}

interface Paged<T> {
  items?: T[]
  nextPageToken?: string
}

export async function listCalendars(): Promise<GCalendar[]> {
  if (isMockMode()) return MOCK_CALENDARS
  const out: GCalendar[] = []
  let pageToken: string | undefined
  do {
    const page = await gfetch<Paged<GCalendar>>('/users/me/calendarList', {
      maxResults: '250',
      ...(pageToken ? { pageToken } : {}),
    })
    out.push(...(page.items ?? []))
    pageToken = page.nextPageToken
  } while (pageToken)
  return out
}

export async function listEvents(calendarId: string, timeMin: Date, timeMax: Date): Promise<GEvent[]> {
  const out: GEvent[] = []
  let pageToken: string | undefined
  do {
    const page = await gfetch<Paged<GEvent>>(`/calendars/${encodeURIComponent(calendarId)}/events`, {
      singleEvents: 'true',
      orderBy: 'startTime',
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      maxResults: '2500',
      ...(pageToken ? { pageToken } : {}),
    })
    out.push(...(page.items ?? []).map((ev) => ({ ...ev, calendarId })))
    pageToken = page.nextPageToken
  } while (pageToken)
  return out
}

/** One calendar's range, served through the cache + in-flight de-dupe (B-01). */
function listEventsCached(calendarId: string, timeMin: Date, timeMax: Date): Promise<GEvent[]> {
  const key = cacheKey(calendarId, timeMin, timeMax)
  return dedupe(key, async () => {
    const events = await listEvents(calendarId, timeMin, timeMax)
    store(key, events)
    return events
  })
}

/** Split built-in (local, B-50) calendar ids from Google ones, with the built-ins' events. */
function splitBuiltin(calendarIds: string[], timeMin: Date, timeMax: Date): { google: string[]; local: GEvent[] } {
  const google = calendarIds.filter((id) => !isBuiltinCalendar(id))
  const local = calendarIds.filter(isBuiltinCalendar).flatMap((id) => builtinEvents(id, timeMin, timeMax))
  return { google, local }
}

export async function listEventsMulti(calendarIds: string[], timeMin: Date, timeMax: Date): Promise<GEvent[]> {
  const { google, local } = splitBuiltin(calendarIds, timeMin, timeMax)
  if (isMockMode()) return [...mockEventsMulti(google, timeMin, timeMax), ...local]
  const results = await Promise.all(google.map((id) => listEventsCached(id, timeMin, timeMax)))
  return [...results.flat(), ...local]
}

/**
 * Synchronous cache read for the whole calendar set — returns combined events
 * only when every calendar has a still-showable entry, so hooks can paint
 * instantly on mount then revalidate. `stale` is set if any entry is past the
 * soft TTL. Mock mode has no cache, so callers always fall through to a fetch.
 */
export function getCachedEventsMulti(
  calendarIds: string[],
  timeMin: Date,
  timeMax: Date,
): { events: GEvent[]; stale: boolean } | null {
  if (isMockMode() || calendarIds.length === 0) return null
  const { google, local } = splitBuiltin(calendarIds, timeMin, timeMax)
  const now = Date.now()
  const out: GEvent[] = [...local]
  let stale = false
  for (const id of google) {
    const entry = getCached(cacheKey(id, timeMin, timeMax))
    if (!entry) return null
    out.push(...entry.events)
    if (isStale(entry, now)) stale = true
  }
  return { events: out, stale }
}

export interface NewEvent {
  summary: string
  description?: string
  /** RFC3339 timestamps. */
  start: { dateTime: string }
  end: { dateTime: string }
}

/**
 * Creates a single timed event. This is the ONLY mutating call in the app: there
 * is intentionally no event-update or event-delete (and no calendar-management)
 * helper, and the write path is POST-only — so the app cannot remove or alter
 * existing events or calendars, only add new ones.
 */
export async function createEvent(calendarId: string, event: NewEvent): Promise<GEvent> {
  if (isBuiltinCalendar(calendarId)) throw new Error('Built-in calendars are read-only.')
  if (isMockMode()) return mockCreateEvent(calendarId, event)
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await getAccessToken()
    const res = await fetch(`${BASE}/calendars/${encodeURIComponent(calendarId)}/events`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(event),
    })
    if (res.status === 401 && attempt === 0) {
      clearToken()
      continue
    }
    if (!res.ok) throw new Error(`Google Calendar API error ${res.status}: ${await res.text()}`)
    // Invalidate the mutated calendar so the follow-up refresh refetches it.
    evictCalendar(calendarId)
    return { ...((await res.json()) as GEvent), calendarId }
  }
  throw new Error('unreachable')
}
