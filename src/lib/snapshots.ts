import { addMonths, format, startOfMonth, subMonths } from 'date-fns'

/**
 * Snapshot records: the pure half of the shared history store (B-21 monthly
 * records, B-16 daily snapshots). Record shapes, keys, month-close detection
 * and retention live here. The IndexedDB persistence is IO, so it lives in
 * src/api/snapshotStore.ts.
 *
 * History stores counts only, never event data (titles, times, attendees).
 * Every record carries a schema version `v` so a later shape change can migrate
 * or skip old rows instead of misreading them.
 */

/** A closed month's metric counts (B-21). Key: `yyyy-MM`. */
export interface MonthlyRecord {
  v: 1
  month: string
  /**
   * Count per metric key, using the same keys as `settings.metricColors`:
   * 'evenings' (unbooked evenings), 'weekend' (free weekend days), and
   * 'rule:<id>' (keyword-rule matches).
   */
  perMetric: Record<string, number>
  /** Display label per metric key as it was at close, so deleted or renamed rules still read. */
  labels: Record<string, string>
  /** When the record was computed (epoch ms). */
  computedAt: number
  /** 'close' = written on the first open after the month ended; 'backfill' = the "load history" action. */
  source: 'close' | 'backfill'
}

/**
 * A daily availability snapshot (B-16 booking velocity). Key: `yyyy-MM-dd`.
 * Written once per day on app open. `free` holds one digit per day from `date`
 * onward: how many of the `windows` free-time windows were free that day. That
 * per-day form is what lets velocity compare a fixed future span across two
 * snapshots, counting only days both covered and still ahead. Counts only, no
 * event data; ~100 bytes a day.
 */
export interface DailySnapshot {
  v: 1
  date: string
  /** How many windows each day has (the max digit). */
  windows: number
  /** Free-window count per day, starting at `date` ("3302…"). */
  free: string
  /**
   * Fingerprint of the settings that shape `free` (windows, threshold,
   * blocking calendars, rules). Snapshots with different fingerprints are not
   * compared: a settings change is not a booking.
   */
  sig: string
  /** Sum of `free`: free window slots from that day to the end of the span. */
  freeSlotsInHorizon: number
  /** Weekend days in the span with every window free. */
  freeWeekendDays: number
}

/** Record type per object store. Add a kind here and in RETENTION. */
export interface SnapshotKinds {
  monthly: MonthlyRecord
  daily: DailySnapshot
}
export type SnapshotKind = keyof SnapshotKinds
export const SNAPSHOT_KINDS: SnapshotKind[] = ['monthly', 'daily']

/** How many records of each kind to keep (newest first). ~10 years / ~2 years. */
export const RETENTION: Record<SnapshotKind, number> = { monthly: 120, daily: 730 }

/** How far back the "load history" backfill reaches, in months. */
export const BACKFILL_MONTHS = 12

/** `yyyy-MM`. Keys sort lexicographically in time order. */
export const monthKey = (d: Date): string => format(d, 'yyyy-MM')
/** `yyyy-MM-dd`. */
export const dayKey = (d: Date): string => format(d, 'yyyy-MM-dd')
/** First day of a `yyyy-MM` key, at local midnight. */
export const monthFromKey = (key: string): Date => new Date(key + '-01T00:00:00')

/** Every month key from `from` to `to` inclusive (ascending); empty when from > to. */
export function monthRange(from: string, to: string): string[] {
  const out: string[] = []
  for (let d = monthFromKey(from); monthKey(d) <= to; d = addMonths(d, 1)) out.push(monthKey(d))
  return out
}

/**
 * Months that should be closed on this app open: every month after the latest
 * recorded one up to last month, so a gap in app usage closes all the skipped
 * months. With no records yet, only last month closes (older history waits for
 * the explicit backfill). Never more than BACKFILL_MONTHS. Never the current month.
 */
export function monthsToClose(existing: Iterable<string>, today: Date, maxBack = BACKFILL_MONTHS): string[] {
  const prev = monthKey(subMonths(startOfMonth(today), 1))
  const floor = monthKey(subMonths(startOfMonth(today), maxBack))
  const have = new Set(existing)
  const past = [...have].filter((k) => k <= prev).sort()
  const latest = past[past.length - 1]
  if (!latest) return [prev]
  const from = monthKey(addMonths(monthFromKey(latest), 1))
  return monthRange(from > floor ? from : floor, prev).filter((k) => !have.has(k))
}

/** Months in the backfill window [today − maxBack, last month] that have no record. */
export function missingMonths(existing: Iterable<string>, today: Date, maxBack = BACKFILL_MONTHS): string[] {
  const have = new Set(existing)
  const prev = monthKey(subMonths(startOfMonth(today), 1))
  const floor = monthKey(subMonths(startOfMonth(today), maxBack))
  return monthRange(floor, prev).filter((k) => !have.has(k))
}

/** Keys to delete so only the newest `keep` remain. */
export function keysToPrune(keys: Iterable<string>, keep: number): string[] {
  const sorted = [...keys].sort()
  return sorted.slice(0, Math.max(0, sorted.length - keep))
}

/** The store key of a record. */
export function keyOf<K extends SnapshotKind>(kind: K, rec: SnapshotKinds[K]): string {
  return kind === 'monthly' ? (rec as MonthlyRecord).month : (rec as DailySnapshot).date
}

/** Records this build can read: right schema version, key present. Older/newer rows are skipped. */
export function isReadable<K extends SnapshotKind>(kind: K, rec: unknown): rec is SnapshotKinds[K] {
  if (!rec || typeof rec !== 'object') return false
  const r = rec as { v?: unknown; month?: unknown; date?: unknown }
  return r.v === 1 && typeof (kind === 'monthly' ? r.month : r.date) === 'string'
}

const isNumRecord = (v: unknown): v is Record<string, number> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((n) => typeof n === 'number' && Number.isFinite(n))
const isStrRecord = (v: unknown): v is Record<string, string> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((n) => typeof n === 'string')

/**
 * Monthly records from an export file's optional `history.monthly` section (B-28).
 * Lenient: a missing section yields none, and malformed entries are skipped.
 */
export function parseHistoryImport(parsed: unknown): MonthlyRecord[] {
  const monthly = (parsed as { history?: { monthly?: unknown } } | null)?.history?.monthly
  if (!Array.isArray(monthly)) return []
  const out: MonthlyRecord[] = []
  for (const r of monthly) {
    if (!isReadable('monthly', r)) continue
    const m = r as MonthlyRecord
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m.month) || !isNumRecord(m.perMetric) || !isStrRecord(m.labels)) continue
    if (typeof m.computedAt !== 'number' || (m.source !== 'close' && m.source !== 'backfill')) continue
    out.push({ v: 1, month: m.month, perMetric: m.perMetric, labels: m.labels, computedAt: m.computedAt, source: m.source })
  }
  return out
}

/** Imported records for months not already recorded; the existing record wins on conflict. */
export function newMonthlyRecords(existing: MonthlyRecord[], incoming: MonthlyRecord[]): MonthlyRecord[] {
  const have = new Set(existing.map((r) => r.month))
  return incoming.filter((r) => !have.has(r.month))
}
