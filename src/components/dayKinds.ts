import type { DayKind } from '../lib/leave'

/**
 * Short calendar tag label per kind (B-90): the picked Getaway window tags
 * every day with what it costs; other windows tag only their PTO days (B-55).
 */
export const KIND_SHORT: Record<DayKind, string> = { leave: 'PTO', home: 'HOME', weekend: 'WKD', holiday: 'HOL' }

/**
 * Solid calendar tag per kind (B-58, B-90): white text on the kind's hue, the
 * hues the old "Show days" list used (amber PTO, sky home, violet weekend,
 * green holiday). `green`, not `emerald`: emerald is the remapped monochrome
 * accent (B-57).
 */
export const KIND_TAG: Record<DayKind, string> = {
  leave: 'bg-amber-600 text-white',
  home: 'bg-sky-600 text-white',
  weekend: 'bg-violet-600 text-white',
  holiday: 'bg-green-600 text-white',
}
