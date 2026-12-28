import type { BudgetState } from './budgets'

/**
 * Neutral greys (Tailwind's `neutral-400` / `neutral-500`, zero chroma) for the
 * "not decided yet" accents drawn with inline colours (B-76). Inline hex isn't
 * reached by the B-34 slate remap, so these are neutral in both themes instead
 * of blue-tinted slate.
 */
export const NEUTRAL_400 = '#a3a3a3'
export const NEUTRAL_500 = '#737373'

/** Budget row accents (B-15): green / amber / red, neutral grey while too early to judge. */
export const BUDGET_COLORS: Record<BudgetState, string> = {
  met: '#10b981',
  ok: '#10b981',
  tight: '#f59e0b',
  short: '#f43f5e',
  pending: NEUTRAL_400,
}

/** The what-if tentative event's hatch on the canvas (B-22). */
export const WHATIF_HATCH = NEUTRAL_500
