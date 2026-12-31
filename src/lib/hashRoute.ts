/**
 * URL state (B-03): a hash scheme with no router dependency. Two routes:
 *
 *   #/                 the canvas (also the fallback for an empty or unknown hash)
 *   #/settings         Settings
 *   #/settings/<tab>   Settings open on one tab (B-43), e.g. #/settings/metrics
 *
 * The canvas encodes its query layer, the Travel Planner (B-130), as params on
 * `#/`, so it can be linked or bookmarked:
 *
 *   #/?trip=3&lenient=1&from=2027-01-11&to=2027-01-30&both=1
 *
 * Everything here is pure so it tests without a DOM; useHashRoute wires it to
 * `location.hash`.
 */

export type Route = 'free' | 'settings'

/** Settings tabs, in nav order. Each is linkable as `#/settings/<tab>` (B-43). */
// B-104: grouped as Your time / What matters to you / App. The ids of existing
// tabs never change, so old links (#/settings/relationship, #/settings/account)
// still open the same pages (You and [partner], Account and backup).
export const SETTINGS_TABS = [
  'calendars',
  'availability',
  'work',
  'budgets',
  'metrics',
  'relationship',
  'appearance',
  'account',
] as const
export type SettingsTab = (typeof SETTINGS_TABS)[number]

const TAB_IDS = new Set<string>(SETTINGS_TABS)

/** The hash that opens Settings on one tab. */
export const settingsHash = (tab: SettingsTab) => `#/settings/${tab}`

export interface HashState {
  route: Route
  /** Canonical query string for the route, without the leading '?'. '' = none. */
  params: string
  /** Settings only: the tab named in the path. Absent = no tab picked. */
  tab?: SettingsTab
}

/** Parse `location.hash`. An empty or unknown path lands on the canvas. */
export function parseHash(hash: string): HashState {
  const body = hash.replace(/^#/, '')
  const q = body.indexOf('?')
  const path = (q === -1 ? body : body.slice(0, q)).replace(/^\/+|\/+$/g, '')
  const params = q === -1 ? '' : body.slice(q + 1)
  if (path === 'settings') return { route: 'settings', params: '' }
  if (path.startsWith('settings/')) {
    // An unknown tab still opens Settings, just on no particular tab.
    const tab = path.slice('settings/'.length)
    return TAB_IDS.has(tab) ? { route: 'settings', params: '', tab: tab as SettingsTab } : { route: 'settings', params: '' }
  }
  return { route: 'free', params }
}

/** Build the hash for a route. Settings carries no params, only an optional tab. */
export function buildHash(route: Route, params = '', tab?: SettingsTab): string {
  if (route === 'settings') return tab ? settingsHash(tab) : '#/settings'
  return params ? `#/?${params}` : '#/'
}

/**
 * The Travel Planner as it appears in the URL (B-130). Absent fields = defaults;
 * no `trip` = the planner is closed.
 */
export interface QueryParams {
  /** Planner open: trip length in days, TRIP_MIN..TRIP_MAX. */
  trip?: number
  /** Ignore short events: events under an hour don't block a day. */
  lenient?: boolean
  /**
   * Old links only (B-52): search length in days, one of SEARCH_AHEAD. B-131 reads it
   * as the range tomorrow..today+ahead and never writes it.
   */
  ahead?: number
  /** "When" range (B-131), yyyy-MM-dd, inclusive. Both or neither. */
  from?: string
  to?: string
  /** Together (relationship mode): search mutual-free days. */
  both?: boolean
}

export const TRIP_MIN = 2
export const TRIP_MAX = 14
/** "When" choices in days (B-52), besides the canvas horizon. */
export const SEARCH_AHEAD = [30, 60, 90, 180, 365] as const

/**
 * Parse the canvas params. Invalid values are dropped rather than rejected, so a
 * hand-edited or stale link degrades to the nearest valid state. B-130: the
 * free-time search is gone, so its old params (`preset`, `month`, `windows`,
 * `from`/`to` without `trip`) are ignored and land on the plain calendar.
 */
export function parseQueryParams(qs: string): QueryParams {
  const sp = new URLSearchParams(qs)
  const out: QueryParams = {}
  const raw = sp.get('trip')
  const trip = Number(raw)
  if (!raw || !Number.isInteger(trip) || trip < TRIP_MIN || trip > TRIP_MAX) return out
  out.trip = trip
  if (sp.get('lenient') === '1') out.lenient = true
  const ahead = Number(sp.get('ahead'))
  // B-131: `trip` wins over `from`/`to`, which alone once meant the free-time search.
  const from = sp.get('from') ?? ''
  const to = sp.get('to') ?? ''
  if (isYmd(from) && isYmd(to)) [out.from, out.to] = from <= to ? [from, to] : [to, from]
  else if ((SEARCH_AHEAD as readonly number[]).includes(ahead)) out.ahead = ahead
  if (sp.get('both') === '1') out.both = true
  return out
}

/** A real calendar date as yyyy-MM-dd. */
function isYmd(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(s + 'T00:00:00Z')
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

/** Serialize in a fixed key order, so equal states give equal strings. */
export function serializeQueryParams(p: QueryParams): string {
  if (!p.trip) return ''
  const sp = new URLSearchParams()
  sp.set('trip', String(p.trip))
  if (p.lenient) sp.set('lenient', '1')
  if (p.from && p.to) {
    sp.set('from', p.from)
    sp.set('to', p.to)
  } else if (p.ahead) sp.set('ahead', String(p.ahead))
  if (p.both) sp.set('both', '1')
  return sp.toString()
}
