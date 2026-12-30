import { useSyncExternalStore } from 'react'
import { DEFAULT_WINDOWS, type Windows } from '../lib/availability'
import type { Budget } from '../lib/budgets'
import { BANK_HOLIDAYS_ID } from '../lib/builtinCalendars'
import { isMetricIcon, toMetricIcon } from '../lib/metricIcons'
import { DEFAULT_DAYLIGHT, type DaylightStops } from '../lib/freeFill'
import { parseHistoryImport, type MonthlyRecord } from '../lib/snapshots'
import { snapAppearanceTokens } from '../lib/appearanceChoices'
import { TRIP_SORTS, type TripSort } from '../lib/trips'

export interface MetricRule {
  id: string
  name: string
  keyword: string
  icon: string
  matchDescription: boolean
  /** Calendars this rule counts on. Empty/undefined = all blocking calendars. */
  calendarIds?: string[]
  /** When true, matched events block time on the Free/Check views even if marked "Free". */
  blocking?: boolean
  /** Override the global all-day rule for matched events. Undefined = inherit. */
  allDay?: 'block' | 'free'
  /** Target rhythm (B-20): "3× a week" (count per `every` weeks) or "every N days/weeks". Undefined = plain counter. */
  cadence?: Cadence
}

/** A rule's target rhythm; see src/lib/rituals.ts. `count` makes it a per-period quota (weeks only). */
export interface Cadence {
  every: number
  unit: 'days' | 'weeks'
  count?: number
}

/** Factors the date-candidate ranking can be ordered by (see rankDateCandidates). */
export type DateRankFactor = 'partnerOff' | 'isolation' | 'dayType' | 'overlap'

/** Canonical factor set + the default precedence (highest priority first). */
export const DATE_RANK_FACTORS: DateRankFactor[] = ['partnerOff', 'isolation', 'dayType', 'overlap']

export interface Settings {
  /** Shape version of the stored/exported object; bump with a new step in MIGRATIONS (B-04). */
  settingsVersion: number
  clientId: string
  blockingCalendarIds: string[]
  /** Subset of blocking calendars treated as "work" — see FreePage / adjustForWork. */
  workCalendarIds: string[]
  /** Calendars whose events give notes like "2 days before Memorial Day" (notes only since B-50). */
  holidayCalendarIds: string[]
  /**
   * Calendars whose all-day events are days you don't work (B-50): those
   * weekdays cost no leave on a trip, and work shifts on them block (B-31).
   * May include the built-in BANK_HOLIDAYS_ID.
   */
  dayOffCalendarIds: string[]
  /** Calendars whose events are listed in the selected-day schedule on the Free view (empty = none). */
  dayEventCalendarIds: string[]
  theme: 'dark' | 'light'
  windows: Windows
  /** Earliest clock time ("HH:mm") shown on the Free view's availability bars. */
  dayStart: string
  /** Floor for the Free view horizon (days). Horizon never shrinks below this. */
  minHorizonDays: number
  /** Ceiling for the Free view horizon (days). Horizon never exceeds this. */
  maxHorizonDays: number
  /** Calendars whose latest event anchors the Free view horizon (empty = floor only). */
  horizonCalendarIds: string[]
  freeSlotCount: number
  /** How many top picks to surface for the focused week (the "★ Top picks" drill-down). */
  freeSlotCountWeek: number
  /** ±days window of concern when scoring how isolated a pick is from other blocking events. */
  isolationWindowDays: number
  /** Whether weekends break ties when ranking the top free days. */
  favorWeekends: boolean
  /** Fraction of a window that must be open for it to count as a free slot. */
  freeThreshold: number
  /** Whether all-day events count as busy time (keyword rules can override per-rule). */
  blockAllDayEvents: boolean
  /** Calendars whose all-day events block time even when blockAllDayEvents is off. */
  allDayBlockingCalendarIds: string[]
  metricRules: MetricRule[]
  /** Per-metric calendar highlight color, keyed by metric key ('evenings', 'weekend', 'rule:<id>'). */
  metricColors: Record<string, string>
  /** Overrides for the app's configurable design tokens, keyed by designTokens entry key. */
  tokens: Record<string, string>
  /**
   * Free-time tint (B-98): a hex colour for the Milky free-time blocks, or ''
   * for plain grey. Separate from the button accent (`tokens['accent.primary']`).
   */
  freeTint: string
  /** How free-time blocks are drawn (B-99, B-100): Milky (default), Glass or Daylight. */
  freeFinish: FreeFinish
  /**
   * Daylight's sky (B-100): morning, midday, afternoon and evening colours,
   * kept separately for the light and dark themes.
   */
  daylightStops: DaylightStops

  /** Relationship mode: surfaces a partner's availability on the Free view (see relationship.ts). */
  relationshipMode: boolean
  /** Partner's display name, used in relationship labels (blank → "Partner"). */
  partnerName: string
  /** Whether date candidates lean toward weekends, weekdays, or neither. */
  datePreference: 'weekend' | 'weekday' | 'either'
  /** Whether date candidates prioritize days the partner is off work. */
  dateFavorPartnerOff: boolean
  /**
   * Whether the "top free days" picks lean toward times the partner is busy, so
   * solo time lands while they're occupied and mutual-free time stays open. Soft
   * tiebreaker (see rankFreeDays); only active when relationshipMode is on.
   */
  freeFavorPartnerBusy: boolean
  /** Precedence of the date-ranking factors, highest priority first. */
  dateRankOrder: DateRankFactor[]
  /** All of the partner's busy calendars — drives mutual free time + date-candidate isolation. */
  partnerBlockingCalendarIds: string[]
  /** Subset of the partner's calendars treated as "work" — drives the "not working" overlay. */
  partnerWorkCalendarIds: string[]
  /** Shared calendars whose events block BOTH partners (e.g. a joint events calendar). */
  jointCalendarIds: string[]
  /** Minimum mutual free hours for a day to count as "overlapping free time" (button 2). */
  overlapMinHours: number
  /** Minimum mutual free hours for a day to be a date candidate (button 3). */
  dateMinHours: number
  /** How many date candidates to surface (button 3). */
  dateCandidateCount: number
  /** Which metric rule's matches count as an already-scheduled date (excludes that week). */
  dateRuleId: string
  /** Whether the Free-page relationship card is expanded (remembered across reloads). */
  relationshipPanelOpen: boolean
  /** Calendar a booked date is written to (blank → first joint, then first blocking). */
  dateTargetCalendarId: string
  /** Title for a booked date — keep a date keyword in it so the week self-excludes. */
  dateEventTitle: string
  /** Calendar a quick-block hold is written to (blank → first blocking calendar). B-07. */
  holdTargetCalendarId: string
  /** Default title for a quick-block hold. */
  holdEventTitle: string
  /** Free-time floors the Free view defends (B-15). Protect holds use the hold settings above. */
  budgets: Budget[]
  /**
   * Where you work (B-60). Only hybrid uses the two home-day settings below;
   * onsite and remote count every weekday away as PTO.
   */
  workLocation: WorkLocation
  /** Hybrid home days per Mon–Sun week; they cost no leave on a trip (B-41). 0 = none. */
  homeDaysPerWeek: number
  /** Whether home days may fall on consecutive workdays (Fri→Mon counts; holidays skipped). */
  homeDaysBackToBack: boolean
  /** Time off balance in hours on `leaveBalanceDate` (B-42; hours since B-49). */
  leaveBalance: number
  /** yyyy-MM-dd the balance was entered; blank = balance tracking off. */
  leaveBalanceDate: string
  /** Hours of the balance carried over from last year. */
  leaveCarriedOver: number
  /** Hours accrued each period. */
  leaveAccrualAmount: number
  /** 'month' (on the 1st) or 'biweekly' (every 14 days from leaveAccrualStart). */
  leaveAccrualPeriod: string
  /** yyyy-MM-dd of one biweekly accrual. */
  leaveAccrualStart: string
  /** Most hours that carry into a new year, as typed; blank = no limit. */
  leaveCarryLimit: string
  /** yyyy-MM-dd picked for the carry-over expiry; only its month and day count (repeats yearly). Blank = never. */
  leaveCarryExpiry: string
  /** Hours one leave day on a trip takes (B-49). */
  leaveHoursPerDay: number
  /** Comma-separated words that mark planned time off on your own and joint calendars. */
  leaveWords: string
  /** Getaway card order: 'best' | 'leastPto' | 'soonest' (B-92). */
  tripSort: TripSort
}

export type WorkLocation = 'onsite' | 'hybrid' | 'remote'
/** Free-time finishes on offer (B-99, B-100). */
export const FREE_FINISHES = ['milky', 'glass', 'daylight'] as const
export type FreeFinish = (typeof FREE_FINISHES)[number]
export const WORK_LOCATIONS: readonly WorkLocation[] = ['onsite', 'hybrid', 'remote']

/**
 * The home-day rules the PTO engine uses (B-60): hybrid's own settings, or no
 * home days on onsite and remote, so every weekday away costs PTO.
 */
export function leaveRules(s: Pick<Settings, 'workLocation' | 'homeDaysPerWeek' | 'homeDaysBackToBack'>) {
  return {
    homeDaysPerWeek: s.workLocation === 'hybrid' ? s.homeDaysPerWeek : 0,
    homeDaysBackToBack: s.homeDaysBackToBack,
  }
}

/** Current settings shape version. A higher version in an import means a newer app made it. */
export const SETTINGS_VERSION = 8

export const DEFAULT_SETTINGS: Settings = {
  settingsVersion: SETTINGS_VERSION,
  clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '',
  blockingCalendarIds: [],
  workCalendarIds: [],
  holidayCalendarIds: [],
  dayOffCalendarIds: [BANK_HOLIDAYS_ID],
  dayEventCalendarIds: [],
  theme: 'dark',
  windows: DEFAULT_WINDOWS,
  dayStart: '08:00',
  minHorizonDays: 45,
  maxHorizonDays: 90,
  horizonCalendarIds: [],
  freeSlotCount: 10,
  freeSlotCountWeek: 3,
  isolationWindowDays: 3,
  favorWeekends: true,
  freeThreshold: 0.75,
  blockAllDayEvents: false,
  allDayBlockingCalendarIds: [],
  metricRules: [
    {
      id: 'date-nights',
      name: 'Planned dates',
      keyword: 'date',
      icon: 'heart',
      matchDescription: false,
      cadence: { every: 14, unit: 'days' },
    },
  ],
  metricColors: {},
  tokens: {},
  freeTint: '',
  freeFinish: 'milky',
  daylightStops: DEFAULT_DAYLIGHT,
  relationshipMode: false,
  partnerName: '',
  datePreference: 'weekend',
  dateFavorPartnerOff: true,
  freeFavorPartnerBusy: false,
  dateRankOrder: DATE_RANK_FACTORS,
  partnerBlockingCalendarIds: [],
  partnerWorkCalendarIds: [],
  jointCalendarIds: [],
  overlapMinHours: 2,
  dateMinHours: 3,
  dateCandidateCount: 3,
  dateRuleId: 'date-nights',
  relationshipPanelOpen: false,
  dateTargetCalendarId: '',
  dateEventTitle: 'Date',
  holdTargetCalendarId: '',
  holdEventTitle: 'Hold',
  budgets: [],
  workLocation: 'onsite',
  homeDaysPerWeek: 0,
  homeDaysBackToBack: true,
  leaveBalance: 0,
  leaveBalanceDate: '',
  leaveCarriedOver: 0,
  leaveAccrualAmount: 0,
  leaveAccrualPeriod: 'month',
  leaveAccrualStart: '',
  leaveCarryLimit: '',
  leaveCarryExpiry: '',
  leaveHoursPerDay: 8,
  leaveWords: 'PTO, OOO, vacation, trip',
  tripSort: 'best',
}

const STORAGE_KEY = 'scheddy.settings'

type Raw = Record<string, unknown>

/**
 * Shape migrations, indexed by the version they upgrade FROM: MIGRATIONS[0]
 * takes an unversioned (v0) object to v1. Each step is pure. Append a step and
 * bump SETTINGS_VERSION when a field is renamed or restructured.
 */
const MIGRATIONS: ((raw: Raw) => Raw)[] = [
  // v0 → v1: design-token overrides were once stored under `colors`; fold any
  // legacy map into `tokens` so existing customizations survive the rename.
  ({ colors, ...rest }) => ({
    ...rest,
    tokens: { ...(isPlainObject(colors) ? colors : {}), ...(isPlainObject(rest.tokens) ? rest.tokens : {}) },
  }),
  // v1 → v2: time budgets (B-15) arrive, empty.
  (raw) => ({ ...raw, budgets: Array.isArray(raw.budgets) ? raw.budgets : [] }),
  // v2 → v3: the date-rhythm number (`dateCadenceDays`, B-20 stage 2) becomes
  // the date rule's own cadence, so dates share the rituals rhythm model.
  foldDateCadence,
  // v3 → v4 (B-49): time off is kept in hours, and the carry-over expiry is a
  // picked date rather than MM-DD.
  leaveDaysToHours,
  // v4 → v5 (B-50): "Holiday" calendars stop meaning day off; that moves to
  // the Day off column, and the bank-holidays checkbox becomes the built-in calendar.
  splitDayOff,
  // v5 → v6 (B-97): metric emoji become line-icon names, and the untouched
  // default date title loses its emoji.
  emojiToIcons,
  // v6 → v7 (B-98): the accent coloured the free-time bars, so a saved custom
  // accent also becomes the new free-time tint.
  accentToFreeTint,
  // v7 → v8 (B-107): sizes become three choices each, the monospace font goes,
  // and the old "Default highlight" becomes the Top picks (and weekend) colour.
  appearanceChoices,
]

function appearanceChoices(raw: Raw): Raw {
  const tokens: Record<string, unknown> = isPlainObject(raw.tokens) ? { ...raw.tokens } : {}
  const colors: Record<string, unknown> = isPlainObject(raw.metricColors) ? { ...raw.metricColors } : {}
  const highlight = tokens['metric.default']
  if (typeof highlight === 'string' && HEX_COLOR.test(highlight)) {
    colors.picks ??= highlight
    colors.weekend ??= highlight
  }
  delete tokens['metric.default']
  return { ...raw, tokens: snapAppearanceTokens(tokens), metricColors: colors }
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i

function accentToFreeTint(raw: Raw): Raw {
  if (typeof raw.freeTint === 'string') return raw
  const accent = isPlainObject(raw.tokens) ? raw.tokens['accent.primary'] : undefined
  return { ...raw, freeTint: typeof accent === 'string' && HEX_COLOR.test(accent) ? accent : '' }
}

/** The default `dateEventTitle` before B-97. */
const LEGACY_DATE_TITLE = 'Date ❤️'

function emojiToIcons(raw: Raw): Raw {
  const out = { ...raw }
  if (Array.isArray(raw.metricRules)) {
    out.metricRules = raw.metricRules.map((r) => (isPlainObject(r) ? { ...r, icon: toMetricIcon(r.icon) } : r))
  }
  if (raw.dateEventTitle === LEGACY_DATE_TITLE) out.dateEventTitle = DEFAULT_SETTINGS.dateEventTitle
  return out
}

function splitDayOff({ bankHolidaysOff, ...rest }: Raw): Raw {
  const holidays = Array.isArray(rest.holidayCalendarIds)
    ? rest.holidayCalendarIds.filter((id): id is string => typeof id === 'string')
    : []
  // The checkbox replaced the holiday calendars for leave, so it alone carries over.
  return { ...rest, dayOffCalendarIds: bankHolidaysOff === true ? [BANK_HOLIDAYS_ID] : holidays }
}

/** Hours in a workday that a B-42 balance in days converts at (the new setting's default). */
const LEGACY_HOURS_PER_DAY = 8

function leaveDaysToHours(raw: Raw): Raw {
  const out = { ...raw }
  const times = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * LEGACY_HOURS_PER_DAY * 100) / 100 : v)
  out.leaveBalance = times(raw.leaveBalance)
  out.leaveCarriedOver = times(raw.leaveCarriedOver)
  out.leaveAccrualAmount = times(raw.leaveAccrualAmount)
  if (typeof raw.leaveCarryLimit === 'string' && raw.leaveCarryLimit.trim() !== '') {
    const n = Number(raw.leaveCarryLimit)
    if (Number.isFinite(n)) out.leaveCarryLimit = String(times(n))
  }
  if (typeof raw.leaveCarryExpiry === 'string' && /^\d{2}-\d{2}$/.test(raw.leaveCarryExpiry.trim())) {
    out.leaveCarryExpiry = `${new Date().getFullYear()}-${raw.leaveCarryExpiry.trim()}`
  }
  for (const k of ['leaveBalance', 'leaveCarriedOver', 'leaveAccrualAmount'] as const) if (out[k] === undefined) delete out[k]
  return out
}

/** `dateCadenceDays` default before v3: a stored blob without the key meant 14. */
const LEGACY_DATE_CADENCE_DAYS = 14

function foldDateCadence({ dateCadenceDays, ...rest }: Raw): Raw {
  const days =
    typeof dateCadenceDays === 'number' && Number.isFinite(dateCadenceDays)
      ? Math.min(365, Math.max(0, Math.floor(dateCadenceDays)))
      : LEGACY_DATE_CADENCE_DAYS
  // Before v3 the date rhythm only ever showed in relationship mode. Solo, or
  // with the nudge off (0), nobody saw it, so no rule gains a rhythm here.
  const nudged = rest.relationshipMode === true && days > 0
  if (!Array.isArray(rest.metricRules)) {
    // No stored rules → the defaults apply. They carry a 14-day date rhythm,
    // so strip it when the old nudge wasn't showing, and match a custom number.
    const defaults = DEFAULT_SETTINGS.metricRules.map((r): MetricRule => {
      if (r.id !== DEFAULT_SETTINGS.dateRuleId) return r
      if (nudged) return { ...r, cadence: { every: days, unit: 'days' } }
      const bare = { ...r }
      delete bare.cadence
      return bare
    })
    return days === LEGACY_DATE_CADENCE_DAYS && nudged ? rest : { ...rest, metricRules: defaults }
  }
  if (!nudged) return rest
  const rules = rest.metricRules as unknown[]
  const isRule = (r: unknown): r is Raw => isPlainObject(r)
  const text = (v: unknown) => (typeof v === 'string' ? v : '')
  // The named rule, else a date-looking one. Unlike resolveDateRule there's no
  // first-rule fallback: that rule ("Trips", "Gym") isn't about dates, and a
  // rhythm on it would show up in Settings uninvited.
  const target =
    rules.find((r) => isRule(r) && r.id === rest.dateRuleId) ??
    rules.find((r) => isRule(r) && (/date/i.test(text(r.name)) || /date/i.test(text(r.keyword))))
  if (!isRule(target) || isPlainObject(target.cadence)) return rest
  return {
    ...rest,
    metricRules: rules.map((r) => (r === target ? { ...target, cadence: { every: days, unit: 'days' } } : r)),
  }
}

/**
 * Keep only well-formed budgets (B-15): a hand-edited or partly broken import
 * drops the bad entries instead of crashing the rail.
 */
function sanitizeBudgets(list: unknown[]): Budget[] {
  const out: Budget[] = []
  for (const b of list) {
    if (!isPlainObject(b)) continue
    const { id, name, window, min, per } = b
    if (typeof id !== 'string' || !id || typeof window !== 'string' || !window) continue
    if (typeof min !== 'number' || !Number.isFinite(min) || min < 1) continue
    if (per !== 'week' && per !== 'month') continue
    out.push({ id, name: typeof name === 'string' ? name : '', window, min: Math.floor(min), per })
  }
  return out
}

function isPlainObject(v: unknown): v is Raw {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Each theme's four sky colours, or that theme's Daylight preset when they aren't four hex colours. */
function sanitizeDaylight(raw: unknown): DaylightStops {
  const r = isPlainObject(raw) ? (raw as Raw) : {}
  const pick = <T extends 'light' | 'dark'>(t: T): DaylightStops[T] => {
    const v = r[t]
    return Array.isArray(v) && v.length === 4 && v.every((c) => typeof c === 'string' && HEX_COLOR.test(c))
      ? (v.map((c: string) => c.toLowerCase()) as DaylightStops[T])
      : DEFAULT_DAYLIGHT[t]
  }
  return { light: pick('light'), dark: pick('dark') }
}

/** Same JSON kind as the default value (array / object / string / number / boolean). */
function sameKind(value: unknown, def: unknown): boolean {
  if (Array.isArray(def)) return Array.isArray(value)
  if (isPlainObject(def)) return isPlainObject(value)
  return typeof value === typeof def
}

/**
 * Run migrations, then merge over DEFAULT_SETTINGS leniently: unknown keys are
 * dropped, keys whose value has the wrong JSON kind fall back to the default,
 * missing keys are defaulted. Shared by load (localStorage) and import.
 */
function normalize(parsed: Raw): Settings {
  const fromVersion = typeof parsed.settingsVersion === 'number' ? parsed.settingsVersion : 0
  let raw = parsed
  for (let v = fromVersion; v < MIGRATIONS.length; v++) raw = MIGRATIONS[v](raw)

  const out: Settings = { ...DEFAULT_SETTINGS }
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
    // Values are taken whole, not deep-merged: `windows` in particular is
    // user-owned (add/remove), so merging defaults back in would resurrect a
    // removed default window on reload.
    if (key in raw && sameKind(raw[key], DEFAULT_SETTINGS[key])) {
      ;(out as unknown as Raw)[key] = raw[key]
    }
  }
  out.budgets = sanitizeBudgets(out.budgets)
  // B-97: whatever got stored, every rule draws an icon from the set.
  out.metricRules = out.metricRules.map((r) => (isPlainObject(r) && !isMetricIcon(r.icon) ? { ...r, icon: toMetricIcon(r.icon) } : r))
  // B-118: the untouched default "Date nights" is now "Planned dates"; a name the user typed stays.
  out.metricRules = out.metricRules.map((r) => (isPlainObject(r) && r.name === 'Date nights' ? { ...r, name: 'Planned dates' } : r))
  out.homeDaysPerWeek = Number.isFinite(out.homeDaysPerWeek) ? Math.min(5, Math.max(0, Math.floor(out.homeDaysPerWeek))) : 0
  // B-60: settings saved before the toggle read as hybrid when they had home days.
  if (!WORK_LOCATIONS.includes(raw.workLocation as WorkLocation)) {
    out.workLocation = out.homeDaysPerWeek > 0 ? 'hybrid' : 'onsite'
  }
  if (out.freeTint && !HEX_COLOR.test(out.freeTint)) out.freeTint = ''
  if (!FREE_FINISHES.includes(out.freeFinish)) out.freeFinish = DEFAULT_SETTINGS.freeFinish
  out.daylightStops = sanitizeDaylight(out.daylightStops)
  if (!TRIP_SORTS.includes(out.tripSort)) out.tripSort = DEFAULT_SETTINGS.tripSort
  out.settingsVersion = SETTINGS_VERSION
  return out
}

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed: unknown = JSON.parse(raw)
    return isPlainObject(parsed) ? normalize(parsed) : DEFAULT_SETTINGS
  } catch {
    return DEFAULT_SETTINGS
  }
}

/**
 * Settings as pretty JSON for backup / moving to another device (B-04). The
 * OAuth token lives under a separate key and is never included. `clientId` is
 * left out when it is the build's baked-in env value (the other device's build
 * has it too); a hand-entered one is kept, since a new device needs it to sign in.
 */
export function serializeSettings(s: Settings, history?: MonthlyRecord[]): string {
  const baked = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''
  const { clientId, ...rest } = s
  const base = clientId && clientId !== baked ? { ...rest, clientId } : rest
  // Optional metric history (B-28); settings-only files stay valid.
  const out = history?.length ? { ...base, history: { monthly: history } } : base
  return JSON.stringify(out, null, 2)
}

export type ImportResult = { ok: true; settings: Settings; history: MonthlyRecord[] } | { ok: false; error: string }

/**
 * Validate + migrate an exported settings file without applying it. Lenient
 * per key (see normalize) but rejects input that isn't a scheddy settings
 * object at all, or one written by a newer version of the app. A file with no
 * clientId keeps `current`'s, so importing never signs a device out of its own
 * client ID.
 */
export function parseSettingsImport(json: string, current: Settings): ImportResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return { ok: false, error: 'That isn’t valid JSON.' }
  }
  if (!isPlainObject(parsed)) return { ok: false, error: 'That isn’t a scheddy settings file.' }
  const known = Object.keys(parsed).filter((k) => k in DEFAULT_SETTINGS || k === 'colors')
  if (known.length === 0) return { ok: false, error: 'That isn’t a scheddy settings file.' }
  if (typeof parsed.settingsVersion === 'number' && parsed.settingsVersion > SETTINGS_VERSION) {
    return { ok: false, error: 'These settings come from a newer version of scheddy. Update this one first.' }
  }
  const settings = normalize(parsed)
  if (typeof parsed.clientId !== 'string' || !parsed.clientId) settings.clientId = current.clientId
  return { ok: true, settings, history: parseHistoryImport(parsed) }
}

let current: Settings = loadSettings()
const listeners = new Set<() => void>()

export function getSettings(): Settings {
  return current
}

export function updateSettings(patch: Partial<Settings>): void {
  current = { ...current, ...patch }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(current))
  listeners.forEach((l) => l())
}

/** Current settings as an export file's contents. */
export function exportSettings(history?: MonthlyRecord[]): string {
  return serializeSettings(current, history)
}

/** Validate and apply an exported settings file, replacing every setting. Untouched on error. */
export function importSettings(
  json: string,
): { ok: true; history: MonthlyRecord[] } | { ok: false; error: string } {
  const result = parseSettingsImport(json, current)
  if (!result.ok) return result
  updateSettings(result.settings)
  return { ok: true, history: result.history }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const settings = useSyncExternalStore(subscribe, getSettings)
  return [settings, updateSettings]
}
