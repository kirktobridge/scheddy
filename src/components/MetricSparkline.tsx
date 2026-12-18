import { format } from 'date-fns'
import { monthFromKey } from '../lib/snapshots'
import { trendOf, trendPhrase, type SeriesPoint } from '../lib/trends'

/**
 * A tiny column sparkline of closed-month history (B-21): one column per month,
 * recent months in a recessive gray and the latest closed month in the metric's
 * layer color, with the plain-words trend beside it. Single series, so no
 * legend; each column carries its month and value on hover/focus via <title>,
 * and the Year view is the full table. Renders nothing with fewer than two
 * recorded months (no trend to show yet).
 */
export default function MetricSparkline({
  series,
  label,
  accent,
  width = 84,
  height = 18,
}: {
  series: SeriesPoint[]
  /** What the series counts, for the accessible name ("unbooked evenings"). */
  label: string
  accent: string
  width?: number
  height?: number
}) {
  const trend = trendOf(series)
  if (!trend) return null
  const max = Math.max(1, ...series.map((p) => p.value ?? 0))
  const gap = 2
  const slot = width / series.length
  const barW = Math.max(1, Math.min(6, slot - gap))
  const lastIdx = series.map((p) => p.value !== null).lastIndexOf(true)
  const phrase = trendPhrase(trend)
  const monthName = (m: string) => format(monthFromKey(m), 'MMM yyyy')
  const summary = `${label}, last ${series.length} months: ${series
    .map((p) => `${format(monthFromKey(p.month), 'MMM')} ${p.value ?? 'no data'}`)
    .join(', ')}. ${monthName(trend.month)}: ${phrase}.`
  return (
    <div className="mt-1.5 flex items-end gap-2 pl-1.5" data-testid="metric-sparkline">
      <svg width={width} height={height} role="img" aria-label={summary} className="shrink-0 overflow-visible">
        {/* Baseline hairline, so a zero month still reads as "recorded, nothing". */}
        <line x1={0} x2={width} y1={height - 0.5} y2={height - 0.5} className="stroke-slate-200 dark:stroke-slate-700" strokeWidth={1} />
        {series.map((p, i) => {
          const x = i * slot + (slot - barW) / 2
          const h = p.value === null ? 0 : Math.max(p.value > 0 ? 2 : 0, (p.value / max) * (height - 1))
          return (
            <g key={p.month}>
              {/* Hit target: the whole column slot, taller than the mark. */}
              <rect x={i * slot} y={0} width={slot} height={height} fill="transparent">
                <title>{`${monthName(p.month)}: ${p.value ?? 'no data'}`}</title>
              </rect>
              {h > 0 && (
                <rect
                  x={x}
                  y={height - 1 - h}
                  width={barW}
                  height={h}
                  rx={1}
                  className={i === lastIdx ? undefined : 'fill-slate-400 dark:fill-slate-500'}
                  style={i === lastIdx ? { fill: accent } : undefined}
                  pointerEvents="none"
                />
              )}
            </g>
          )
        })}
      </svg>
      <span className="truncate text-[11px] leading-tight text-slate-500 dark:text-slate-400">{phrase}</span>
    </div>
  )
}
