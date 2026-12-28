import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  endOfDay,
  endOfMonth,
  format,
  isSaturday,
  isSunday,
  nextMonday,
  nextSaturday,
  startOfDay,
  startOfMonth,
} from 'date-fns'
import { windowKeys, type WindowKey, type Windows } from '../lib/availability'
import { parseQueryParams, SEARCH_AHEAD, serializeQueryParams, TRIP_MAX, TRIP_MIN, type Preset, type QueryParams } from '../lib/hashRoute'

export { QUERY_PRESETS, SEARCH_AHEAD, TRIP_MAX, TRIP_MIN, type Preset } from '../lib/hashRoute'

export type QueryMode =
  | { kind: 'idle' }
  | { kind: 'preset'; preset: Preset }
  | { kind: 'month'; iso: string }
  | { kind: 'custom' }
  /** Trip finder (B-17): consecutive clear days across the whole horizon. */
  | { kind: 'getaway' }

function presetRange(preset: Preset, now: Date): [Date, Date] {
  switch (preset) {
    case 'today':
      return [startOfDay(now), endOfDay(now)]
    case 'tomorrow': {
      const t = addDays(now, 1)
      return [startOfDay(t), endOfDay(t)]
    }
    case 'weekend': {
      if (isSunday(now)) return [startOfDay(now), endOfDay(now)]
      const sat = isSaturday(now) ? now : nextSaturday(now)
      return [startOfDay(sat), endOfDay(addDays(startOfDay(sat), 1))]
    }
    case 'nextweek': {
      const mon = nextMonday(now)
      return [startOfDay(mon), endOfDay(addDays(mon, 6))]
    }
    case 'month':
      return [startOfDay(now), endOfMonth(now)]
  }
}

/** Two-way binding between the query layer and the URL's canvas params. */
export interface QueryUrl {
  /** Current params string (without '?'). */
  params: string
  /** Called with the new params string when the query changes here. */
  onChange: (params: string) => void
}

function modeFromParams(p: QueryParams): QueryMode {
  if (p.preset) return { kind: 'preset', preset: p.preset }
  if (p.month) return { kind: 'month', iso: p.month }
  if (p.from) return { kind: 'custom' }
  if (p.trip) return { kind: 'getaway' }
  return { kind: 'idle' }
}

/** URL windows, limited to configured ones in configured order; none valid = all. */
function filterFromParams(p: QueryParams, winKeys: WindowKey[]): WindowKey[] {
  const picked = winKeys.filter((k) => p.windows?.includes(k))
  return picked.length ? picked : winKeys
}

export interface QueryState {
  mode: QueryMode
  /** True while a query is active (mode !== idle) — the canvas is in query mode. */
  active: boolean
  /** Resolved query range, clamped to the canvas horizon [today, maxDate]; null when idle. */
  range: [Date, Date] | null
  windowFilter: WindowKey[]
  /** Relationship-mode "Both of us" toggle: compute against mutual-free time. */
  bothOfUs: boolean
  customStart: string
  customEnd: string
  /** Whole-month options within the canvas horizon (start..maxDate). */
  monthOptions: { iso: string; label: string }[]
  /** Getaway: trip length in days (TRIP_MIN..TRIP_MAX). */
  tripDays: number
  /** Getaway: short (< 1 h) events don't block a day. */
  lenient: boolean
  /**
   * Getaway "Search ahead" (B-52): days from today the trip search runs to, one
   * of SEARCH_AHEAD; null = the canvas horizon ("Calendar").
   */
  searchAhead: number | null
  /** Search ahead choices, "Calendar" (value null) first, each naming its end date. */
  aheadOptions: { value: number | null; label: string }[]
  setPreset: (preset: Preset) => void
  setMonth: (iso: string) => void
  setCustom: () => void
  setCustomStart: (v: string) => void
  setCustomEnd: (v: string) => void
  setGetaway: () => void
  setTripDays: (n: number) => void
  setLenient: (v: boolean) => void
  setSearchAhead: (days: number | null) => void
  toggleWindow: (key: WindowKey) => void
  setBothOfUs: (v: boolean) => void
  clear: () => void
}

/**
 * State for the query layer that replaced CheckPage (B-24): a lens over the Free
 * canvas rather than a separate page. Idle = today's calendar behavior; an active
 * query resolves a date range (clamped to the canvas horizon) that the page uses
 * to filter and highlight the calendar and to list matching free slots.
 *
 * `maxMs` is the canvas's last valid day (startMs + lookahead); ranges never
 * extend past it, so the query always operates on already-loaded data — one fetch,
 * no separate range fetch as CheckPage did.
 */
export function useQueryMode(nowMs: number, maxMs: number, windows: Windows, url?: QueryUrl): QueryState {
  const winKeys = useMemo(() => windowKeys(windows), [windows])
  const now = useMemo(() => new Date(nowMs), [nowMs])
  // Initial state comes from the URL (B-03), so a linked range opens already active.
  const [initial] = useState(() => parseQueryParams(url?.params ?? ''))
  const [mode, setMode] = useState<QueryMode>(() => modeFromParams(initial))
  const [customStart, setCustomStart] = useState(() => initial.from ?? format(now, 'yyyy-MM-dd'))
  const [customEnd, setCustomEnd] = useState(() => initial.to ?? format(addDays(now, 7), 'yyyy-MM-dd'))
  const [windowFilter, setWindowFilter] = useState<WindowKey[]>(() => filterFromParams(initial, winKeys))
  const [bothOfUs, setBothOfUs] = useState(() => !!initial.both)
  const [tripDays, setTripDaysRaw] = useState(() => initial.trip ?? 3)
  const [lenient, setLenient] = useState(() => !!initial.lenient)
  const [searchAhead, setSearchAhead] = useState<number | null>(() => initial.ahead ?? null)
  const aheadOptions = useMemo(() => {
    const to = (n: number) => format(addDays(startOfDay(now), n), 'MMM d')
    const horizonDays = differenceInCalendarDays(new Date(maxMs), startOfDay(now))
    return [
      { value: null, label: `Calendar (${horizonDays} days, to ${to(horizonDays)})` },
      ...SEARCH_AHEAD.map((n) => ({ value: n, label: `${n} days (to ${to(n)})` })),
    ]
  }, [now, maxMs])

  // Keep the window filter consistent as the configured windows change.
  useEffect(() => {
    setWindowFilter((cur) => {
      const next = winKeys.filter((k) => cur.includes(k))
      return next.length ? next : winKeys
    })
  }, [winKeys])

  const monthOptions = useMemo(() => {
    const out: { iso: string; label: string }[] = []
    const last = startOfMonth(new Date(maxMs))
    for (let m = startOfMonth(now); m.getTime() <= last.getTime(); m = addMonths(m, 1)) {
      out.push({ iso: format(m, 'yyyy-MM'), label: format(m, 'MMMM yyyy') })
    }
    return out
  }, [now, maxMs])

  const range = useMemo((): [Date, Date] | null => {
    if (mode.kind === 'idle') return null
    let start: Date
    let end: Date
    if (mode.kind === 'preset') {
      ;[start, end] = presetRange(mode.preset, now)
    } else if (mode.kind === 'month') {
      const first = new Date(mode.iso + '-01T12:00:00')
      start = startOfMonth(first) < now ? startOfDay(now) : startOfMonth(first)
      end = endOfMonth(first)
    } else if (mode.kind === 'getaway') {
      // Today is already under way, so trips start tomorrow at the earliest.
      start = startOfDay(addDays(now, 1))
      // B-52: a Search ahead choice replaces the canvas horizon, and may pass it
      // (the page widens the canvas and its fetch to match).
      if (searchAhead) return [start, addDays(startOfDay(now), searchAhead)]
      end = new Date(maxMs)
    } else {
      start = startOfDay(new Date(customStart + 'T12:00:00'))
      const e = endOfDay(new Date(customEnd + 'T12:00:00'))
      end = e < start ? endOfDay(start) : e
    }
    // Clamp to the canvas horizon so the query always lands on loaded data.
    const lo = startOfDay(now).getTime()
    const cs = new Date(Math.max(start.getTime(), lo))
    const ce = new Date(Math.min(end.getTime(), maxMs))
    return ce.getTime() < cs.getTime() ? [cs, endOfDay(cs)] : [cs, ce]
  }, [mode, customStart, customEnd, now, maxMs, searchAhead])

  // URL sync (B-03). `synced` is the last params string the state and URL agreed
  // on, so each side only reacts to a change that came from the other.
  const serialized = useMemo(
    () =>
      serializeQueryParams({
        preset: mode.kind === 'preset' ? mode.preset : undefined,
        month: mode.kind === 'month' ? mode.iso : undefined,
        from: mode.kind === 'custom' ? customStart : undefined,
        to: mode.kind === 'custom' ? customEnd : undefined,
        // Every window on is the default, so it stays out of the URL.
        windows: windowFilter.length === winKeys.length ? undefined : windowFilter,
        both: bothOfUs || undefined,
        trip: mode.kind === 'getaway' ? tripDays : undefined,
        lenient: (mode.kind === 'getaway' && lenient) || undefined,
        ahead: (mode.kind === 'getaway' && searchAhead) || undefined,
      }),
    [mode, customStart, customEnd, windowFilter, winKeys, bothOfUs, tripDays, lenient, searchAhead],
  )
  const urlParams = url?.params
  const onUrlChange = url?.onChange
  const synced = useRef(urlParams ?? '')

  // The URL changed from outside (a pasted link, an edited hash): adopt it.
  useEffect(() => {
    if (urlParams === undefined || urlParams === synced.current) return
    synced.current = urlParams
    const p = parseQueryParams(urlParams)
    setMode(modeFromParams(p))
    if (p.from) setCustomStart(p.from)
    if (p.to) setCustomEnd(p.to)
    setWindowFilter(filterFromParams(p, winKeys))
    setBothOfUs(!!p.both)
    if (p.trip) {
      setTripDaysRaw(p.trip)
      setLenient(!!p.lenient)
      setSearchAhead(p.ahead ?? null)
    }
    // winKeys is read, not watched: a settings change shouldn't re-apply the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlParams])

  // The state changed here: write it back (replace, not push).
  useEffect(() => {
    if (!onUrlChange || serialized === synced.current) return
    synced.current = serialized
    onUrlChange(serialized)
  }, [serialized, onUrlChange])

  const toggleWindow = useCallback(
    (key: WindowKey) =>
      setWindowFilter((cur) => {
        const next = cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]
        return next.length === 0 ? cur : winKeys.filter((k) => next.includes(k))
      }),
    [winKeys],
  )

  const setPreset = useCallback((preset: Preset) => setMode({ kind: 'preset', preset }), [])
  const setMonth = useCallback((iso: string) => setMode({ kind: 'month', iso }), [])
  const setCustom = useCallback(() => setMode({ kind: 'custom' }), [])
  const setGetaway = useCallback(() => setMode({ kind: 'getaway' }), [])
  const setTripDays = useCallback(
    (n: number) => setTripDaysRaw(Math.min(TRIP_MAX, Math.max(TRIP_MIN, Math.round(n)))),
    [],
  )
  const clear = useCallback(() => setMode({ kind: 'idle' }), [])

  return {
    mode,
    active: mode.kind !== 'idle',
    range,
    windowFilter,
    bothOfUs,
    customStart,
    customEnd,
    monthOptions,
    tripDays,
    lenient,
    searchAhead,
    aheadOptions,
    setPreset,
    setMonth,
    setCustom,
    setCustomStart,
    setCustomEnd,
    setGetaway,
    setTripDays,
    setLenient,
    setSearchAhead,
    toggleWindow,
    setBothOfUs,
    clear,
  }
}
