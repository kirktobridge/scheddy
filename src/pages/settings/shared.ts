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
