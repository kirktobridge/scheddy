import { useMemo } from 'react'
import { buildBusy } from '../lib/metrics'
import { computeRelationshipOverlays, emptyOverlays, type RelationshipOverlays } from '../lib/relationship'
import type { GEvent } from '../api/calendar'
import { useSettings } from '../store/settings'
import type { BusyStreams } from './useBusy'

/** Busy streams the overlays consume (a subset of useBusy's output). */
type OverlayBusy = Pick<BusyStreams, 'busyOpts' | 'jointBusy' | 'partnerBusy' | 'combinedBusy' | 'workBusy'>

/**
 * Relationship overlays for the Free view (see computeRelationshipOverlays):
 * the partner's non-working days, mutual-free days and date candidates for the
 * selected month. Returns empty sets when relationship mode is off. The partner
 * work busy is built here and returned so the what-if simulation (B-22) can
 * rerun the same engine.
 */
export function useRelationshipOverlays(
  busy: OverlayBusy,
  partnerWorkEvents: GEvent[] | null,
  dateMatches: GEvent[],
  range: { startMs: number; lookahead: number; selectedMonth: Date; noDateRule?: boolean },
): RelationshipOverlays & { partnerWorkBusy: ReturnType<typeof buildBusy> } {
  const [settings] = useSettings()
  const rel = settings.relationshipMode
  const partnerName = settings.partnerName || 'Partner'
  const { busyOpts, jointBusy, partnerBusy, combinedBusy, workBusy } = busy
  const { startMs, lookahead, selectedMonth, noDateRule } = range

  const partnerWorkBusy = useMemo(
    () => (rel ? buildBusy(partnerWorkEvents ?? [], busyOpts) : []),
    [rel, partnerWorkEvents, busyOpts],
  )

  return useMemo(() => {
    if (!rel) return { ...emptyOverlays(), partnerWorkBusy }
    const out = computeRelationshipOverlays(
      { combinedBusy, workBusy, jointBusy, partnerBusy, partnerWorkBusy, dateMatches, startMs, lookahead, month: selectedMonth, noDateRule },
      settings,
      partnerName,
    )
    return { ...out, partnerWorkBusy }
  }, [
    rel,
    jointBusy,
    partnerBusy,
    partnerWorkBusy,
    combinedBusy,
    workBusy,
    dateMatches,
    settings,
    partnerName,
    startMs,
    lookahead,
    selectedMonth,
    noDateRule,
  ])
}
