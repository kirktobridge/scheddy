import type { Settings } from '../../store/settings'

/** Patch function passed to every settings panel. */
export type Update = (patch: Partial<Settings>) => void

/**
 * Size and colour for settings boxes, on the shadcn bridge variables (B-96).
 * Used on `Input` (the size wins over its h-9 via tailwind-merge) and on the
 * selects and textarea, so every box in Settings looks the same.
 */
export const INPUT = 'h-auto rounded-md border border-input bg-background text-foreground shadow-xs'
export const INPUT_NESTED = 'h-auto rounded-md border border-input bg-muted text-foreground shadow-xs'

/**
 * B-104, B-123: every settings page lays its panels out the same way: 24rem
 * each, never stretched, top-aligned so a short panel doesn't push its
 * controls away from their labels. As many columns as fit in the pane (the
 * `@container` in SettingsPage), up to three: two from 2×24rem + a gap,
 * three from 3×24rem + two gaps.
 */
export const PANEL_GRID =
  'grid grid-cols-1 items-start gap-5 @min-[49.25rem]:grid-cols-[repeat(2,minmax(0,24rem))] @min-[74.5rem]:grid-cols-[repeat(3,minmax(0,24rem))]'

/** Panels stacked in one column until three columns fit; then each takes a column of its own. */
export const PANEL_STACK = 'space-y-5 @min-[74.5rem]:contents'

/** The partner's tint (B-105): rare, deliberate color, readable text on it in both themes. */
export const PARTNER_HEADING = 'text-rose-700 dark:text-rose-300'
