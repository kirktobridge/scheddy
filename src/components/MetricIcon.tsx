import {
  Baby,
  Bike,
  BookOpen,
  Briefcase,
  Coffee,
  Dumbbell,
  Film,
  Gamepad2,
  GraduationCap,
  Heart,
  HeartPulse,
  House,
  Music,
  Palette,
  PartyPopper,
  PawPrint,
  Plane,
  ShoppingCart,
  Star,
  Tag,
  Trees,
  Users,
  Utensils,
  Wine,
  type LucideIcon,
} from 'lucide-react'
import { toMetricIcon, type MetricIconName } from '@/lib/metricIcons'
import { cn } from '@/lib/utils'

const ICONS: Record<MetricIconName, LucideIcon> = {
  plane: Plane,
  utensils: Utensils,
  wine: Wine,
  heart: Heart,
  dumbbell: Dumbbell,
  coffee: Coffee,
  star: Star,
  music: Music,
  'book-open': BookOpen,
  house: House,
  'heart-pulse': HeartPulse,
  'paw-print': PawPrint,
  'gamepad-2': Gamepad2,
  bike: Bike,
  users: Users,
  briefcase: Briefcase,
  'graduation-cap': GraduationCap,
  palette: Palette,
  film: Film,
  trees: Trees,
  baby: Baby,
  'shopping-cart': ShoppingCart,
  'party-popper': PartyPopper,
  tag: Tag,
}

/** The lucide component for a saved metric icon name (B-101: drawn on calendar days). */
export function metricIconComponent(name: string | undefined): LucideIcon {
  return ICONS[toMetricIcon(name)]
}

/**
 * A metric's line icon (B-97). Decorative: the metric's name always sits next
 * to it, so it is hidden from screen readers. Any unknown value draws the tag.
 */
export default function MetricIcon({
  name,
  className,
  color,
}: {
  name: string | undefined
  className?: string
  /** Explicit icon colour (B-119); overrides any text colour in `className`. */
  color?: string
}) {
  const icon = toMetricIcon(name)
  const Icon = ICONS[icon]
  return (
    <Icon
      aria-hidden
      data-metric-icon={icon}
      className={cn('inline-block size-4 shrink-0 align-[-0.15em]', className)}
      style={color ? { color } : undefined}
    />
  )
}
