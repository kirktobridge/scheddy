import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { addDays, differenceInCalendarDays, format, startOfDay } from 'date-fns'
import { parseQueryParams, SEARCH_AHEAD, serializeQueryParams, TRIP_MAX, TRIP_MIN, type QueryParams } from '../lib/hashRoute'

export { SEARCH_AHEAD, TRIP_MAX, TRIP_MIN } from '../lib/hashRoute'

/**
 * The canvas query layer. B-130: the free-time search (presets, months, picked
 * dates, time-of-day filter) was removed, so the only query left is the Travel
 * Planner (`getaway`, B-17): consecutive clear days across the search range.
 */
export type QueryMode = { kind: 'idle' } | { kind: 'getaway' }

/** Two-way binding between the query layer and the URL's canvas params. */
export interface QueryUrl {
  /** Current params string (without '?'). */
  params: string
  /** Called with the new params string when the query changes here. */
  onChange: (params: string) => void
}

const modeFromParams = (p: QueryParams): QueryMode => (p.trip ? { kind: 'getaway' } : { kind: 'idle' })

export interface AheadOption {
  /** Days from today; null = the canvas horizon. */
  value: number | null
  /** The end date alone, as the closed dropdown reads it ("Feb 24"). */
  short: string
  /** In the list: "Mar 31 (90 days)". */
  label: string
}

export interface QueryState {
  mode: QueryMode
  /** True while the Travel Planner is open. */
  active: boolean
  /** The trip search range, [tomorrow, end]; null when closed. */
  range: [Date, Date] | null
  /** Together (relationship mode): search mutual-free days. */
  bothOfUs: boolean
  /** Trip length in days (TRIP_MIN..TRIP_MAX). */
  tripDays: number
  /** Short (< 1 h) events don't block a day. */
  lenient: boolean
  /**
   * "When" (B-52): days from today the trip search runs to, one of
   * SEARCH_AHEAD; null = the canvas horizon.
   */
  searchAhead: number | null
  /** When choices, the canvas horizon (value null) first, each naming its end date. */
  aheadOptions: AheadOption[]
  setGetaway: () => void
  setTripDays: (n: number) => void
  setLenient: (v: boolean) => void
  setSearchAhead: (days: number | null) => void
  setBothOfUs: (v: boolean) => void
  clear: () => void
}

/**
 * State for the Travel Planner, a lens over the Free canvas. Closed = today's
 * calendar behaviour; open resolves the trip search range the page uses.
 *
 * `maxMs` is the canvas's last valid day (startMs + lookahead). A When choice may
 * pass it; the page widens the canvas and its fetch to match.
 */
export function useQueryMode(nowMs: number, maxMs: number, url?: QueryUrl): QueryState {
  const now = useMemo(() => new Date(nowMs), [nowMs])
  // Initial state comes from the URL (B-03), so a linked trip opens the planner.
  const [initial] = useState(() => parseQueryParams(url?.params ?? ''))
  const [mode, setMode] = useState<QueryMode>(() => modeFromParams(initial))
  const [bothOfUs, setBothOfUs] = useState(() => !!initial.both)
  const [tripDays, setTripDaysRaw] = useState(() => initial.trip ?? 3)
  const [lenient, setLenient] = useState(() => !!initial.lenient)
  const [searchAhead, setSearchAhead] = useState<number | null>(() => initial.ahead ?? null)
  const aheadOptions = useMemo((): AheadOption[] => {
    const to = (n: number) => format(addDays(startOfDay(now), n), 'MMM d')
    const horizonDays = differenceInCalendarDays(new Date(maxMs), startOfDay(now))
    return [
      { value: null, short: to(horizonDays), label: `${to(horizonDays)} (${horizonDays} days)` },
      ...SEARCH_AHEAD.map((n) => ({ value: n, short: to(n), label: `${to(n)} (${n} days)` })),
    ]
  }, [now, maxMs])

  const range = useMemo((): [Date, Date] | null => {
    if (mode.kind === 'idle') return null
    // Today is already under way, so trips start tomorrow at the earliest.
    const start = startOfDay(addDays(now, 1))
    if (searchAhead) return [start, addDays(startOfDay(now), searchAhead)]
    const end = new Date(maxMs)
    return end.getTime() < start.getTime() ? [start, start] : [start, end]
  }, [mode, now, maxMs, searchAhead])

  // URL sync (B-03). `synced` is the last params string the state and URL agreed
  // on, so each side only reacts to a change that came from the other.
  const serialized = useMemo(
    () =>
      mode.kind === 'getaway'
        ? serializeQueryParams({ trip: tripDays, lenient: lenient || undefined, ahead: searchAhead ?? undefined, both: bothOfUs || undefined })
        : '',
    [mode, bothOfUs, tripDays, lenient, searchAhead],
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
    if (p.trip) {
      setTripDaysRaw(p.trip)
      setLenient(!!p.lenient)
      setSearchAhead(p.ahead ?? null)
      setBothOfUs(!!p.both)
    }
  }, [urlParams])

  // The state changed here: write it back (replace, not push).
  useEffect(() => {
    if (!onUrlChange || serialized === synced.current) return
    synced.current = serialized
    onUrlChange(serialized)
  }, [serialized, onUrlChange])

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
    bothOfUs,
    tripDays,
    lenient,
    searchAhead,
    aheadOptions,
    setGetaway,
    setTripDays,
    setLenient,
    setSearchAhead,
    setBothOfUs,
    clear,
  }
}
