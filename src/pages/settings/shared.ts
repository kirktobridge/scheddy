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
 * B-104: every settings page lays its panels out the same way: about 380px
 * (24rem) each, at most two columns, top-aligned so a short panel doesn't
 * stretch and push its controls away from their labels.
 */
export const PANEL_GRID = 'grid grid-cols-1 items-start gap-5 xl:grid-cols-[repeat(2,minmax(0,24rem))]'
