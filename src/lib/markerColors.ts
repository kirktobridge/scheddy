import type { Settings } from '../store/settings'

/**
 * B-107: the marker colours the user can set in Settings → Appearance. Top picks,
 * Days to protect, Unbooked evenings, Free weekend days and tracked metrics live
 * in `settings.metricColors` (keyed like the layers); You & [partner] and Getaway
 * windows keep their design tokens (`relationship.dateMarker`, `getaway.window`).
 */
export const STAR_GOLD = '#f59e0b'
export const SHIELD_RED = '#ef4444'
export const MOON_VIOLET = '#8b5cf6'
/** Free weekend days' built-in amber (the old "Default highlight"). */
export const WEEKEND_AMBER = '#fbbf24'
/** Gray for layers without a colour of their own (B-101); tracked metrics start here. */
export const MARKER_GRAY = '#71717a'

const BUILT_IN: Record<string, string> = {
  picks: STAR_GOLD,
  'budget-days': SHIELD_RED,
  evenings: MOON_VIOLET,
  weekend: WEEKEND_AMBER,
}

/** Built-in colour for a `metricColors` key ('picks', 'rule:<id>', …). */
export function markerDefault(key: string): string {
  return BUILT_IN[key] ?? MARKER_GRAY
}

/** The colour a marker draws with: the user's, else its built-in one. */
export function markerColor(settings: Settings, key: string): string {
  return settings.metricColors[key] ?? markerDefault(key)
}
