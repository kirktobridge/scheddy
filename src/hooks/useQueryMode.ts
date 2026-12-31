import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { addDays, differenceInCalendarDays, format, startOfDay } from 'date-fns'
import { parseQueryParams, serializeQueryParams, TRIP_MAX, TRIP_MIN, type QueryParams } from '../lib/hashRoute'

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

/** B-131: the When range can't reach further than this many days from today. */
export const RANGE_MAX_DAYS = 365

/** A picked When range, yyyy-MM-dd, inclusive. */
export interface PickedRange {
  from: string
  to: string
}

const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
const day = (iso: string) => new Date(iso + 'T00:00:00')

/** The picked range from a link: from/to, or an old `ahead` read as tomorrow..today+ahead. */
function pickedFromParams(p: QueryParams, now: Date): PickedRange | null {
  if (p.from && p.to) return { from: p.from, to: p.to }
  if (p.ahead) return { from: ymd(addDays(startOfDay(now), 1)), to: ymd(addDays(startOfDay(now), p.ahead)) }
  return null
}

/**
 * B-131: the trip search range for a picked When range. Trips start tomorrow at
 * the earliest, so a first day that has passed becomes tomorrow; a range wholly
 * past (or nothing picked) falls back to tomorrow..`maxMs`, the canvas horizon.
 * Nothing reaches past RANGE_MAX_DAYS from today. `picked` says whether the
 * picked range is in effect.
 */
export function resolveRange(
  picked: PickedRange | null,
  now: Date,
  maxMs: number,
): { range: [Date, Date]; picked: boolean } {
  const today = startOfDay(now)
  const start = addDays(today, 1)
  const limit = addDays(today, RANGE_MAX_DAYS)
  if (picked) {
    const from = day(picked.from) < start ? start : day(picked.from)
    const to = day(picked.to) > limit ? limit : day(picked.to)
    if (to >= start && from <= to) return { range: [from, to], picked: true }
  }
  const end = new Date(maxMs)
  return { range: [start, end.getTime() < start.getTime() ? start : end], picked: false }
}

export interface QueryState {
  mode: QueryMode
  /** True while the Travel Planner is open. */
  active: boolean
  /** The trip search range, [first, last] day; null when closed. */
  range: [Date, Date] | null
  /** True when the range is one the user picked, not the default (B-131). */
  rangePicked: boolean
  /** Together (relationship mode): search mutual-free days. */
  bothOfUs: boolean
  /** Trip length in days (TRIP_MIN..TRIP_MAX). */
  tripDays: number
  /** Short (< 1 h) events don't block a day. */
  lenient: boolean
  /**
   * Days from today to the picked range's last day, so the page can widen the
   * canvas to it (B-52, B-131); null = no range picked.
   */
  searchAhead: number | null
  setGetaway: () => void
  setTripDays: (n: number) => void
  setLenient: (v: boolean) => void
  /** Pick the When range (B-131); the two days may come in either order. */
  setRange: (a: Date, b: Date) => void
  /** Back to the default range, tomorrow to the canvas horizon. */
  resetRange: () => void
  setBothOfUs: (v: boolean) => void
  clear: () => void
}

/**
 * State for the Travel Planner, a lens over the Free canvas. Closed = today's
 * calendar behaviour; open resolves the trip search range the page uses.
 *
 * `maxMs` is the canvas's last valid day (startMs + lookahead). A picked range
 * may pass it; the page widens the canvas and its fetch to match.
 */
export function useQueryMode(nowMs: number, maxMs: number, url?: QueryUrl): QueryState {
  const now = useMemo(() => new Date(nowMs), [nowMs])
  // Initial state comes from the URL (B-03), so a linked trip opens the planner.
  const [initial] = useState(() => parseQueryParams(url?.params ?? ''))
  const [mode, setMode] = useState<QueryMode>(() => modeFromParams(initial))
  const [bothOfUs, setBothOfUs] = useState(() => !!initial.both)
  const [tripDays, setTripDaysRaw] = useState(() => initial.trip ?? 3)
  const [lenient, setLenient] = useState(() => !!initial.lenient)
  const [picked, setPicked] = useState<PickedRange | null>(() => pickedFromParams(initial, now))

  const resolved = useMemo(() => resolveRange(picked, now, maxMs), [picked, now, maxMs])
  const range = mode.kind === 'idle' ? null : resolved.range
  const rangePicked = mode.kind !== 'idle' && resolved.picked
  const searchAhead = rangePicked ? differenceInCalendarDays(resolved.range[1], startOfDay(now)) : null

  // URL sync (B-03). `synced` is the last params string the state and URL agreed
  // on, so each side only reacts to a change that came from the other.
  const serialized = useMemo(
    () =>
      mode.kind === 'getaway'
        ? serializeQueryParams({
            trip: tripDays,
            lenient: lenient || undefined,
            from: resolved.picked ? ymd(resolved.range[0]) : undefined,
            to: resolved.picked ? ymd(resolved.range[1]) : undefined,
            both: bothOfUs || undefined,
          })
        : '',
    [mode, bothOfUs, tripDays, lenient, resolved],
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
      setPicked(pickedFromParams(p, now))
      setBothOfUs(!!p.both)
    }
  }, [urlParams, now])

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
  const setRange = useCallback((a: Date, b: Date) => {
    const [x, y] = a <= b ? [a, b] : [b, a]
    setPicked({ from: ymd(x), to: ymd(y) })
  }, [])
  const resetRange = useCallback(() => setPicked(null), [])
  const clear = useCallback(() => setMode({ kind: 'idle' }), [])

  return {
    mode,
    active: mode.kind !== 'idle',
    range,
    rangePicked,
    bothOfUs,
    tripDays,
    lenient,
    searchAhead,
    setGetaway,
    setTripDays,
    setLenient,
    setRange,
    resetRange,
    setBothOfUs,
    clear,
  }
}
