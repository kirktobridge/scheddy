/**
 * URL state (B-03): a hash scheme with no router dependency. Two routes:
 *
 *   #/                 the canvas (also the fallback for an empty or unknown hash)
 *   #/settings         Settings
 *   #/settings/<tab>   Settings open on one tab (B-43), e.g. #/settings/metrics
 *
 * The canvas encodes its query layer (B-24) as params on `#/`, so a range can be
 * linked or bookmarked:
 *
 *   #/?preset=weekend
 *   #/?month=2027-01
 *   #/?from=2026-12-20&to=2026-12-27
 *   #/?trip=3&lenient=1&ahead=180
 *   ...&windows=morning,evening&both=1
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

export type Preset = 'today' | 'tomorrow' | 'weekend' | 'nextweek' | 'month'

export const QUERY_PRESETS: { id: Preset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'tomorrow', label: 'Tomorrow' },
  { id: 'weekend', label: 'This weekend' },
  { id: 'nextweek', label: 'Next week' },
  { id: 'month', label: 'This month' },
]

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

/** The canvas query layer as it appears in the URL. Absent fields = defaults. */
export interface QueryParams {
  preset?: Preset
  /** yyyy-MM */
  month?: string
  /** Custom range, yyyy-MM-dd. Present together (to defaults to from on parse). */
  from?: string
  to?: string
  /** Window filter; absent = every configured window. */
  windows?: string[]
  /** "Both of us" (relationship mode). */
  both?: boolean
  /** Getaway mode (B-17): trip length in days, TRIP_MIN..TRIP_MAX. */
  trip?: number
  /** Getaway lenient mode: short events don't block a day. */
  lenient?: boolean
  /** Getaway search length in days (B-52), one of SEARCH_AHEAD; absent = the canvas horizon. */
  ahead?: number
}

export const TRIP_MIN = 2
export const TRIP_MAX = 14
/** Getaway "Search ahead" choices in days (B-52), besides the canvas horizon. */
export const SEARCH_AHEAD = [30, 60, 90, 180, 365] as const

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const PRESET_IDS = new Set<string>(QUERY_PRESETS.map((p) => p.id))

/**
 * Parse the canvas params. Invalid values are dropped rather than rejected, so a
 * hand-edited or stale link degrades to the nearest valid state. At most one mode
 * survives, in the order preset > month > from/to > trip.
 */
export function parseQueryParams(qs: string): QueryParams {
  const sp = new URLSearchParams(qs)
  const out: QueryParams = {}
  const preset = sp.get('preset')
  const month = sp.get('month')
  const from = sp.get('from')
  const to = sp.get('to')
  if (preset && PRESET_IDS.has(preset)) out.preset = preset as Preset
  else if (month && MONTH.test(month)) out.month = month
  else if (from && DAY.test(from)) {
    out.from = from
    out.to = to && DAY.test(to) ? to : from
  } else {
    const trip = Number(sp.get('trip'))
    if (Number.isInteger(trip) && trip >= TRIP_MIN && trip <= TRIP_MAX) {
      out.trip = trip
      if (sp.get('lenient') === '1') out.lenient = true
      const ahead = Number(sp.get('ahead'))
      if ((SEARCH_AHEAD as readonly number[]).includes(ahead)) out.ahead = ahead
    }
  }
  const windows = sp.get('windows')
  if (windows) {
    const keys = windows.split(',').map((k) => k.trim()).filter(Boolean)
    if (keys.length) out.windows = keys
  }
  if (sp.get('both') === '1') out.both = true
  return out
}

/** Serialize in a fixed key order, so equal states give equal strings. */
export function serializeQueryParams(p: QueryParams): string {
  const sp = new URLSearchParams()
  if (p.preset) sp.set('preset', p.preset)
  else if (p.month) sp.set('month', p.month)
  else if (p.from) {
    sp.set('from', p.from)
    sp.set('to', p.to ?? p.from)
  } else if (p.trip) {
    sp.set('trip', String(p.trip))
    if (p.lenient) sp.set('lenient', '1')
    if (p.ahead) sp.set('ahead', String(p.ahead))
  }
  if (p.windows?.length) sp.set('windows', p.windows.join(','))
  if (p.both) sp.set('both', '1')
  // Commas in window lists read better unescaped and are safe in a hash.
  return sp.toString().replace(/%2C/g, ',')
}
