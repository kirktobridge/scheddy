import { subMonths } from 'date-fns'
import { splitLegacyLabel } from './metricIcons'
import { monthFromKey, monthKey, monthRange, type MonthlyRecord } from './snapshots'

/**
 * Trends over closed-month history (B-21). Pure and deliberately plain: a
 * month series per metric, the latest month against its trailing average, and
 * best/worst months. No regression, no significance tests.
 */

export interface SeriesPoint {
  month: string
  /** null = no record for that month (gap in history). */
  value: number | null
}

/** The `n` months ending at `endMonth` (inclusive), oldest first, with gaps as null. */
export function metricSeries(records: MonthlyRecord[], key: string, endMonth: string, n: number): SeriesPoint[] {
  const byMonth = new Map(records.map((r) => [r.month, r]))
  const start = monthKey(subMonths(monthFromKey(endMonth), n - 1))
  return monthRange(start, endMonth).map((month) => {
    const v = byMonth.get(month)?.perMetric[key]
    return { month, value: typeof v === 'number' ? v : null }
  })
}

export type Direction = 'up' | 'down' | 'flat'

export interface Trend {
  /** The most recent recorded month and its value. */
  month: string
  latest: number
  /** Mean of up to `window` recorded months before it. */
  baseline: number
  /** latest − baseline. */
  delta: number
  /** delta / baseline; null when the baseline is 0. */
  pct: number | null
  direction: Direction
  /** How many months the baseline averages (1…window). */
  baselineMonths: number
}

/** Changes smaller than this fraction of the baseline, or under 1 in absolute terms, read as flat. */
export const FLAT_PCT = 0.15

/**
 * The latest recorded month against the mean of the `window` recorded months
 * before it ("down 40% vs. the last 3 months"). Gaps are skipped, not counted
 * as zero. Null with fewer than 2 recorded months.
 */
export function trendOf(series: SeriesPoint[], window = 3): Trend | null {
  const recorded = series.filter((p): p is { month: string; value: number } => p.value !== null)
  if (recorded.length < 2) return null
  const last = recorded[recorded.length - 1]
  const prior = recorded.slice(Math.max(0, recorded.length - 1 - window), recorded.length - 1)
  const baseline = prior.reduce((s, p) => s + p.value, 0) / prior.length
  const delta = last.value - baseline
  const pct = baseline === 0 ? null : delta / baseline
  const flat = Math.abs(delta) < 1 || (pct !== null && Math.abs(pct) < FLAT_PCT)
  return {
    month: last.month,
    latest: last.value,
    baseline,
    delta,
    pct,
    direction: flat ? 'flat' : delta > 0 ? 'up' : 'down',
    baselineMonths: prior.length,
  }
}

/** "down 40% vs. 3-mo avg", "up 50% vs. prior month", "up from 0", "steady". Short enough for a rail row. */
export function trendPhrase(t: Trend): string {
  if (t.direction === 'flat') return 'steady'
  if (t.pct === null) return 'up from 0'
  const base = t.baselineMonths === 1 ? 'prior month' : `${t.baselineMonths}-mo avg`
  return `${t.direction} ${Math.round(Math.abs(t.pct) * 100)}% vs. ${base}`
}

export interface MetricYear {
  key: string
  label: string
  /** Metric icon name (B-97), for rule metrics. */
  icon?: string
  series: SeriesPoint[]
  /** Sum over recorded months. */
  total: number
  /** Recorded months only; null when none. Ties go to the most recent month. */
  best: SeriesPoint | null
  worst: SeriesPoint | null
  trend: Trend | null
}

/**
 * The year-in-review: for each metric, the `months` months ending at
 * `endMonth`, its total, best and worst month, and its trend. Metric keys come
 * from `keys` (current settings) plus any key present in the records, so a
 * deleted rule's history still shows under its stored label.
 */
export function yearReview(
  records: MonthlyRecord[],
  endMonth: string,
  keys: { key: string; label: string; icon?: string }[],
  months = 12,
): MetricYear[] {
  const labels = new Map(keys.map((k) => [k.key, { label: k.label, icon: k.icon }]))
  const window = metricSeries(records, 'evenings', endMonth, months).map((p) => p.month)
  const inWindow = records.filter((r) => window.includes(r.month))
  for (const r of inWindow) {
    for (const key of Object.keys(r.perMetric)) {
      if (labels.has(key)) continue
      // Records saved before B-97 carry "❤️ Date nights"; show the icon, not the emoji.
      const { icon, text } = splitLegacyLabel(r.labels[key] ?? key)
      labels.set(key, { label: text, icon })
    }
  }
  return [...labels].map(([key, { label, icon }]) => {
    const series = metricSeries(records, key, endMonth, months)
    const recorded = series.filter((p) => p.value !== null)
    const pick = (better: (a: number, b: number) => boolean) =>
      recorded.reduce<SeriesPoint | null>((acc, p) => (acc === null || !better(acc.value!, p.value!) ? p : acc), null)
    return {
      key,
      label,
      ...(icon ? { icon } : {}),
      series,
      total: recorded.reduce((s, p) => s + p.value!, 0),
      // `!better(acc, p)` keeps the later month on ties.
      best: pick((a, b) => a > b),
      worst: pick((a, b) => a < b),
      trend: trendOf(series),
    }
  })
}
