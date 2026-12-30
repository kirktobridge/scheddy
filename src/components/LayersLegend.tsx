import type { LucideIcon } from 'lucide-react'
import { Toggle } from '@/components/ui/toggle'
import { cn } from '@/lib/utils'
import MetricIcon from './MetricIcon'
import { TogetherSection } from './DefenseRail'

/** Where a layer is listed (B-101): Picks, You and [partner], Free time, Tracked. */
export type LegendGroup = 'picks' | 'together' | 'free' | 'tracked'

/** A single toggleable overlay layer in the legend. */
export interface LegendItem {
  key: string
  label: string
  group: LegendGroup
  /** Metric icon name (B-97), drawn before the label. */
  icon?: string
  /** Line icon for layers that aren't metrics (star, shield, heart, …). */
  Icon?: LucideIcon
  /** Icon colour; gray when omitted (B-101: colour is rare). */
  iconColor?: string
  count: number
  active: boolean
  onToggle: () => void
  /** Sub-layers revealed while this item is active (e.g. the overlap subsets). */
  children?: LegendItem[]
}

/** The gray every layer icon gets unless it is one of the few coloured ones. */
import { MARKER_GRAY } from '../lib/markerColors'
export const LAYER_GRAY = MARKER_GRAY

const GROUPS: { key: Exclude<LegendGroup, 'together'>; title: string }[] = [
  { key: 'picks', title: 'Picks' },
  { key: 'free', title: 'Free time' },
  { key: 'tracked', title: 'Tracked' },
]

function Row({ item, indent }: { item: LegendItem; indent?: boolean }) {
  return (
    // B-95: a shadcn Toggle laid out as a list row; "on" is the quiet accent
    // fill, not the solid primary, so a list of layers doesn't shout.
    <Toggle
      pressed={item.active}
      onPressedChange={item.onToggle}
      data-layer-row={item.key}
      className={cn(
        'flex h-auto w-full justify-start gap-2 px-2 py-1.5 text-left font-normal text-slate-600 dark:text-slate-300',
        'data-[state=on]:bg-accent data-[state=on]:text-accent-foreground',
        indent && 'pl-7',
      )}
    >
      {item.icon ? (
        <MetricIcon name={item.icon} className="text-zinc-500 dark:text-zinc-400" color={item.iconColor} />
      ) : item.Icon ? (
        <item.Icon aria-hidden data-layer-icon={item.key} className="size-4 shrink-0" style={{ color: item.iconColor ?? LAYER_GRAY }} />
      ) : (
        <span aria-hidden className="size-4 shrink-0" />
      )}
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      <span className="shrink-0 tabular-nums text-xs text-slate-400 dark:text-slate-500">{item.count}</span>
      {/* A switch-like knob, so on/off reads at a glance (mockup). */}
      <span
        aria-hidden
        className={cn(
          'flex h-[18px] w-8 shrink-0 rounded-full p-0.5 transition-colors',
          item.active ? 'justify-end bg-primary' : 'justify-start bg-slate-200 dark:bg-slate-700',
        )}
      >
        <span className={cn('size-3.5 rounded-full', item.active ? 'bg-primary-foreground' : 'bg-white dark:bg-slate-400')} />
      </span>
    </Toggle>
  )
}

function Rows({ items }: { items: LegendItem[] }) {
  return (
    <div className="space-y-0.5">
      {items.map((item) => (
        <div key={item.key} className="space-y-0.5">
          <Row item={item} />
          {item.active && item.children?.map((child) => <Row key={child.key} item={child} indent />)}
        </div>
      ))}
    </div>
  )
}

/**
 * The canvas "Layers" list (B-101: grouped, each layer drawn as its icon on the
 * calendar). It *configures the view* — status and actions live in Defense.
 * Relationship layers sit in the tinted "You and [partner]" section.
 */
export default function LayersLegend({ items, partnerName }: { items: LegendItem[]; partnerName?: string }) {
  const together = items.filter((i) => i.group === 'together')
  const groupsOf = (key: LegendGroup) => items.filter((i) => i.group === key)
  return (
    <section className="space-y-3" aria-label="Layers">
      {GROUPS.slice(0, 1).map((g) => (
        <Group key={g.key} title={g.title} items={groupsOf(g.key)} />
      ))}
      {together.length > 0 && (
        <TogetherSection title={`You & ${partnerName || 'Partner'}`}>
          <Rows items={together} />
        </TogetherSection>
      )}
      {GROUPS.slice(1).map((g) => (
        <Group key={g.key} title={g.title} items={groupsOf(g.key)} />
      ))}
    </section>
  )
}

function Group({ title, items }: { title: string; items: LegendItem[] }) {
  if (items.length === 0) return null
  return (
    <div className="space-y-1" data-layer-group={title}>
      <h3 className="px-2 text-xs font-semibold text-slate-500 dark:text-slate-400">{title}</h3>
      <Rows items={items} />
    </div>
  )
}
