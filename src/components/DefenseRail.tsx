import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Heart } from 'lucide-react'
import MetricIcon from './MetricIcon'

/** A contextual verb attached to a defense row (Show/Hide a layer, Plan a date, …). */
export interface DefenseAction {
  label: string
  onClick: () => void
  /** Pressed state for toggle-style verbs (Show/Hide). */
  active?: boolean
  disabled?: boolean
}

/** An ambient scarcity/cadence bar: how much free time remains, or progress to due. */
export interface DefenseMeter {
  value: number
  max: number
  /** Warm tone for an overdue / depleted state. */
  warn?: boolean
}

/** One defensive status line: a hero number, a defensive label, an optional meter + verb. */
export interface DefenseRow {
  key: string
  /** The glanceable hero magnitude. */
  value: number | string
  /** What the number counts, phrased defensively ("free weekend days"). */
  label: string
  /** Metric icon name (B-97), drawn before the label. */
  icon?: string
  /** A quieter second line (scope or cadence context, e.g. "left in July"). */
  detail?: string
  /** Layer color echoed as a left accent bar, tying the row to its map overlay. */
  accent?: string
  meter?: DefenseMeter
  action?: DefenseAction
  /** History under the status line, e.g. a monthly sparkline + trend phrase (B-21). */
  trend?: ReactNode
  /** A relationship row: sits in the tinted "You and [partner]" section (B-101). */
  together?: boolean
}

function ActionButton({ action }: { action: DefenseAction }) {
  return (
    <Button
      type="button"
      variant={action.active ? 'default' : 'secondary'}
      size="xs"
      onClick={action.onClick}
      disabled={action.disabled}
      aria-pressed={action.active}
      className="disabled:opacity-40"
    >
      {action.label}
    </Button>
  )
}

function Meter({ meter, accent }: { meter: DefenseMeter; accent?: string }) {
  const frac = meter.max > 0 ? Math.min(1, Math.max(0, meter.value / meter.max)) : 0
  const fill = meter.warn ? '#f43f5e' : accent ?? 'var(--color-emerald-500)'
  return (
    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
      <div className="h-full rounded-full" style={{ width: `${frac * 100}%`, backgroundColor: fill }} />
    </div>
  )
}

/**
 * The right-rail "defense column": number-led status rows, phrased defensively,
 * each with an optional ambient meter and a contextual verb. The number leads so
 * magnitudes stay glanceable; the framing ("left in July", overdue) keeps it a
 * calm advisor, not a scoreboard. This is the row pattern the vision plans
 * (budgets, rituals, countdowns) build on.
 */
export default function DefenseRail({ rows, partnerName }: { rows: DefenseRow[]; partnerName?: string }) {
  if (rows.length === 0) return null
  const own = rows.filter((r) => !r.together)
  const together = rows.filter((r) => r.together)
  return (
    <section className="space-y-2" aria-label="Defense">
      {own.length > 0 && (
        <div className="space-y-2">
          {own.map((row) => (
            <RailRow key={row.key} row={row} />
          ))}
        </div>
      )}
      {together.length > 0 && (
        <TogetherSection title={`You and ${partnerName || 'Partner'}`}>
          {together.map((row) => (
            <RailRow key={row.key} row={row} />
          ))}
        </TogetherSection>
      )}
    </section>
  )
}

/**
 * The faintly tinted relationship section (B-101), shared by Defense and Layers:
 * a pink heart heading over its rows on a ~6% pink wash.
 */
export function TogetherSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div data-together className="space-y-1.5 rounded-xl px-2 pb-2 pt-1.5" style={{ backgroundColor: `color-mix(in srgb, ${LOVE} 7%, transparent)` }}>
      <h3 className="flex items-center gap-1.5 px-1 text-xs font-semibold text-pink-700 dark:text-pink-300">
        <Heart aria-hidden className="size-3.5" style={{ color: LOVE }} />
        {title}
      </h3>
      {children}
    </div>
  )
}

/** The relationship hue (mockup `--love`): the heart, overlap and this section's wash. */
export const LOVE = '#ec4899'

function RailRow({ row }: { row: DefenseRow }) {
  return (
          <div
            className="relative overflow-hidden rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:shadow-none"
          >
            {row.accent && (
              <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: row.accent }} />
            )}
            <div className="flex items-center gap-3 pl-1.5" data-rail-row={row.key}>
              {/* B-74: the value never wraps or squeezes the label; a wide text value
                  ("1/3", "Sat 1/2") steps down a size so the label keeps the room. */}
              <span
                data-rail-value
                className={`min-w-[1.75rem] shrink-0 whitespace-nowrap text-center font-bold leading-none tabular-nums text-slate-800 dark:text-white ${
                  /\D/.test(String(row.value)) ? 'text-xl' : 'text-3xl'
                }`}
              >
                {row.value}
              </span>
              <div className="min-w-0 flex-1" data-rail-text>
                <p className="text-sm font-medium leading-tight text-slate-700 dark:text-slate-200">
                  {row.icon && <MetricIcon name={row.icon} className="mr-1 text-slate-400 dark:text-slate-500" />}
                  {row.label}
                </p>
                {row.detail && <p className="text-xs text-slate-400 dark:text-slate-500">{row.detail}</p>}
              </div>
              {row.action && <ActionButton action={row.action} />}
            </div>
            {row.trend}
            {row.meter && <Meter meter={row.meter} accent={row.accent} />}
          </div>
  )
}
