/**
 * B-107: Settings → Appearance offers three choices each for text size,
 * spacing and corners instead of sliders. The choices are stored in the same
 * design tokens as before (`text.base`, `spacing.base`, `radius.*`); the
 * middle / built-in choice is stored as "no override", so the stylesheet's own
 * value applies. Older saved slider values move to the nearest choice
 * (`snapAppearanceTokens`, run as a settings migration).
 */

export interface SizeChoice {
  label: string
  /** Token overrides this choice writes; empty = the built-in value. */
  tokens: Record<string, string>
}

/** rem number from a stored length like "1.1rem"; NaN when it isn't one. */
function rem(v: unknown): number {
  if (typeof v !== 'string') return NaN
  const m = /^\s*(-?\d*\.?\d+)\s*rem\s*$/.exec(v)
  return m ? Number(m[1]) : NaN
}

export const TEXT_SIZES = [
  { label: 'Small', value: 0.9 },
  { label: 'Medium', value: 1 },
  { label: 'Large', value: 1.15 },
] as const

export const SPACINGS = [
  { label: 'Tight', value: 0.21 },
  { label: 'Normal', value: 0.25 },
  { label: 'Roomy', value: 0.29 },
] as const

/** Today's built-in radii (index.css / Tailwind): md, lg, xl. */
const BUILT_IN_RADIUS = { md: 0.375, lg: 0.5, xl: 0.75 } as const

/** Corners by large radius; md and xl keep today's proportions to lg. */
export const CORNERS = [
  { label: 'Square', value: 0 },
  { label: 'Soft', value: 0.25 },
  { label: 'Round', value: 0.5 },
] as const

const TEXT_DEFAULT = 1
const SPACING_DEFAULT = 0.25
const CORNER_DEFAULT = BUILT_IN_RADIUS.lg

function nearest<T extends { value: number }>(choices: readonly T[], v: number): T {
  let best = choices[0]
  for (const c of choices) if (Math.abs(c.value - v) < Math.abs(best.value - v) - 1e-9) best = c
  return best
}

const fmt = (n: number) => `${Number(n.toFixed(4))}rem`

/** Token overrides for a text size; Medium writes none. */
export function textTokens(value: number): Record<string, string> {
  return value === TEXT_DEFAULT ? {} : { 'text.base': fmt(value) }
}

export function spacingTokens(value: number): Record<string, string> {
  return value === SPACING_DEFAULT ? {} : { 'spacing.base': fmt(value) }
}

/** Corner radii for a large radius; Round (today's) writes none. */
export function cornerTokens(lg: number): Record<string, string> {
  if (lg === CORNER_DEFAULT) return {}
  const k = lg / BUILT_IN_RADIUS.lg
  return {
    'radius.md': fmt(BUILT_IN_RADIUS.md * k),
    'radius.lg': fmt(lg),
    'radius.xl': fmt(BUILT_IN_RADIUS.xl * k),
  }
}

/** The text-size choice the saved tokens show (nearest; unset = Medium). */
export function currentText(tokens: Record<string, string>): number {
  const v = rem(tokens['text.base'])
  return Number.isFinite(v) ? nearest(TEXT_SIZES, v).value : TEXT_DEFAULT
}

export function currentSpacing(tokens: Record<string, string>): number {
  const v = rem(tokens['spacing.base'])
  return Number.isFinite(v) ? nearest(SPACINGS, v).value : SPACING_DEFAULT
}

/**
 * The corner choice: judged by the large radius, or by md / xl scaled to it
 * when only those were saved. Nothing saved = Round.
 */
export function currentCorners(tokens: Record<string, string>): number {
  const lg = rem(tokens['radius.lg'])
  const md = rem(tokens['radius.md'])
  const xl = rem(tokens['radius.xl'])
  const v = Number.isFinite(lg)
    ? lg
    : Number.isFinite(md)
      ? (md * BUILT_IN_RADIUS.lg) / BUILT_IN_RADIUS.md
      : Number.isFinite(xl)
        ? (xl * BUILT_IN_RADIUS.lg) / BUILT_IN_RADIUS.xl
        : CORNER_DEFAULT
  return nearest(CORNERS, v).value
}

const SIZE_KEYS = ['text.base', 'spacing.base', 'radius.md', 'radius.lg', 'radius.xl', 'font.mono']

/**
 * Settings migration step: saved slider values move to the nearest choice,
 * and the dropped monospace font goes. Other tokens are left as they are.
 */
export function snapAppearanceTokens(tokens: Record<string, unknown>): Record<string, unknown> {
  const strs = Object.fromEntries(Object.entries(tokens).filter(([, v]) => typeof v === 'string')) as Record<string, string>
  const out: Record<string, unknown> = { ...tokens }
  for (const k of SIZE_KEYS) delete out[k]
  return {
    ...out,
    ...textTokens(currentText(strs)),
    ...spacingTokens(currentSpacing(strs)),
    ...cornerTokens(currentCorners(strs)),
  }
}
