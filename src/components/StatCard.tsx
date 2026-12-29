import type { ReactNode } from 'react'
import { readableTextColor } from '../lib/colorMix'
import MetricIcon from './MetricIcon'

/** A toggleable stat card: big count + label, optional color-dot picker, active ring. */
export default function StatCard({
  value,
  label,
  icon,
  active,
  color,
  dense,
  square,
  wide,
  tinted,
  wrapperClass,
  title,
  footer,
  onClick,
}: {
  value: number
  label: string
  /** Metric icon name (B-97), drawn before the label. */
  icon?: string
  active: boolean
  color: string
  dense?: boolean
  /** Square aspect ratio with centered content (the desktop side rail). */
  square?: boolean
  /** Full-width short rectangle with value + label inline (expandable "parent" cards). */
  wide?: boolean
  /** Slate background so the card stands out inside a white container. */
  tinted?: boolean
  wrapperClass?: string
  /** Tooltip on the card button. */
  title?: string
  /** Small content rendered under the label (e.g. an "Overdue" badge). */
  footer?: ReactNode
  onClick: () => void
}) {
  // Inactive cards keep the neutral white/slate surface; active cards fill with
  // the picked color (text auto-contrasted below).
  const bg = active
    ? ''
    : tinted
      ? 'border border-slate-300 bg-white hover:brightness-95 dark:border-transparent dark:bg-slate-700/60 dark:hover:brightness-110'
      : 'bg-white hover:brightness-95 dark:bg-slate-800 dark:hover:brightness-110'
  const text = active ? readableTextColor(color) : undefined
  return (
    <div className={`relative ${wrapperClass ?? ''}`}>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        title={title}
        style={active ? { backgroundColor: color } : undefined}
        className={`w-full rounded-xl text-center shadow-sm transition dark:shadow-none ${
          square
            ? 'flex aspect-square flex-col items-center justify-center p-2'
            : wide
              ? 'flex w-full items-center justify-center gap-2 p-2.5'
              : dense
                ? 'p-3'
                : 'p-4'
        } ${bg}`}
      >
        <p
          className={`font-bold ${dense ? 'text-2xl' : 'text-3xl'} ${active ? '' : 'text-emerald-600 dark:text-emerald-400'}`}
          style={active ? { color: text } : undefined}
        >
          {value}
        </p>
        <p
          className={`text-xs ${wide ? '' : 'mt-1'} ${active ? '' : 'text-slate-500 dark:text-slate-400'}`}
          style={active ? { color: text, opacity: 0.7 } : undefined}
        >
          {icon && <MetricIcon name={icon} className="mr-1 size-3.5" />}
          {label}
        </p>
        {footer && <div className="mt-1 flex justify-center">{footer}</div>}
      </button>
    </div>
  )
}
