import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, Blend, Heart, Medal, Moon, Shield, Star, Sun, type LucideIcon } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { metricIconComponent } from '../components/MetricIcon'

/** B-101: the few coloured layer icons (mockup `--bad`, `--star`, `--eve`); the rest are gray. */
const SHIELD_RED = '#ef4444'
const STAR_GOLD = '#f59e0b'
const MOON_VIOLET = '#8b5cf6'
import { addDays, differenceInCalendarDays, eachDayOfInterval, endOfDay, endOfMonth, endOfWeek, format, getDay, isSameMonth, startOfDay, startOfMonth, startOfWeek, subMonths } from 'date-fns'
import { blockedDates, findFreeSlots, freeHours, lastEventDate, mergeIntervals, rankFreeDays, windowKeys, type Slot } from '../lib/availability'
import { applyRuleOverrides, buildBusy, matchRule } from '../lib/metrics'
import { computeRelationshipOverlays, datesInRange, lastDateEvent, nextDateEvent, resolveDateRule } from '../lib/relationship'
import { describeWhatIf, isValidHypothetical, simulateWhatIf, type Hypothetical, type WhatIfContext } from '../lib/whatIf'
import type { DayShade, OverlayLayer, WindowBlock } from '../components/FreeCalendar'
import { adjustForWork, freeSlotsByDate, holidayNote, mutualSlotNotes, nextDayWarning, relativeDayLabel, slotBookings } from '../lib/annotate'
import { leaveRules, useSettings } from '../store/settings'
import { getColor } from '../lib/designTokens'
import { createEvent } from '../api/calendar'
import { heldMessage, notifyDone, notifyError } from '../lib/notify'
import { hasEverSignedIn } from '../auth/google'
import { useEvents } from '../hooks/useEvents'
import { useReauth } from '../hooks/useReauth'
import { useBusy } from '../hooks/useBusy'
import { useRelationshipOverlays } from '../hooks/useRelationshipOverlays'
import { useQueryMode } from '../hooks/useQueryMode'
import { useHorizon } from '../hooks/useHorizon'
import { useShareBasket } from '../hooks/useShareBasket'
import { useNow } from '../hooks/useNow'
import { useCalendars } from '../hooks/useCalendars'
import { eventsForDay } from '../lib/format'
import { type DayInfo, type SlotInfo } from '../components/SlotList'
import FreeCalendar from '../components/FreeCalendar'
import QueryModeBar from '../components/QueryModeBar'
import QueryResults from '../components/QueryResults'
import TripResults, { listedRuns, WindowStats } from '../components/TripResults'
import { balanceConfig, leaveScanRange, leaveWordMatcher, plannedLeaveDates, tripBalance, type TripBalance } from '../lib/leaveBalance'
import { allDayBlockers, findFreeRuns, holidayDates, LENIENT_MS, nearMisses, ownedBy, titledBusy, tripAllDayEvents, workOnDaysOffTitled, type NearMiss, type TripRun } from '../lib/trips'
import NextActions, { type PickAction } from '../components/NextActions'
import DayTimelineCard from '../components/DayTimelineCard'
import ShareBasket from '../components/ShareBasket'
import type { ShareControl } from '../components/SlotList'
import BottomSheet from '../components/BottomSheet'
import { ErrorBanner, Spinner } from '../components/Banner'
import WelcomeCard from '../components/WelcomeCard'
import CalendarSkeleton from '../components/CalendarSkeleton'
import MetricsStats from '../components/MetricsStats'
import RelationshipStats from '../components/RelationshipStats'
import LayersLegend, { LAYER_GRAY, type LegendItem } from '../components/LayersLegend'
import DefenseRail, { type DefenseRow } from '../components/DefenseRail'
import { BriefcaseX, FilledHeart } from '../components/RelationshipIcons'
import WhatIfCard, { type WhatIfDraft } from '../components/WhatIfCard'
import { useMetrics } from '../hooks/useMetrics'
import { useCountdown } from '../hooks/useCountdown'
import { useMonthlyHistory } from '../hooks/useMonthlyHistory'
import { useDailySnapshots } from '../hooks/useDailySnapshots'
import { fillingFast, velocityPhrase } from '../lib/velocity'
import { budgetPhrase, type BudgetCandidate } from '../lib/budgets'
import { useBudgets } from '../hooks/useBudgets'
import { useRituals } from '../hooks/useRituals'
import { cadenceLabel, computeRhythm, isQuota, validCadence } from '../lib/rituals'
import { horizonPhrase } from '../lib/countdown'
import { metricSeries, yearReview } from '../lib/trends'
import { monthKey } from '../lib/snapshots'
import { skyGradient } from '../lib/freeFill'
import MetricSparkline from '../components/MetricSparkline'
import YearReview from '../components/YearReview'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { BUDGET_COLORS, WHATIF_HATCH } from '../lib/statusColors'

/** How far back to scan for the most recent past date (cadence nudge). */
const DATE_LOOKBACK_DAYS = 365

export default function FreePage({
  refreshTick = 0,
  onStatus,
  onOpenSettings,
  queryParams,
  onQueryParamsChange,
}: {
  refreshTick?: number
  /** The query layer's URL params (B-03): read on mount and on outside change… */
  queryParams?: string
  /** …and written back when the query changes here. Omit both to keep the query out of the URL. */
  onQueryParamsChange?: (params: string) => void
  /** Opens Settings from the first-run welcome card (B-12). */
  onOpenSettings?: () => void
  /** Reports load/staleness up to the shell's corner refresh control (B-27). */
  onStatus?: (status: { loading: boolean; stale: boolean }) => void
}) {
  const [settings, updateSettings] = useSettings()
  /** Shared accent for the "Our Overlap" + "Date Options" controls and overlap bar shading. */
  const overlapColor = getColor(settings, 'relationship.overlap')
  const partnerOffColor = getColor(settings, 'relationship.partnerOff')
  const dateColor = getColor(settings, 'relationship.dateMarker')
  const colorFor = (key: string) => settings.metricColors[key] ?? getColor(settings, 'metric.default')
  /** B-119: a tracked metric's icon takes its Appearance colour; unset stays gray. */
  const iconColorFor = (key: string) => settings.metricColors[key] ?? LAYER_GRAY
  /** B-114: the shading colours (and their legend icons): violet evenings, amber weekends unless set. */
  const eveningColor = settings.metricColors.evenings ?? MOON_VIOLET
  const weekendColor = colorFor('weekend')
  // "now" re-reads itself (visibility/interval) so a long-open PWA doesn't show
  // stale slots; bumpNow forces it (Refresh, post-booking).
  const [nowMs, bumpNow] = useNow()
  const [highlightPicks, setHighlightPicks] = useState(true)
  const [showWeekPicks, setShowWeekPicks] = useState(false)
  const rel = settings.relationshipMode
  const partnerName = settings.partnerName || 'Partner'
  const [showNotWorking, setShowNotWorking] = useState(false)
  const [showOverlap, setShowOverlap] = useState(false)
  const [showOverlapWeekends, setShowOverlapWeekends] = useState(false)
  const [showOverlapWeeknights, setShowOverlapWeeknights] = useState(false)
  const [showOverlapOffDays, setShowOverlapOffDays] = useState(false)
  const [showDates, setShowDates] = useState(true)
  // Budgets (B-15): ring the days a budget at risk needs; Protect arms, then confirms.
  const [showBudgetDays, setShowBudgetDays] = useState(true)
  const [railTab, setRailTab] = useState('defense')
  const [armedProtect, setArmedProtect] = useState<string | null>(null)
  const [protecting, setProtecting] = useState(false)
  // Metrics follow whichever month card is selected in the calendar.
  const [selectedMonth, setSelectedMonth] = useState(() => startOfMonth(new Date()))
  const metrics = useMetrics(selectedMonth)
  // Selected day (yyyy-MM-dd) drives the day-detail card stacked below metrics.
  const [selected, setSelected] = useState<string | undefined>(undefined)
  // xl: a right-side panel replaces the stacked day card / top metrics.
  // Desktop-first: the !isDesktop branches below are the deprecated/frozen mobile
  // layout. Remove them only when one blocks a desktop change. See CLAUDE.md
  // "Platform scope (desktop-first)".
  const isDesktop = useMediaQuery('(min-width: 1280px)')
  // Free view horizon: clamp(minHorizonDays, last horizon-calendar event, maxHorizonDays).
  const { lookahead: baseLookahead, anchor: horizonAnchor } = useHorizon(nowMs)
  // Scarcity countdown (B-21): free Saturdays left this season/year.
  const countdown = useCountdown(nowMs)
  // Closed-month metric history (B-21): closes last month on open; feeds trends.
  const history = useMonthlyHistory(nowMs)
  // Booking velocity (B-16): daily snapshots → a warning row only when a month fills unusually fast.
  const dailySnaps = useDailySnapshots(nowMs)
  const velocity = useMemo(() => fillingFast(dailySnaps), [dailySnaps])
  // Year-in-review (B-21) swaps in for the month canvas while open.
  const [yearOpen, setYearOpen] = useState(false)
  const yearMetrics = useMemo(() => {
    const last = monthKey(subMonths(startOfMonth(new Date(nowMs)), 1))
    const keys = [
      { key: 'evenings', label: 'Unbooked evenings' },
      { key: 'weekend', label: 'Free weekend days' },
      ...settings.metricRules.map((r) => ({ key: `rule:${r.id}`, label: r.name.trim(), icon: r.icon })),
    ]
    return yearReview(history.records, last, keys)
  }, [history.records, nowMs, settings.metricRules])
  const startMs = startOfDay(new Date(nowMs)).getTime()
  /** Today as yyyy-MM-dd; the Getaway Best order counts waiting from it (B-92). */
  const todayYmd = format(startMs, 'yyyy-MM-dd')
  // Query layer (B-24): a lens over this canvas — replaced the standalone Check page.
  // Its ranges clamp to the normal horizon, except Getaway's Search ahead (B-52).
  const query = useQueryMode(
    nowMs,
    addDays(new Date(startMs), baseLookahead).getTime(),
    settings.windows,
    onQueryParamsChange ? { params: queryParams ?? '', onChange: onQueryParamsChange } : undefined,
  )
  // B-52: a Getaway search past the horizon widens the canvas (months, fetch) to
  // match while Getaway is open; a shorter one leaves the canvas as it is.
  const getawayAhead = query.mode.kind === 'getaway' ? (query.searchAhead ?? 0) : 0
  const lookahead = Math.max(baseLookahead, getawayAhead)
  // Fetch one day past the lookahead so next-day warnings work on the last slot,
  // plus the isolation window so forward spacing is accurate at the end of the span.
  const endMs = addDays(new Date(startMs), lookahead + settings.isolationWindowDays + 1).getTime()
  // Last selectable/queryable day on the canvas (the visible horizon).
  const maxDateMs = addDays(new Date(startMs), lookahead).getTime()
  // B-52: the last day of known schedule (latest event on the Horizon
  // calendars), so Getaway cards past it can say so. useHorizon only looks to
  // Maximum horizon; a longer search scans the Horizon calendars that far too.
  const longScan = lookahead > settings.maxHorizonDays
  const scheduleScan = useEvents(startMs, endMs, longScan ? settings.horizonCalendarIds : [])
  const knownUntil = useMemo(() => {
    const last = longScan ? (scheduleScan.events ? lastEventDate(scheduleScan.events) : null) : horizonAnchor
    return last ? format(last, 'yyyy-MM-dd') : undefined
  }, [longScan, scheduleScan.events, horizonAnchor])

  const { events: rawEvents, loading, error, stale, authRequired, needsSetup, refresh } = useEvents(startMs, endMs)
  const handleSignIn = useReauth(refresh)
  useEffect(() => {
    onStatus?.({ loading, stale })
  }, [loading, stale, onStatus])
  // The Refresh control lives in the corner controls (App); it bumps refreshTick. Re-fetch and
  // reset "now" when it changes, skipping the initial mount (data already loads then).
  const didMountRef = useRef(false)
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true
      return
    }
    bumpNow()
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTick])
  // Keyword-rule overrides (force-block Free events, per-rule all-day flips)
  // are baked into the events before they become busy intervals below.
  const events = useMemo(
    () => (rawEvents ? applyRuleOverrides(rawEvents, settings.metricRules) : rawEvents),
    [rawEvents, settings.metricRules],
  )
  const holidays = useEvents(startMs, endMs, settings.holidayCalendarIds)
  // Day off calendars (B-50): their all-day events are days you don't work —
  // no leave on a trip, and shifts on them block (B-31). May be built-in.
  const daysOff = useEvents(startMs, endMs, settings.dayOffCalendarIds)

  // Raw events (no rule overrides) for the selected-day schedule, scoped to the
  // "Show events" calendars. Empty selection stays idle. Calendar colors drive
  // the per-row dots.
  const dayEventStream = useEvents(startMs, endMs, settings.dayEventCalendarIds)
  const calendars = useCalendars()
  const calColors = useMemo(
    () => new Map((calendars ?? []).map((c) => [c.id, c.backgroundColor])),
    [calendars],
  )
  const eventsForDate = useCallback(
    (date: string) => eventsForDay(dayEventStream.events ?? [], date),
    [dayEventStream.events],
  )

  // Relationship mode: pull the partner's busy/work calendars and the shared
  // "joint" calendar. Pass [] when off so the hook stays idle (no fetch, no error).
  const partner = useEvents(startMs, endMs, rel ? settings.partnerBlockingCalendarIds : [])
  const partnerWork = useEvents(startMs, endMs, rel ? settings.partnerWorkCalendarIds : [])
  const joint = useEvents(startMs, endMs, rel ? settings.jointCalendarIds : [])

  // Date detection (last/next date, booked-week exclusion) gets its own scan: it
  // spans a year back through the lookahead, and covers the date rule's scoped
  // calendars (e.g. "Us") even when they aren't marked blocking/joint/partner.
  const dateRule = useMemo(
    () => resolveDateRule(settings.metricRules, settings.dateRuleId),
    [settings.metricRules, settings.dateRuleId],
  )
  // The date rhythm (B-20 stage 2): the date rule's own interval cadence, e.g.
  // "every 14 days". A quota cadence ("2× a week") shows as a plain ritual row instead.
  // Only relationship mode has a date row, so only then is the rule kept out of
  // the plain rituals; solo, it's an ordinary ritual like any other.
  const dateCadence = dateRule?.cadence && validCadence(dateRule.cadence) && !isQuota(dateRule.cadence) ? dateRule.cadence : undefined
  const dateRitualSkip = rel && dateRule && !(dateRule.cadence && validCadence(dateRule.cadence) && isQuota(dateRule.cadence)) ? dateRule.id : undefined
  const dateScanCalendarIds = useMemo(
    () =>
      rel
        ? [
            ...new Set([
              ...(dateRule?.calendarIds ?? []),
              ...settings.blockingCalendarIds,
              ...settings.jointCalendarIds,
              ...settings.partnerBlockingCalendarIds,
            ]),
          ]
        : [],
    [rel, dateRule, settings.blockingCalendarIds, settings.jointCalendarIds, settings.partnerBlockingCalendarIds],
  )
  // Leave balance (B-42) gets its own scan too: planned leave is counted from
  // the balance date (leave already taken since then must still be
  // subtracted) through a year past the horizon (later planned leave decides
  // whether a trip leaves you short). Own + joint calendars, plus the Day off
  // calendars so days off out there cost no leave. Idle until a balance is
  // entered and Getaway is open.
  const leaveRange = leaveScanRange(settings.leaveBalanceDate, endMs)
  const scanLeave = !!leaveRange && query.mode.kind === 'getaway'
  const leaveScanIds = useMemo(
    () =>
      scanLeave
        ? [
            ...new Set([
              ...settings.blockingCalendarIds,
              ...(rel ? settings.jointCalendarIds : []),
              ...settings.dayOffCalendarIds,
            ]),
          ]
        : [],
    [scanLeave, rel, settings.blockingCalendarIds, settings.jointCalendarIds, settings.dayOffCalendarIds],
  )
  const leaveScan = useEvents(leaveRange?.[0] ?? startMs, leaveRange?.[1] ?? endMs, leaveScanIds)

  const pastStartMs = addDays(new Date(startMs), -DATE_LOOKBACK_DAYS).getTime()
  const dateScan = useEvents(pastStartMs, endMs, dateScanCalendarIds)
  const dateMatches = useMemo(
    () => (dateRule ? matchRule(dateScan.events ?? [], dateRule) : []),
    [dateRule, dateScan.events],
  )

  // Busy-interval sets for the availability math: personal work/non-work/combined
  // plus the partner and joint streams (lifted here so the "top free days" ranking
  // and the relationship overlays share one computation). See useBusy.
  const { busyOpts, workBusy, nonWorkBusy, combinedBusy, jointBusy, partnerBusy, nonWorkEvents } = useBusy(
    events,
    partner.events,
    joint.events,
  )

  // All days in the lookahead with a slot meeting the threshold, keyed by date —
  // the candidate pool the rankings below draw from. Independent of the selected
  // day so picking a day doesn't re-run findFreeSlots.
  const byDate = useMemo<Map<string, Slot[]>>(() => {
    if (!events) return new Map()
    return freeSlotsByDate(nonWorkBusy, workBusy, settings.windows, new Date(startMs), addDays(new Date(startMs), lookahead), {
      threshold: settings.freeThreshold,
      now: new Date(nowMs),
    })
  }, [events, nonWorkBusy, workBusy, settings.windows, settings.freeThreshold, startMs, nowMs, lookahead])

  // Dates with any blocking event — drives the isolation scoring in rankFreeDays.
  const blocked = useMemo(() => blockedDates(nonWorkBusy), [nonWorkBusy])

  // Ranking factors shared by the month picks and the week drill-down: prefer
  // isolation, then most free time, then weekends. The partner-busy soft
  // tiebreaker only applies in relationship mode.
  const rankOpts = useMemo(
    () => ({
      isolationWindow: settings.isolationWindowDays,
      favorWeekends: settings.favorWeekends,
      // Lean toward windows the partner is busy (keeps shared-free time open),
      // but only as a soft tiebreaker and only in relationship mode.
      partnerBusy: rel && settings.freeFavorPartnerBusy ? partnerBusy : undefined,
    }),
    [settings.isolationWindowDays, settings.favorWeekends, rel, settings.freeFavorPartnerBusy, partnerBusy],
  )

  // The "top N" picks across the lookahead, ordered by date (see rankFreeDays).
  const days = useMemo<[string, Slot[]][]>(
    () => rankFreeDays([...byDate.entries()], blocked, { count: settings.freeSlotCount, ...rankOpts }),
    [byDate, blocked, settings.freeSlotCount, rankOpts],
  )

  // The "top N₂" picks for the focused week — the week of the selected day, else
  // the week containing today. A fresh ranking scoped to that week, capped at N₂.
  const weekPicks = useMemo<Set<string>>(() => {
    const anchor = new Date((selected ?? format(new Date(nowMs), 'yyyy-MM-dd')) + 'T12:00:00')
    const from = startOfWeek(anchor)
    const to = endOfWeek(anchor)
    const inWeek = [...byDate.entries()].filter(([d]) => {
      const day = new Date(d + 'T12:00:00')
      return day >= from && day <= to
    })
    const ranked = rankFreeDays(inWeek, blocked, { count: settings.freeSlotCountWeek, ...rankOpts })
    return new Set(ranked.map(([d]) => d))
  }, [byDate, blocked, selected, nowMs, settings.freeSlotCountWeek, rankOpts])

  // Time budgets (B-15): each budget's most urgent period in the viewed month,
  // checked against the same free-slot map and ranking as the picks.
  const { views: budgetViews, past: budgetPast } = useBudgets(byDate, blocked, rankOpts, nowMs, maxDateMs, selectedMonth)
  // Rituals (B-20): rules with a cadence ("gym 3× a week") and their suggested next day.
  const rituals = useRituals(byDate, blocked, rankOpts, nowMs, maxDateMs, dateRitualSkip)
  // Days a tight/short budget still needs — the ones worth defending.
  const budgetDays = useMemo(() => {
    const out = new Set<string>()
    for (const { status } of budgetViews) {
      if (status.state !== 'tight' && status.state !== 'short') continue
      for (const c of status.candidates) {
        out.add(c.date)
        // A clear weekend is keyed by its Saturday; ring the Sunday too.
        if (status.target === 'clear-weekend') out.add(format(addDays(new Date(c.date + 'T12:00:00'), 1), 'yyyy-MM-dd'))
      }
    }
    return out
  }, [budgetViews])

  // How many of the top picks fall in the displayed month — the "★ Top picks" card count.
  const topPicksCount = useMemo(
    () => days.filter(([d]) => isSameMonth(new Date(d + 'T12:00:00'), selectedMonth)).length,
    [days, selectedMonth],
  )

  // Free slots for any single day (no threshold) — powers the detail card when
  // an arbitrary calendar day is selected.
  const slotsForDate = useCallback(
    (date: string): Slot[] => {
      const day = new Date(date + 'T00:00:00')
      const found = findFreeSlots(nonWorkBusy, settings.windows, day, endOfDay(day), { threshold: 0, now: new Date(nowMs) })
      const out: Slot[] = []
      for (const s of found) {
        const a = adjustForWork(s, workBusy)
        if (a) out.push(a)
      }
      return out
    },
    [nonWorkBusy, workBusy, settings.windows, nowMs],
  )

  const winKeys = useMemo(() => windowKeys(settings.windows), [settings.windows])

  // Relationship overlays: the partner's non-working days, days with enough
  // mutual free time, and the top date-night candidates. Joint events block both
  // partners, so they fold into each side's busy. See useRelationshipOverlays.
  const relationship = useRelationshipOverlays(
    { busyOpts, jointBusy, partnerBusy, combinedBusy, workBusy },
    partnerWork.events,
    dateMatches,
    { startMs, lookahead, selectedMonth, noDateRule: !dateRule },
  )

  // Days the overlap highlight covers = union of whichever subset cards are on.
  // Empty when none are on.
  const overlapHighlight = useMemo(() => {
    if (!rel || !showOverlap) return new Set<string>()
    const out = new Set<string>()
    if (showOverlapWeekends) for (const d of relationship.overlapWeekendSet) out.add(d)
    if (showOverlapWeeknights) for (const d of relationship.overlapWeeknightSet) out.add(d)
    if (showOverlapOffDays) for (const d of relationship.bothOffSet) out.add(d)
    return out
  }, [rel, showOverlap, showOverlapWeekends, showOverlapWeeknights, showOverlapOffDays, relationship])

  // B-101: every layer that is on puts its icon on its days, in the Layers list's
  // order (Picks, You and [partner], Free time, Tracked). "Our overlap" has no
  // icon: it shades the shared hours pink inside the block (overlapBusy below).
  const topPickDates = useMemo(() => new Set(days.map(([d]) => d)), [days])
  const layers = useMemo<OverlayLayer[]>(() => {
    const out: OverlayLayer[] = []
    const mark = (key: string, dates: Set<string> | string[] | undefined, icon: LucideIcon, color: string, label: string) => {
      const set = dates instanceof Set ? dates : new Set(dates ?? [])
      if (set.size) out.push({ key, dates: set, color, style: 'marker', icon, label })
    }
    if (showBudgetDays) mark('budget-days', budgetDays, Shield, SHIELD_RED, 'Day to protect')
    if (highlightPicks) mark('picks', topPickDates, Star, STAR_GOLD, 'Top pick')
    if (showWeekPicks) mark('week-picks', weekPicks, Medal, LAYER_GRAY, `Top ${settings.freeSlotCountWeek} this week`)
    const dateKey = rel && dateRule ? `rule:${dateRule.id}` : undefined
    const metricMark = (key: string, icon: LucideIcon, color: string, label: string) => {
      if (metrics.activeKeys.has(key)) mark(key, metrics.dateSets.get(key), icon, color, label)
    }
    const ruleOf = (key: string) => metrics.ruleResults.find(({ rule }) => `rule:${rule.id}` === key)?.rule
    if (rel) {
      // B-118: the whole You & Partner section takes one colour, the date marker's.
      if (showDates && dateRule) mark('dates', relationship.dateSet, Heart, dateColor, 'Date option')
      if (showNotWorking) mark('not-working', relationship.notWorkingSet, BriefcaseX, dateColor, `${partnerName} off work`)
      const dr = dateKey ? ruleOf(dateKey) : undefined
      if (dateKey && dr) metricMark(dateKey, FilledHeart, dateColor, dr.name)
    }
    // B-114: Unbooked evenings and Free weekend days shade their free hours
    // (`shades` below) instead of putting an icon on the day.
    for (const { rule } of metrics.ruleResults) {
      const key = `rule:${rule.id}`
      if (key !== dateKey) metricMark(key, metricIconComponent(rule.icon), iconColorFor(key), rule.name)
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    rel, showNotWorking, showDates, showWeekPicks, weekPicks, showBudgetDays, budgetDays, relationship, settings.freeSlotCountWeek,
    highlightPicks, topPickDates, metrics, dateRule, partnerName, dateColor, settings.metricColors,
  ])

  // B-114: layers about how much time there really is shade their free hours
  // inside the block. Lowest priority first: Free weekend days amber, then
  // Unbooked evenings violet; Our overlap pink goes on top of both.
  const shades = useMemo<DayShade[]>(() => {
    const out: DayShade[] = []
    if (metrics.activeKeys.has('weekend'))
      out.push({ key: 'weekend', dates: new Set(metrics.weekendDates), color: weekendColor, label: 'Free weekend day' })
    if (metrics.activeKeys.has('evenings'))
      out.push({ key: 'evenings', dates: new Set(metrics.eveningDates), color: eveningColor, window: 'evening', label: 'Unbooked evening' })
    return out
  }, [metrics, weekendColor, eveningColor])

  // Query layer (B-24): free slots matching the active query range, filtered to
  // its windows. "Both of us" runs the search against the mutual busy (partner +
  // joint folded in) already computed by the relationship overlays; the solo path
  // mirrors the canvas's own work-adjusted slots.
  const querySlots = useMemo<Slot[]>(() => {
    if (!query.range || !events || query.mode.kind === 'getaway') return []
    const [qs, qe] = query.range
    const mutual = query.bothOfUs && rel
    const found = findFreeSlots(mutual ? relationship.overlapBusy : nonWorkBusy, settings.windows, qs, qe, {
      threshold: settings.freeThreshold,
      now: new Date(nowMs),
      windowFilter: query.windowFilter,
    })
    if (mutual) return found
    const out: Slot[] = []
    for (const s of found) {
      const a = adjustForWork(s, workBusy)
      if (a) out.push(a)
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.range, query.mode.kind, query.bothOfUs, query.windowFilter, rel, events, nonWorkBusy, relationship.overlapBusy, workBusy, settings.windows, settings.freeThreshold, nowMs])

  // Getaway (B-17): runs of clear days across the horizon. Timed work events
  // don't block — taking leave is what clears them, and each card counts those
  // leave days — except on weekends and holidays, which cost no leave (B-31). "Both of us" folds in the partner's timed non-work busy (their
  // work calendars are dropped the same way). One-off all-day events block,
  // whatever the slot-level setting and whichever calendar (the partner's work
  // calendars included, B-30) — a booked trip or a conference is usually
  // all-day — except holiday calendars, whose dates count
  // as days off that cost no leave, and recurring reminders (B-29). With no
  // runs, the longest near misses explain what got in the way.
  const trip = useMemo<{ runs: TripRun[]; misses: NearMiss[]; skipped: Map<string, string[]>; balances?: Map<string, TripBalance> }>(() => {
    if (query.mode.kind !== 'getaway' || !query.range || !rawEvents) return { runs: [], misses: [], skipped: new Map() }
    const mutual = query.bothOfUs && rel
    const partnerWorkIds = new Set(settings.partnerWorkCalendarIds)
    const partnerOffWorkEvents = mutual
      ? (partner.events ?? []).filter((ev) => !ev.calendarId || !partnerWorkIds.has(ev.calendarId))
      : []
    const partnerOffWork = buildBusy(partnerOffWorkEvents, busyOpts)
    const holidaySet = holidayDates(daysOff.events ?? [])
    // Shifts on weekends/holidays cost no leave, so they do block (B-31).
    const workIds = new Set(settings.workCalendarIds)
    // "Both of us" blockers say whose event it is (B-75).
    const owners = mutual ? { you: 'You', partner: partnerName, joint: 'Both' } : undefined
    const jointIds = new Set(mutual ? settings.jointCalendarIds : [])
    const notJoint = (evs: typeof rawEvents) => evs.filter((ev) => !ev.calendarId || !jointIds.has(ev.calendarId))
    const shiftPieces = [
      ...ownedBy(
        workOnDaysOffTitled(rawEvents.filter((ev) => ev.calendarId && workIds.has(ev.calendarId)), settings.metricRules, holidaySet),
        owners?.you,
      ),
      ...(mutual ? ownedBy(workOnDaysOffTitled(partnerWork.events ?? [], settings.metricRules, holidaySet), owners?.partner) : []),
    ]
    const shifts = mergeIntervals(shiftPieces)
    const busy = mergeIntervals([...nonWorkBusy, ...jointBusy, ...partnerOffWork, ...shifts])
    // Raw (pre-override) events from every stream, so keyword rules apply
    // uniformly — allDayDates matches them itself.
    const allDay = tripAllDayEvents({
      own: rawEvents,
      joint: joint.events ?? [],
      partner: partner.events ?? [],
      partnerWork: partnerWork.events ?? [],
      mutual: !!mutual,
      holidayCalendarIds: [...settings.holidayCalendarIds, ...settings.dayOffCalendarIds],
      owners,
    })
    const ad = allDayBlockers(allDay, settings.metricRules)
    const opts = {
      ignoreUnderMs: query.lenient ? LENIENT_MS : 0,
      blocked: new Set(ad.blocking.keys()),
      // Leave counting (B-41): Day off calendars' dates cost no leave.
      holidays: holidaySet,
      // Work location (B-60): only hybrid has home days.
      leave: leaveRules(settings),
    }
    const runs = findFreeRuns(busy, query.range[0], query.range[1], { ...opts, days: query.tripDays })
    // Near misses name each timed blocker by title and span (B-38): the same
    // streams as `busy`, kept per event. nonWorkEvents already carry rule
    // overrides, so rules aren't applied twice.
    const misses = runs.length
      ? []
      : nearMisses(busy, query.range[0], query.range[1], opts, ad, undefined, [
          // Joint calendars also sit in partner-blocking (and often yours):
          // label their events once, as joint (B-75).
          ...ownedBy(titledBusy(notJoint(nonWorkEvents), { ...busyOpts, rules: [] }), owners?.you),
          ...ownedBy(titledBusy(joint.events ?? [], busyOpts), owners?.joint),
          ...ownedBy(titledBusy(notJoint(partnerOffWorkEvents), busyOpts), owners?.partner),
          ...shiftPieces,
        ])
    // Leave balance (B-42): planned time off from your own and joint calendars
    // (never the partner's), then each trip's before/after and any shortfall.
    let balances: Map<string, TripBalance> | undefined
    const cfg = balanceConfig(settings)
    // Planned leave comes from the leave scan (balance date → a year past the
    // horizon), not the search-window streams; no balance until it loads.
    if (cfg && runs.length && leaveScan.events) {
      const holidayIds = new Set(settings.dayOffCalendarIds)
      const isHoliday = (ev: { calendarId?: string }) => !!ev.calendarId && holidayIds.has(ev.calendarId)
      const scanned = leaveScan.events
      const planned = plannedLeaveDates(
        scanned.filter((ev) => !isHoliday(ev)),
        leaveWordMatcher(settings.leaveWords),
        cfg.balanceDate,
      )
      const leaveHolidays = new Set([...holidaySet, ...holidayDates(scanned.filter(isHoliday))])
      balances = new Map(
        runs.map((r) => [r.start, tripBalance(cfg, planned, r.best.start, r.best.end, leaveHolidays, opts.leave)]),
      )
    }
    // Repeating all-day events by date, so a silently skipped "Out of office"
    // is visible (B-37); TripResults keeps those inside listed trips (B-67).
    return { runs, misses, skipped: ad.skipped, balances }
  }, [
    query.mode.kind, query.range, query.bothOfUs, query.tripDays, query.lenient, rel, rawEvents, nonWorkBusy, nonWorkEvents, jointBusy,
    busyOpts, settings.metricRules, joint.events, partner.events, partnerWork.events, daysOff.events, settings.holidayCalendarIds, settings.dayOffCalendarIds, settings.partnerWorkCalendarIds,
    settings.workCalendarIds, settings.workLocation, settings.homeDaysPerWeek, settings.homeDaysBackToBack,
    settings.leaveBalance, settings.leaveBalanceDate, settings.leaveCarriedOver, settings.leaveAccrualAmount,
    settings.leaveAccrualPeriod, settings.leaveAccrualStart, settings.leaveCarryLimit, settings.leaveCarryExpiry, settings.leaveHoursPerDay, settings.leaveWords,
    leaveScan.events, partnerName, settings.jointCalendarIds,
  ])

  // One-line range busyness read off the query results (VISION: defensive framing).
  const querySummary = useMemo(() => {
    if (!query.range) return ''
    const [qs, qe] = query.range
    const total = datesInRange(startOfDay(qs), qe).length
    const freeDays = new Set(querySlots.map((s) => s.date)).size
    const taken = total - freeDays
    const together = query.bothOfUs && rel ? 'together ' : ''
    const days = `${total} day${total === 1 ? '' : 's'}`
    if (freeDays === 0) return `All ${days} booked in this range.`
    if (taken === 0) return `Free time ${together}on all ${days}.`
    return `${taken} of ${days} already booked.`
  }, [query.range, query.bothOfUs, rel, querySlots])

  // The metric/relationship layers plus, in query mode, a ring on days that have a
  // matching free slot — so the answer is visible on the canvas, not just the rail.
  const canvasLayers = useMemo<OverlayLayer[]>(() => {
    // Getaway windows draw as shaded blocks instead (`windowBlocks`, B-45).
    if (query.mode.kind === 'getaway') return layers
    if (!query.active || querySlots.length === 0) return layers
    const dates = new Set(querySlots.map((s) => s.date))
    return [...layers, { key: 'query', dates, color: getColor(settings, 'metric.default'), style: 'ring', spillover: true }]
  }, [layers, query.active, query.mode.kind, querySlots, settings])

  // Getaway (B-45): the best window of each listed run (the rail shows the top
  // 8), each shaded and outlined as one block. The window holding the selected
  // day (picking a card selects its first day) is the picked one, drawn stronger.
  const listed = useMemo(
    () => (query.mode.kind === 'getaway' ? listedRuns(trip.runs, trip.balances, settings.tripSort, todayYmd) : []),
    [query.mode.kind, trip.runs, trip.balances, settings.tripSort, todayYmd],
  )
  // Every window tags its PTO days (B-55); the picked one tags every day with
  // its kind, PTO / HOME / HOL / WKD (B-90, replacing B-51's "Show days").
  const windowBlocks = useMemo<WindowBlock[] | undefined>(() => {
    if (listed.length === 0) return undefined
    return listed.map((r) => {
      const strong = !!selected && selected >= r.best.start && selected <= r.best.end
      return {
        start: r.best.start,
        end: r.best.end,
        strong,
        tags: Object.fromEntries(r.best.days.filter((d) => strong || d.kind === 'leave').map((d) => [d.date, d.kind])),
      }
    })
  }, [listed, selected])
  // B-46: hovering a day inside a listed window shows that window's card stats
  // instead of the day's free slots. Windows don't overlap, so at most one matches.
  const windowHover = useMemo(() => {
    if (listed.length === 0) return undefined
    return (date: string) => {
      const run = listed.find((r) => date >= r.best.start && date <= r.best.end)
      if (!run) return undefined
      const note = holidayNote(holidays.events ?? [], run.best.start, 1) ?? holidayNote(holidays.events ?? [], run.best.end, 1)
      return <WindowStats run={run} days={query.tripDays} bal={trip.balances?.get(run.start)} note={note} />
    }
  }, [listed, holidays.events, query.tripDays, trip.balances])

  // What-if (B-22): one tentative event, simulated through the same engines and
  // diffed against the live state. Desktop only; nothing is ever written. The
  // simulation reads a deferred copy of the draft so typing stays responsive.
  const [whatIf, setWhatIf] = useState<WhatIfDraft | null>(null)
  const whatIfDraft = useDeferredValue(whatIf)
  const todayKey = format(new Date(nowMs), 'yyyy-MM-dd')
  const maxDateKey = format(new Date(maxDateMs), 'yyyy-MM-dd')
  const whatIfHypo = useMemo<{ hypo: Hypothetical | null; problem?: string }>(() => {
    if (!whatIfDraft) return { hypo: null }
    const { title, date, start, end } = whatIfDraft
    if (!date || date < todayKey || date > maxDateKey)
      return { hypo: null, problem: `Pick a day from today through ${format(new Date(maxDateMs), 'MMM d')}.` }
    const hypo = { title, start: new Date(`${date}T${start}:00`), end: new Date(`${date}T${end}:00`) }
    if (!isValidHypothetical(hypo)) return { hypo: null, problem: 'The end time has to be after the start.' }
    return { hypo }
  }, [whatIfDraft, todayKey, maxDateKey, maxDateMs])
  const whatIfDiff = useMemo(() => {
    const hypo = whatIfHypo.hypo
    if (!hypo || !events) return null
    const ctx: WhatIfContext = {
      nonWorkBusy,
      workBusy,
      combinedBusy,
      windows: settings.windows,
      threshold: settings.freeThreshold,
      now: new Date(nowMs),
      horizonStart: new Date(startMs),
      horizonEnd: addDays(new Date(startMs), lookahead),
      dataEnd: new Date(endMs),
      rank: { count: settings.freeSlotCount, ...rankOpts },
      budgets: settings.budgets.length ? { list: settings.budgets, past: budgetPast } : undefined,
      together: rel
        ? (combined, month) =>
            computeRelationshipOverlays(
              {
                combinedBusy: combined,
                workBusy,
                jointBusy,
                partnerBusy,
                partnerWorkBusy: relationship.partnerWorkBusy,
                dateMatches,
                startMs,
                lookahead,
                month,
                noDateRule: !dateRule,
              },
              settings,
              partnerName,
            )
        : undefined,
    }
    return simulateWhatIf(ctx, hypo)
  }, [
    whatIfHypo, events, nonWorkBusy, workBusy, combinedBusy, jointBusy, partnerBusy, relationship.partnerWorkBusy,
    dateMatches, settings, nowMs, startMs, lookahead, endMs, rankOpts, rel, partnerName, budgetPast, dateRule,
  ])
  const whatIfLines = useMemo(() => (whatIfDiff ? describeWhatIf(whatIfDiff) : null), [whatIfDiff])

  // Open the what-if on a day, prefilled from its longest free stretch (2h max),
  // else a 7–9pm evening.
  const openWhatIf = useCallback(
    (date: string, slots: Slot[]) => {
      const longest = [...slots].sort(
        (a, b) => b.freeTo.getTime() - b.freeFrom.getTime() - (a.freeTo.getTime() - a.freeFrom.getTime()),
      )[0]
      const start = longest ? longest.freeFrom : new Date(`${date}T19:00:00`)
      const end = longest ? new Date(Math.min(longest.freeTo.getTime(), start.getTime() + 2 * 3_600_000)) : new Date(`${date}T21:00:00`)
      setWhatIf({ title: '', date, start: format(start, 'HH:mm'), end: format(end, 'HH:mm') })
      setSelectedMonth(startOfMonth(new Date(date + 'T12:00:00')))
    },
    [],
  )
  const changeWhatIf = useCallback((draft: WhatIfDraft) => {
    setWhatIf(draft)
    if (/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) setSelectedMonth(startOfMonth(new Date(draft.date + 'T12:00:00')))
  }, [])

  // Ghost mode on the canvas: the tentative event's day hatched, what it costs
  // struck in red (picks only on its own days, B-88), and promotions marked.
  const ghostLayers = useMemo<OverlayLayer[]>(() => {
    if (!whatIf || !whatIfDiff) return canvasLayers
    const d = whatIfDiff
    const lost = new Set([
      ...d.windowsLost.map((w) => w.date),
      ...d.picksLost,
      ...(d.together ? [...d.together.overlapLost, ...d.together.datesLost] : []),
    ])
    const gained = new Set([...d.picksGained, ...(d.together?.datesGained ?? [])])
    const out = [...canvasLayers, { key: 'whatif-event', dates: new Set(d.dates), color: WHATIF_HATCH, style: 'hatch' as const }]
    if (lost.size) out.push({ key: 'whatif-lost', dates: lost, color: '#f43f5e', style: 'strike' })
    // An icon in the day's top row (B-98), not a ring: rings sit under the availability fill.
    if (gained.size) out.push({ key: 'whatif-gained', dates: gained, color: '#f59e0b', style: 'marker', icon: ArrowUp })
    return out
  }, [whatIf, whatIfDiff, canvasLayers])
  // The canvas bars carry the tentative event too, so its day reads as booked.
  const canvasBusy = useMemo(
    () => (whatIf && whatIfHypo.hypo ? mergeIntervals([...combinedBusy, { start: whatIfHypo.hypo.start, end: whatIfHypo.hypo.end }]) : combinedBusy),
    [whatIf, whatIfHypo, combinedBusy],
  )

  // Cadence nudge: how long since the last date and when the next one is, from
  // the dedicated date scan (spans a year back through the lookahead).
  const dateNudge = useMemo(() => {
    // No date rule picked ("None", B-72): no date row and no overdue nudge.
    if (!rel || !dateRule) return null
    const now = new Date(nowMs)
    const last = lastDateEvent(dateMatches, now)
    const next = nextDateEvent(dateMatches, now)
    const daysSince = last ? differenceInCalendarDays(now, new Date(last + 'T12:00:00')) : null
    if (!dateCadence) return { last, next, overdue: false, daysSince, dueIn: null, everyDays: 0 }
    // Same interval math as every other ritual (rituals.ts).
    const rhythm = computeRhythm(dateCadence, dateMatches, now)
    const everyDays = rhythm?.kind === 'interval' ? rhythm.everyDays : 0
    const pastDue = daysSince !== null && daysSince > everyDays
    // Past due, or no date logged at all, is a soft nudge.
    const overdue = everyDays > 0 && (daysSince === null || pastDue)
    // Days until the next date is due (null when already overdue).
    const dueIn = everyDays > 0 && daysSince !== null && !overdue ? everyDays - daysSince : null
    return { last, next, overdue, daysSince, dueIn, everyDays }
  }, [rel, nowMs, dateMatches, dateCadence, dateRule])

  // relativeDayLabel only phrases future dates; add past phrasing for "last date".
  const relDayLabel = useCallback(
    (dateStr: string) => {
      const target = new Date(dateStr + 'T12:00:00')
      const diff = differenceInCalendarDays(target, new Date(nowMs))
      const rel =
        diff >= 0
          ? relativeDayLabel(target, new Date(nowMs))
          : (() => {
              const n = -diff
              if (n < 14) return `${n} day${n === 1 ? '' : 's'} ago`
              if (n < 60) return `${Math.round(n / 7)} weeks ago`
              return `${Math.round(n / 30)} months ago`
            })()
      return `${rel} (${format(target, 'M/d')})`
    },
    [nowMs],
  )

  // Booking: create a tentative date event in a mutual-free window, then refresh
  // the calendars that feed date detection so it shows immediately.
  const planTargetId = settings.dateTargetCalendarId || settings.jointCalendarIds[0] || settings.blockingCalendarIds[0] || ''
  // A successful booking refreshes the calendars (which briefly unmounts the
  // card), so show the confirmation here at the page level where it survives.
  const planDate = useCallback(
    async (start: Date, end: Date) => {
      if (!planTargetId) throw new Error('Pick a target calendar in Settings → Relationship first.')
      const title = settings.dateEventTitle || 'Date'
      await createEvent(planTargetId, {
        summary: title,
        start: { dateTime: start.toISOString() },
        end: { dateTime: end.toISOString() },
      })
      const msg = heldMessage('booked', title, start, end)
      notifyDone(msg.title, msg.description)
      bumpNow()
      await Promise.all([refresh(), joint.refresh(), dateScan.refresh()])
    },
    [planTargetId, settings.dateEventTitle, refresh, joint, dateScan, bumpNow],
  )

  // Quick-block (B-07): hold any free stretch as an event on a writable calendar.
  // Same POST-only createEvent as dates; works in solo mode. The event is opaque
  // (default transparency), so the hold reads as busy and protects the time.
  const holdTargets = useMemo(
    () =>
      (calendars ?? [])
        .filter((c) => c.accessRole === 'owner' || c.accessRole === 'writer')
        .map((c) => ({ id: c.id, summary: c.summary })),
    [calendars],
  )
  const holdDefaults = useMemo(() => {
    const preferred = [settings.holdTargetCalendarId, ...settings.blockingCalendarIds].filter(Boolean)
    const calendarId = preferred.find((id) => holdTargets.some((c) => c.id === id)) ?? holdTargets[0]?.id ?? ''
    return { title: settings.holdEventTitle || 'Hold', calendarId }
  }, [settings.holdTargetCalendarId, settings.blockingCalendarIds, settings.holdEventTitle, holdTargets])
  const holdSlot = useCallback(
    async (start: Date, end: Date, title: string, calendarId: string) => {
      if (!calendarId) throw new Error('Pick a calendar to hold this time on.')
      await createEvent(calendarId, {
        summary: title,
        start: { dateTime: start.toISOString() },
        end: { dateTime: end.toISOString() },
      })
      const msg = heldMessage('held', title, start, end)
      notifyDone(msg.title, msg.description)
      bumpNow()
      await Promise.all([refresh(), joint.refresh(), dateScan.refresh(), dayEventStream.refresh()])
    },
    [refresh, joint, dateScan, dayEventStream, bumpNow],
  )

  // Protect (B-15): hold a budget candidate with the B-07 hold title/calendar.
  // Only ever on an explicit confirm click; POST-only createEvent, one per hold
  // (a clear weekend is two).
  const protectCandidate = useCallback(
    async (c: BudgetCandidate, what: string) => {
      const { calendarId, title } = holdDefaults
      if (!calendarId) throw new Error('Pick a calendar to hold this time on.')
      setProtecting(true)
      try {
        for (const h of c.holds) await createEvent(calendarId, { summary: title, start: { dateTime: h.start }, end: { dateTime: h.end } })
        notifyDone(`Protected ${what}`, `Held "${title}"`)
      } finally {
        setProtecting(false)
        setArmedProtect(null)
      }
      bumpNow()
      await Promise.all([refresh(), joint.refresh(), dateScan.refresh(), dayEventStream.refresh()])
    },
    [holdDefaults, refresh, joint, dateScan, dayEventStream, bumpNow],
  )

  const dayInfo = useCallback(
    (date: string): DayInfo => ({
      label: relativeDayLabel(new Date(date + 'T12:00:00'), new Date(nowMs)),
      note: holidayNote(holidays.events ?? [], date),
    }),
    [nowMs, holidays.events],
  )

  const slotInfo = useCallback(
    (slot: Slot): SlotInfo => ({
      bookings: slotBookings(nonWorkEvents!, slot, settings.windows),
      warning: slot.window === 'evening' ? nextDayWarning(events ?? [], slot.date) : undefined,
    }),
    [events, nonWorkEvents, settings.windows],
  )

  // "Both of us" slot notes (B-06): the same bookings / next-day warning as solo
  // slots, for both people. Joint calendars come back in the partner stream too
  // (joint ⟹ partnerBlocking), so they count as "mine" and are dropped from the
  // partner's side; events already in my stream (shared invites) are too.
  const mutualStreams = useMemo(() => {
    const mineList = [...(events ?? [])]
    const seen = new Set(mineList.map((ev) => ev.id))
    for (const ev of applyRuleOverrides(joint.events ?? [], settings.metricRules)) {
      if (!seen.has(ev.id)) {
        seen.add(ev.id)
        mineList.push(ev)
      }
    }
    const jointIds = new Set(settings.jointCalendarIds)
    const theirs = applyRuleOverrides(partner.events ?? [], settings.metricRules).filter(
      (ev) => !seen.has(ev.id) && !(ev.calendarId && jointIds.has(ev.calendarId)),
    )
    return { mine: mineList, theirs }
  }, [events, joint.events, partner.events, settings.metricRules, settings.jointCalendarIds])
  const mutualSlotInfo = useCallback(
    (slot: Slot): SlotInfo =>
      mutualSlotNotes(slot, mutualStreams.mine, mutualStreams.theirs, settings.windows, partnerName),
    [mutualStreams, settings.windows, partnerName],
  )

  // B-18 share basket: slots picked from the day card, query results, or the idle
  // picks, composed into a pasteable "times that work" message. Desktop only —
  // the frozen mobile layout doesn't get new features. Day-card and solo query
  // slots are personal free time; "Both of us" query slots are mutual.
  const basket = useShareBasket()
  const queryMutual = query.bothOfUs && rel
  const shareSolo = useMemo<ShareControl>(() => ({ has: basket.has, toggle: (s) => basket.toggle(s, false) }), [basket])
  const shareQuery = useMemo<ShareControl>(
    () => ({ has: basket.has, toggle: (s) => basket.toggle(s, queryMutual) }),
    [basket, queryMutual],
  )

  // B-102: on desktop the day card is always there. With no day clicked it shows
  // the next top pick (`days` is date-ordered), else today; that day is outlined
  // on the calendar too. `selected` stays the explicit click, so Escape returns
  // here and the week picks / Protect / window logic keep keying off a real click.
  const nextPickDate = useMemo(() => days.find(([d]) => d >= todayKey)?.[0], [days, todayKey])
  const cardDate = selected ?? (isDesktop ? (nextPickDate ?? todayKey) : undefined)
  // Day-detail card for the card's day (panel on desktop, stacked on mobile).
  const selectedSlots = useMemo(() => (cardDate ? slotsForDate(cardDate) : []), [cardDate, slotsForDate])
  const dayCardEl = cardDate ? (
    <DayTimelineCard
      key={cardDate}
      freeTint={settings.freeFinish === 'daylight' ? '' : settings.freeTint}
      freeSky={settings.freeFinish === 'daylight' ? skyGradient(settings.daylightStops[settings.theme], settings.theme, 90) : undefined}
      date={cardDate}
      slots={selectedSlots}
      windows={settings.windows}
      busy={combinedBusy}
      now={new Date(nowMs)}
      dayStart={settings.dayStart}
      windowOrder={winKeys}
      dayInfo={dayInfo}
      slotInfo={slotInfo}
      overlapBusy={showOverlap && overlapHighlight.has(cardDate) ? relationship.overlapBusy : undefined}
      overlapShadeColor={overlapColor}
      partnerBusy={rel ? relationship.partnerBusy : undefined}
      partnerName={rel ? partnerName : undefined}
      reasons={rel ? relationship.dateReasons.get(cardDate) : undefined}
      events={settings.dayEventCalendarIds.length ? eventsForDate(cardDate) : undefined}
      calendarColors={calColors}
      onPlanDate={rel ? planDate : undefined}
      dateMinHours={settings.dateMinHours}
      share={isDesktop ? shareSolo : undefined}
      onHold={isDesktop ? holdSlot : undefined}
      holdTargets={holdTargets}
      holdDefaults={holdDefaults}
      onWhatIf={isDesktop ? () => openWhatIf(cardDate, selectedSlots) : undefined}
    />
  ) : null

  // Desktop: Escape clears an active query first, else the day selection (panel →
  // metrics). Mobile uses the sheet's own Escape handler, so guard on isDesktop.
  useEffect(() => {
    if (!isDesktop || (!selected && !query.active && !whatIf)) return
    const onKey = (e: KeyboardEvent) => {
      // A popover (e.g. a Radix Select) that closed on this Escape already
      // handled it; don't also clear the page state underneath.
      if (e.key !== 'Escape' || e.defaultPrevented) return
      if (whatIf) setWhatIf(null)
      else if (query.active) query.clear()
      else setSelected(undefined)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isDesktop, selected, query.active, query.clear, whatIf])

  const topPicks = {
    count: topPicksCount,
    active: highlightPicks,
    color: getColor(settings, 'metric.default'),
    onToggle: () => setHighlightPicks((v) => !v),
    weekPicks: {
      count: weekPicks.size,
      n: settings.freeSlotCountWeek,
      active: showWeekPicks,
      color: getColor(settings, 'metric.default'),
      onToggle: () => setShowWeekPicks((v) => !v),
    },
  }
  const nudgeTitle = dateNudge
    ? `Last date: ${dateNudge.last ? relDayLabel(dateNudge.last) : 'none yet'} · Next: ${
        dateNudge.next ? relDayLabel(dateNudge.next) : 'none scheduled'
      }`
    : undefined

  // Soonest upcoming date-option day — the target the "Plan" verb jumps to.
  const nextDateOption = useMemo(() => {
    const today = format(new Date(nowMs), 'yyyy-MM-dd')
    return [...relationship.dateSet].filter((d) => d >= today).sort()[0]
  }, [relationship.dateSet, nowMs])

  // Idle left rail (B-26): the soonest top picks as one-tap rows. `days` is
  // already the ranked pick list ordered by date; keep the nearest few and tag
  // each with its free hours. Every entry is a top month pick, so all star.
  const nextPicks = useMemo<PickAction[]>(
    () =>
      days.slice(0, 4).map(([date, slots]) => ({
        date,
        label: relativeDayLabel(new Date(date + 'T12:00:00'), new Date(nowMs)),
        hours: freeHours(slots),
      })),
    [days, nowMs],
  )

  // Right-rail "Layers" legend — the overlay toggles lifted off the stat cards.
  // Configures which highlights the canvas carries; status/actions live below it.
  const legendItems = useMemo<LegendItem[]>(() => {
    // B-101: grouped as Picks, You and [partner], Free time, Tracked; the order
    // here is the order icons take on a day (see `layers`).
    const dateKey = rel && dateRule ? `rule:${dateRule.id}` : undefined
    const ruleItem = ({ rule, matched }: (typeof metrics.ruleResults)[number], group: LegendItem['group']): LegendItem => ({
      key: `rule:${rule.id}`,
      label: rule.name,
      group,
      icon: rule.icon,
      count: matched.length,
      active: metrics.activeKeys.has(`rule:${rule.id}`),
      onToggle: () => metrics.toggle(`rule:${rule.id}`),
    })
    const items: LegendItem[] = [
      ...(settings.budgets.length
        ? [
            {
              key: 'budget-days',
              label: 'Days to protect',
              group: 'picks' as const,
              Icon: Shield,
              iconColor: SHIELD_RED,
              count: budgetDays.size,
              active: showBudgetDays,
              onToggle: () => setShowBudgetDays((v) => !v),
            },
          ]
        : []),
      {
        key: 'picks',
        label: 'Top picks',
        group: 'picks',
        Icon: Star,
        iconColor: STAR_GOLD,
        count: topPicksCount,
        active: highlightPicks,
        onToggle: () => setHighlightPicks((v) => !v),
      },
      {
        key: 'week-picks',
        label: `Top ${settings.freeSlotCountWeek} this week`,
        group: 'picks',
        Icon: Medal,
        count: weekPicks.size,
        active: showWeekPicks,
        onToggle: () => setShowWeekPicks((v) => !v),
      },
    ]
    if (rel) {
      // No date rule ("None", B-72): no date candidates, so no legend entry.
      if (dateRule)
        items.push({
          key: 'dates',
          label: 'Date options',
          group: 'together',
          Icon: Heart,
          iconColor: dateColor,
          count: relationship.dateSet.size,
          active: showDates,
          onToggle: () => setShowDates((v) => !v),
        })
      items.push(
        {
          key: 'overlap',
          label: 'Our overlap',
          group: 'together',
          Icon: Blend,
          iconColor: dateColor,
          count: relationship.overlapSet.size,
          active: showOverlap,
          onToggle: () => setShowOverlap((v) => !v),
          children: [
            { key: 'ov-weekends', label: 'Weekends', group: 'together', count: relationship.overlapWeekendSet.size, active: showOverlapWeekends, onToggle: () => setShowOverlapWeekends((v) => !v) },
            { key: 'ov-weeknights', label: 'Weeknights', group: 'together', count: relationship.overlapWeeknightSet.size, active: showOverlapWeeknights, onToggle: () => setShowOverlapWeeknights((v) => !v) },
            { key: 'ov-bothoff', label: 'Both off', group: 'together', count: relationship.bothOffSet.size, active: showOverlapOffDays, onToggle: () => setShowOverlapOffDays((v) => !v) },
          ],
        },
        {
          key: 'partner-off',
          label: `${partnerName} off work`,
          group: 'together',
          Icon: BriefcaseX,
          iconColor: dateColor,
          count: relationship.notWorkingSet.size,
          active: showNotWorking,
          onToggle: () => setShowNotWorking((v) => !v),
        },
      )
      const dr = metrics.ruleResults.find(({ rule }) => `rule:${rule.id}` === dateKey)
      // B-118: the date rule is always the filled heart, whatever icon it has saved.
      if (dr) items.push({ ...ruleItem(dr, 'together'), icon: undefined, Icon: FilledHeart, iconColor: dateColor })
    }
    items.push(
      {
        key: 'evenings',
        label: 'Unbooked evenings',
        group: 'free',
        Icon: Moon,
        iconColor: eveningColor,
        count: metrics.eveningDates.length,
        active: metrics.activeKeys.has('evenings'),
        onToggle: () => metrics.toggle('evenings'),
      },
      {
        key: 'weekend',
        label: 'Free weekend days',
        group: 'free',
        Icon: Sun,
        iconColor: weekendColor,
        count: metrics.weekendDates.length,
        active: metrics.activeKeys.has('weekend'),
        onToggle: () => metrics.toggle('weekend'),
      },
      ...metrics.ruleResults
        .filter(({ rule }) => `rule:${rule.id}` !== dateKey)
        // B-119: the colour set in Appearance; unset leaves the legend's own gray.
        .map((r) => ({ ...ruleItem(r, 'tracked'), iconColor: settings.metricColors[`rule:${r.rule.id}`] })),
    )
    return items
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    topPicksCount, highlightPicks, weekPicks.size, showWeekPicks, metrics, settings.metricColors, settings.freeSlotCountWeek,
    settings.budgets.length, budgetDays.size, showBudgetDays, rel, partnerName, relationship, partnerOffColor, overlapColor, dateColor,
    showNotWorking, showOverlap, showOverlapWeekends, showOverlapWeeknights, showOverlapOffDays, showDates, dateRule,
  ])

  // Denominators for the ambient scarcity meters: how many weekend days / total
  // days remain in the viewed month (from today when it's the current month).
  const monthTotals = useMemo(() => {
    const from = metrics.isCurrent ? startOfDay(new Date(nowMs)) : startOfMonth(selectedMonth)
    const to = endOfMonth(selectedMonth)
    if (to < from) return { days: 0, weekendDays: 0 }
    const all = eachDayOfInterval({ start: from, end: to })
    return { days: all.length, weekendDays: all.filter((d) => getDay(d) === 0 || getDay(d) === 6).length }
  }, [metrics.isCurrent, selectedMonth, nowMs])

  // Right-rail "Defense" column — number-led status, phrased defensively, each with
  // an ambient meter and a contextual verb. The date cadence is a first-class row.
  // Closed-month sparkline for a metric key (B-21): the 12 months before this one.
  const sparkFor = useCallback(
    (key: string, label: string, accent = colorFor(key)) => {
      const last = monthKey(subMonths(startOfMonth(new Date(nowMs)), 1))
      const series = metricSeries(history.records, key, last, 12)
      return <MetricSparkline series={series} label={label} accent={accent} />
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [history.records, nowMs, settings.metricColors],
  )
  const defenseRows = useMemo<DefenseRow[]>(() => {
    const month = format(selectedMonth, 'MMMM')
    const scope = metrics.isCurrent ? `left in ${month}` : `in ${month}`
    const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)
    const rows: DefenseRow[] = []
    // Zero free days across the whole horizon: the map matters most here, so the
    // canvas stays put and the rail leads with a red alert instead (B-26).
    if (days.length === 0) {
      rows.push({
        key: 'no-free',
        value: 0,
        label: 'free days ahead',
        detail: `nothing open in the next ${lookahead} days`,
        accent: '#f43f5e',
        meter: { value: 1, max: 1, warn: true },
      })
    }
    if (velocity) {
      const phrase = velocityPhrase(velocity)
      rows.push({
        key: 'velocity',
        value: phrase.hero,
        label: phrase.label,
        detail: phrase.detail,
        accent: '#f43f5e',
        action: {
          label: 'View',
          onClick: () => {
            setYearOpen(false)
            setSelectedMonth(startOfMonth(new Date(velocity.month + '-01T12:00:00')))
          },
        },
      })
    }
    for (const { budget, status } of budgetViews) {
      const phrase = budgetPhrase(status, new Date(nowMs))
      const rowKey = `budget:${budget.id}`
      const best = status.state === 'tight' || status.state === 'short' ? status.candidates[0] : undefined
      const day = best ? new Date(best.date + 'T12:00:00') : null
      const what = !best || !day
        ? ''
        : status.target === 'clear-weekend'
          ? `the ${format(day, 'MMM d')} weekend`
          : status.target === 'weekend-day'
            ? format(day, 'EEE M/d')
            : `${format(day, 'EEE M/d')} ${status.target}`
      // Armed only while its day stays selected: picking another day cancels.
      const armed = armedProtect === rowKey && !!best && selected === best.date
      rows.push({
        key: rowKey,
        value: phrase.hero,
        label: phrase.label,
        detail: armed
          ? `${what} · "${holdDefaults.title}" on ${holdTargets.find((c) => c.id === holdDefaults.calendarId)?.summary ?? 'no calendar'}`
          : budget.name && !phrase.label.toLowerCase().includes(budget.name.trim().toLowerCase())
            ? `${budget.name} · ${phrase.detail}`
            : phrase.detail,
        accent: BUDGET_COLORS[status.state],
        meter: { value: status.have, max: status.need, warn: status.state === 'short' },
        action: best
          ? armed
            ? {
                label: protecting ? 'Holding…' : `Confirm hold`,
                active: true,
                disabled: protecting || !holdDefaults.calendarId,
                onClick: () =>
                  void protectCandidate(best, what).catch((e: unknown) =>
                    notifyError(e instanceof Error ? e.message : String(e)),
                  ),
              }
            : {
                label: `Protect ${status.target === 'clear-weekend' ? format(day!, 'M/d') : format(day!, 'EEE')}`,
                onClick: () => {
                  setArmedProtect(rowKey)
                  if (query.active) query.clear()
                  setSelected(best.date)
                },
              }
          : undefined,
      })
    }
    rows.push(
      {
        key: 'weekend',
        value: metrics.weekendDates.length,
        label: `free weekend ${plural(metrics.weekendDates.length, 'day', 'days')}`,
        detail: scope,
        accent: colorFor('weekend'),
        meter: { value: metrics.weekendDates.length, max: monthTotals.weekendDays },
        trend: sparkFor('weekend', 'free weekend days'),
        action: {
          label: metrics.activeKeys.has('weekend') ? 'Hide' : 'Show',
          active: metrics.activeKeys.has('weekend'),
          onClick: () => metrics.toggle('weekend'),
        },
      },
      ...(countdown
        ? [
            {
              key: 'countdown',
              value: countdown.saturdays.free,
              label: `free ${plural(countdown.saturdays.free, 'Saturday', 'Saturdays')}`,
              detail:
                horizonPhrase(countdown.horizon) +
                (countdown.sundays.free ? ` · +${countdown.sundays.free} ${plural(countdown.sundays.free, 'Sunday', 'Sundays')}` : ''),
              accent: colorFor('weekend'),
              meter: {
                value: countdown.saturdays.free,
                max: countdown.saturdays.total,
                warn: countdown.saturdays.total > 0 && countdown.saturdays.free === 0,
              },
            },
          ]
        : []),
      {
        key: 'evenings',
        value: metrics.eveningDates.length,
        label: `unbooked ${plural(metrics.eveningDates.length, 'evening', 'evenings')}`,
        detail: scope,
        accent: colorFor('evenings'),
        meter: { value: metrics.eveningDates.length, max: monthTotals.days },
        trend: sparkFor('evenings', 'unbooked evenings'),
        action: {
          label: metrics.activeKeys.has('evenings') ? 'Hide' : 'Show',
          active: metrics.activeKeys.has('evenings'),
          onClick: () => metrics.toggle('evenings'),
        },
      },
    )
    // Rituals (B-20): a soft rhythm line per cadenced rule — "1/3 gym this week"
    // plus the best free day to book the next one. No streaks, no red.
    for (const { rule, rhythm } of rituals) {
      const name = rule.name.toLowerCase()
      const dayLabel = (d: string) => format(new Date(d + 'T12:00:00'), 'EEE M/d')
      const suggestion = rhythm.suggestion
      const plan = suggestion
        ? {
            label: 'Plan',
            onClick: () => {
              if (query.active) query.clear()
              setSelected(suggestion)
            },
          }
        : undefined
      if (rhythm.kind === 'quota') {
        const have = rhythm.done + rhythm.planned
        const period = rule.cadence!.every === 1 ? 'this week' : 'this period'
        const parts = [
          // B-74: short enough to sit beside the value on one or two lines.
          rhythm.planned ? `${rhythm.planned} booked` : null,
          rhythm.open === 0 ? 'all set' : rhythm.suggestion ? `next ${dayLabel(rhythm.suggestion)}` : null,
        ].filter(Boolean)
        rows.push({
          key: `ritual:${rule.id}`,
          value: `${have}/${rhythm.target}`,
          label: `${name} ${period}`,
          icon: rule.icon,
          detail: parts.length ? parts.join(' · ') : cadenceLabel(rule.cadence!),
          accent: colorFor(`rule:${rule.id}`),
          meter: { value: have, max: rhythm.target },
          action: plan,
        })
      } else {
        const lastPart = rhythm.last ? `last ${relDayLabel(rhythm.last)}` : `no ${name} yet`
        rows.push({
          key: `ritual:${rule.id}`,
          value: rhythm.next ? dayLabel(rhythm.next) : rhythm.dueIn !== null ? Math.max(0, rhythm.dueIn) : '—',
          label: rhythm.next
            ? `next ${name}`
            : rhythm.dueIn !== null && rhythm.dueIn > 0
              ? `${plural(rhythm.dueIn, 'day', 'days')} until ${name} is due`
              : `${name} is due`,
          icon: rule.icon,
          detail: `${cadenceLabel(rule.cadence!)} · ${lastPart}`,
          accent: colorFor(`rule:${rule.id}`),
          action: plan,
        })
      }
    }
    if (rel) {
      rows.push({
        key: 'overlap',
        value: relationship.overlapSet.size,
        label: `${plural(relationship.overlapSet.size, 'day', 'days')} free together`,
        detail: 'ahead',
        accent: overlapColor,
        together: true,
        action: {
          label: showOverlap ? 'Hide' : 'Show',
          active: showOverlap,
          onClick: () => setShowOverlap((v) => !v),
        },
      })
      if (dateNudge) {
        const lastLabel = dateNudge.last ? relDayLabel(dateNudge.last) : 'no date logged yet'
        // Hero number = days until due, or days overdue; the row leads with urgency.
        const overdueBy =
          dateNudge.overdue && dateNudge.daysSince !== null ? dateNudge.daysSince - dateNudge.everyDays : null
        const dateTrend = dateRule ? sparkFor(`rule:${dateRule.id}`, dateRule.name.toLowerCase(), dateColor) : undefined
        const dateAction = {
          label: 'Plan',
          disabled: !nextDateOption,
          onClick: () => {
            if (!nextDateOption) return
            if (query.active) query.clear()
            setSelected(nextDateOption)
          },
        }
        rows.push(
          overdueBy !== null
            ? {
                key: 'date-rhythm',
                value: overdueBy,
                label: `${plural(overdueBy, 'day', 'days')} overdue for a date`,
                detail: `last ${lastLabel}`,
                accent: dateColor,
                meter: { value: 1, max: 1, warn: true },
                action: dateAction,
                trend: dateTrend,
                together: true,
              }
            : {
                key: 'date-rhythm',
                value: dateNudge.dueIn ?? '—',
                label: dateNudge.dueIn !== null ? `${plural(dateNudge.dueIn, 'day', 'days')} to next date` : 'date cadence',
                detail: `last ${lastLabel}`,
                accent: dateColor,
                meter:
                  dateNudge.dueIn !== null && dateNudge.everyDays > 0
                    ? { value: dateNudge.everyDays - dateNudge.dueIn, max: dateNudge.everyDays }
                    : undefined,
                action: dateAction,
                trend: dateTrend,
                together: true,
              },
        )
      }
    }
    return rows
  }, [
    days.length, lookahead, selectedMonth, metrics, monthTotals, countdown, velocity, rel, relationship.overlapSet.size, showOverlap, dateNudge,
    relDayLabel, nextDateOption, query, colorFor, overlapColor, dateColor, sparkFor, dateRule,
    budgetViews, nowMs, armedProtect, rituals, setSelected, selected, protecting, holdDefaults, holdTargets, protectCandidate,
  ])
  // "Me & {Partner}" relationship cards — the deprecated/frozen mobile stack only;
  // desktop reads the same state through the LayersLegend + DefenseRail instead.
  const relCardsMobile = (
    <RelationshipStats
      partnerName={partnerName}
      partnerOff={relationship.notWorkingSet.size}
      overlapTotal={relationship.overlapSet.size}
      overlapWeekends={relationship.overlapWeekendSet.size}
      overlapWeeknights={relationship.overlapWeeknightSet.size}
      bothOff={relationship.bothOffSet.size}
      dateOptions={relationship.dateSet.size}
      partnerOffColor={partnerOffColor}
      overlapColor={overlapColor}
      dateColor={dateColor}
      showNotWorking={showNotWorking}
      showOverlap={showOverlap}
      showOverlapWeekends={showOverlapWeekends}
      showOverlapWeeknights={showOverlapWeeknights}
      showOverlapOffDays={showOverlapOffDays}
      showDates={showDates}
      onToggleNotWorking={() => setShowNotWorking((v) => !v)}
      onToggleOverlap={() => setShowOverlap((v) => !v)}
      onToggleWeekends={() => setShowOverlapWeekends((v) => !v)}
      onToggleWeeknights={() => setShowOverlapWeeknights((v) => !v)}
      onToggleOffDays={() => setShowOverlapOffDays((v) => !v)}
      onToggleDates={() => setShowDates((v) => !v)}
      overdue={!!dateNudge?.overdue}
      nudgeTitle={nudgeTitle}
    />
  )

  // First run (B-12): nothing to compute until blocking calendars are picked.
  if (needsSetup) return <WelcomeCard signedIn={hasEverSignedIn()} onOpenSettings={onOpenSettings} />

  return (
    <div className="space-y-4 xl:flex xl:h-[calc(100dvh-4.5rem)] xl:min-h-0 xl:flex-col xl:gap-4 xl:space-y-0">
      {!isDesktop && <MetricsStats {...metrics} colorFor={colorFor} topPicks={topPicks} />}
      {!isDesktop && rel && relCardsMobile}
      {error && <ErrorBanner message={error} onSignIn={authRequired ? handleSignIn : undefined} />}
      {/* Cold load only: useEvents sets loading just when there's no data yet
          (warm loads paint from cache). Desktop gets a layout-true skeleton (B-11). */}
      {loading && (isDesktop ? <CalendarSkeleton month={selectedMonth} /> : <Spinner />)}
      {/* Mobile (frozen) keeps the terse zero-free fallback; desktop always
          renders the canvas and reframes zero-free as a defense alert (B-26). */}
      {!isDesktop && !loading && !error && days.length === 0 && (
        <p className="py-8 text-center text-slate-500 dark:text-slate-400">
          No free slots in the next {lookahead} days. Busy life!
        </p>
      )}
      {!loading && !error && (isDesktop || days.length > 0) && (() => {
        const calendar = (
          <FreeCalendar
            days={days}
            windows={settings.windows}
            busy={canvasBusy}
            now={new Date(nowMs)}
            maxDate={new Date(maxDateMs)}
            dayStart={settings.dayStart}
            highlightPicks={highlightPicks}
            selected={selected}
            outlined={cardDate}
            onSelectDay={(d) => {
              setSelected((prev) => (!isDesktop && prev === d ? undefined : d))
              // Ghost mode: picking a day moves the tentative event there.
              if (whatIf && d >= todayKey && d <= maxDateKey) setWhatIf({ ...whatIf, date: d })
            }}
            slotsForDate={slotsForDate}
            hoverContent={windowHover}
            layers={ghostLayers}
            windowBlocks={windowBlocks}
            windowColor={getColor(settings, 'getaway.window')}
            overlapBusy={showOverlap ? relationship.overlapBusy : undefined}
            overlapShadeColor={overlapColor}
            overlapShadeDates={overlapHighlight}
            shades={shades}
            selectedMonth={selectedMonth}
            onSelectMonth={(m) => setSelectedMonth(startOfMonth(m))}
            headerSlot={isDesktop ? <QueryModeBar query={query} winKeys={winKeys} rel={rel} /> : undefined}
            queryRange={query.range ? { start: query.range[0].getTime(), end: query.range[1].getTime() } : null}
            onOpenYear={isDesktop ? () => setYearOpen(true) : undefined}
            onSelectToday={setSelected}
            freeTint={settings.freeTint}
            freeFinish={settings.freeFinish}
            daylightStops={settings.daylightStops}
          />
        )
        if (!isDesktop) {
          return (
            <>
              {calendar}
              <BottomSheet open={!!selected} onClose={() => setSelected(undefined)}>
                {dayCardEl}
              </BottomSheet>
            </>
          )
        }
        return (
          <>
            <div className="flex items-start gap-4 xl:min-h-0 xl:flex-1 xl:items-stretch">
              <aside className="w-96 shrink-0">
                <div className="sticky top-0 max-h-full overflow-y-auto px-1">
                  {basket.items.length > 0 && (
                    <ShareBasket
                      items={basket.items}
                      now={new Date(nowMs)}
                      windowOrder={winKeys}
                      onRemove={basket.remove}
                      onClear={basket.clear}
                    />
                  )}
                  {whatIf ? (
                    <WhatIfCard
                      draft={whatIf}
                      onChange={changeWhatIf}
                      minDate={todayKey}
                      maxDate={maxDateKey}
                      lines={whatIfLines}
                      problem={whatIfHypo.problem}
                      onClear={() => setWhatIf(null)}
                    />
                  ) : query.mode.kind === 'getaway' && query.range ? (
                    <TripResults
                      runs={trip.runs}
                      misses={trip.misses}
                      skipped={trip.skipped}
                      balances={trip.balances}
                      days={query.tripDays}
                      knownUntil={knownUntil}
                      bothOfUs={query.bothOfUs && rel}
                      lenient={query.lenient}
                      holidayNote={(d) => holidayNote(holidays.events ?? [], d, 1)}
                      onPick={(run) => {
                        setSelectedMonth(startOfMonth(new Date(run.best.start + 'T12:00:00')))
                        setSelected(run.best.start)
                      }}
                      onClear={query.clear}
                      sort={settings.tripSort}
                      today={todayYmd}
                      onSort={(tripSort) => updateSettings({ tripSort })}
                    />
                  ) : query.active && query.range ? (
                    <QueryResults
                      range={query.range}
                      slots={querySlots}
                      summary={querySummary}
                      windowOrder={winKeys}
                      bothOfUs={query.bothOfUs && rel}
                      dayInfo={dayInfo}
                      slotInfo={query.bothOfUs && rel ? mutualSlotInfo : slotInfo}
                      onClear={query.clear}
                      share={shareQuery}
                      onShareAll={() => basket.addAll(querySlots, queryMutual)}
                    />
                  ) : (
                    <div className="space-y-4">
                    {dayCardEl}
                    <NextActions
                      picks={nextPicks}
                      ritual={
                        dateNudge?.overdue
                          ? {
                              text:
                                dateNudge.daysSince !== null && dateNudge.daysSince - dateNudge.everyDays > 0
                                  ? `${dateNudge.daysSince - dateNudge.everyDays} days overdue for a date`
                                  : 'Time to plan a date',
                              detail: dateNudge.last ? `last date ${relDayLabel(dateNudge.last)}` : 'no date logged yet',
                              disabled: !nextDateOption,
                            }
                          : undefined
                      }
                      onPick={setSelected}
                      onWhatIf={() => {
                        const [date, slots] = days[0] ?? [format(addDays(new Date(nowMs), 1), 'yyyy-MM-dd'), []]
                        openWhatIf(date, slots)
                      }}
                      onSharePicks={() => basket.addAll(days.slice(0, nextPicks.length).flatMap(([, slots]) => slots))}
                      onRitual={() => {
                        if (nextDateOption) setSelected(nextDateOption)
                      }}
                    />
                    </div>
                  )}
                </div>
              </aside>
              <div className="min-w-0 flex-1 xl:h-full">
                {yearOpen ? (
                  <YearReview
                    metrics={yearMetrics}
                    colorFor={colorFor}
                    missing={history.missing}
                    working={history.working}
                    error={history.error}
                    onBackfill={history.backfill}
                    onClose={() => setYearOpen(false)}
                  />
                ) : (
                  calendar
                )}
              </div>
              <aside className="w-72 shrink-0">
                {/* B-101: Defense and Layers as two tabs; opens on Defense. */}
                <Tabs value={railTab} onValueChange={setRailTab} className="sticky top-0 max-h-full overflow-y-auto px-1">
                  <TabsList className="w-full">
                    <TabsTrigger value="defense">Defense</TabsTrigger>
                    <TabsTrigger value="layers">Layers</TabsTrigger>
                  </TabsList>
                  {/* Both stay mounted (hidden when inactive), so Protect's armed step
                      and the Layers' scroll survive a tab switch. */}
                  <TabsContent value="defense" forceMount hidden={railTab !== 'defense'} className="data-[state=inactive]:hidden">
                    <h2 className="sr-only">Defense</h2>
                    <DefenseRail rows={defenseRows} partnerName={partnerName} />
                  </TabsContent>
                  <TabsContent value="layers" forceMount hidden={railTab !== 'layers'} className="data-[state=inactive]:hidden">
                    <h2 className="sr-only">Layers</h2>
                    <LayersLegend items={legendItems} partnerName={partnerName} />
                  </TabsContent>
                </Tabs>
              </aside>
            </div>
          </>
        )
      })()}
    </div>
  )
}
