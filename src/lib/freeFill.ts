/**
 * The Milky free-time finish (B-98, Plan 31): the look of the free blocks in a
 * calendar day, and the readable colour of the free-hours number on them.
 * Values come from `renderVals()` in docs/plans/shadcn-mockups/calendar.html.
 */
import { hexToRgb } from './colorMix'

type RGB = [number, number, number]

/** Card colours the blocks sit on: white, and the dark theme's slate-800 (#262626). */
const CARD: Record<'light' | 'dark', RGB> = { light: [255, 255, 255], dark: [38, 38, 38] }
/** Text on the blocks without a tint (the mockup's `--fg`). */
export const HOURS_TEXT = { light: '#0a0a0a', dark: '#fafafa' } as const

/** Tint percentage at the top and the bottom of a Milky block (its vertical gradient). */
const TINT_MIX = { light: [30, 48], dark: [58, 42] } as const

const mix = (c: string, n: number) => `color-mix(in srgb, ${c} ${n}%, transparent)`

/**
 * CSS background for one Milky free block. `tint` is a hex colour or '' (grey).
 */
export function milkyBackground(tint: string, theme: 'light' | 'dark'): string {
  if (tint) {
    const [a, b] = TINT_MIX[theme]
    return `linear-gradient(180deg, ${mix(tint, a)}, ${mix(tint, b)})`
  }
  return theme === 'dark'
    ? 'linear-gradient(180deg, rgba(255,255,255,.26), rgba(255,255,255,.17))'
    : 'linear-gradient(180deg, #f0f0f0, #d6d6d6)'
}

/** Inner sheen of a Milky block. */
export const MILKY_SHADOW = {
  light: 'inset 0 0 0 1px rgba(0,0,0,.05), inset 0 0 8px rgba(255,255,255,.8)',
  dark: 'inset 0 0 12px rgba(255,255,255,.12)',
} as const

/** The solid colour at the bottom of a block, where the hours number sits. */
export function milkyBottomColor(tint: string, theme: 'light' | 'dark'): RGB {
  const card = CARD[theme]
  const blend = (top: RGB, alpha: number): RGB => card.map((c, i) => top[i] * alpha + c * (1 - alpha)) as RGB
  if (tint) return blend(hexToRgb(tint), TINT_MIX[theme][1] / 100)
  return theme === 'dark' ? blend([255, 255, 255], 0.17) : [0xd6, 0xd6, 0xd6]
}

function luminance([r, g, b]: RGB): number {
  const lin = (v: number) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

export function contrastRatio(a: RGB, b: RGB): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/**
 * Colour for the free-hours number on the bottom of a block: the theme's text
 * colour when it reaches 4.5:1, else pure black or white, whichever is
 * stronger (one of them always clears 4.5:1).
 */
export function hoursTextColor(tint: string, theme: 'light' | 'dark'): string {
  const bg = milkyBottomColor(tint, theme)
  const own = HOURS_TEXT[theme]
  if (contrastRatio(hexToRgb(own), bg) >= 4.5) return own
  return contrastRatio([0, 0, 0], bg) >= contrastRatio([255, 255, 255], bg) ? '#000000' : '#ffffff'
}

/* ---------- B-99: the Glass finish, and finish-aware helpers ---------- */

/** Free-time finish names, as stored in settings. */
export type Finish = 'milky' | 'glass'

/** The six tint choices of the quick Appearance panel (mockup `tints`). '' = None. */
export const FREE_TINTS = [
  { label: 'None', color: '' },
  { label: 'Sky', color: '#4a9be0' },
  { label: 'Mint', color: '#2fae86' },
  { label: 'Gold', color: '#dfa62a' },
  { label: 'Rose', color: '#dd5f88' },
  { label: 'Violet', color: '#8b74e6' },
] as const

/** Tint percentages at the three stops (0%, 60%, 100%) of a Glass block's diagonal gradient. */
const GLASS_MIX = { light: [22, 62, 34], dark: [72, 26, 46] } as const
/** Untinted Glass: black (light) or white (dark) at these alphas, per stop. */
const GLASS_PLAIN = { light: [0.02, 0.17, 0.07], dark: [0.34, 0.07, 0.17] } as const

/**
 * Tint percentages for a Glass block. Glass spreads one tint from faint to
 * strong, so a very dark or very light custom tint (e.g. #000000 in the light
 * theme) can leave no text colour that reads on every stop. Then the tint is
 * toned down in steps until one does; the six presets keep the mockup values.
 */
function glassMix(tint: string, theme: 'light' | 'dark'): number[] {
  const base = GLASS_MIX[theme]
  for (let k = 1; k > 0.05; k -= 0.1) {
    const pcts = base.map((n) => Math.round(n * k))
    const bgs = pcts.map((n) => blendOnCard(hexToRgb(tint), n / 100, theme))
    if (bestText(bgs, theme)) return pcts
  }
  return base.map((n) => Math.round(n * 0.1))
}

function blendOnCard(top: RGB, alpha: number, theme: 'light' | 'dark'): RGB {
  return CARD[theme].map((c, i) => top[i] * alpha + c * (1 - alpha)) as RGB
}

/** A text colour that reaches 4.5:1 on every backdrop, or null when none of theme text, black, white does. */
function bestText(bgs: RGB[], theme: 'light' | 'dark'): string | null {
  const worst = (c: RGB) => Math.min(...bgs.map((bg) => contrastRatio(c, bg)))
  const own = HOURS_TEXT[theme]
  if (worst(hexToRgb(own)) >= 4.5) return own
  const [b, w] = [worst([0, 0, 0]), worst([255, 255, 255])]
  if (Math.max(b, w) < 4.5) return null
  return b >= w ? '#000000' : '#ffffff'
}

/** CSS background for one Glass free block (mockup `fill('Glass', t)`). */
export function glassBackground(tint: string, theme: 'light' | 'dark'): string {
  if (tint) {
    const [a, b, c] = glassMix(tint, theme)
    return `linear-gradient(135deg, ${mix(tint, a)}, ${mix(tint, b)} 60%, ${mix(tint, c)})`
  }
  const [x, y, z] = GLASS_PLAIN[theme]
  const ink = theme === 'dark' ? '255,255,255' : '0,0,0'
  return `linear-gradient(135deg, rgba(${ink},${x}), rgba(${ink},${y}) 60%, rgba(${ink},${z}))`
}

/** Crisp edge and top sheen of a Glass block (mockup `--glassin`). */
export const GLASS_SHADOW = {
  light: 'inset 0 0 0 1px rgba(0,0,0,.18), inset 0 2px 0 rgba(255,255,255,.9)',
  dark: 'inset 0 0 0 1px rgba(255,255,255,.16), inset 0 1px 0 rgba(255,255,255,.55)',
} as const

/** Solid colours of a Glass block at each stop, over the card. */
function glassStops(tint: string, theme: 'light' | 'dark'): RGB[] {
  if (tint) return glassMix(tint, theme).map((n) => blendOnCard(hexToRgb(tint), n / 100, theme))
  const ink: RGB = theme === 'dark' ? [255, 255, 255] : [0, 0, 0]
  return GLASS_PLAIN[theme].map((a) => blendOnCard(ink, a, theme))
}

/**
 * Every solid colour the free-hours number can sit on. Milky's gradient is
 * vertical, so only its bottom counts; Glass runs diagonally, so the number
 * (bottom left) can land anywhere along it and every stop counts.
 */
export function freeTextBackdrops(finish: Finish, tint: string, theme: 'light' | 'dark'): RGB[] {
  return finish === 'glass' ? glassStops(tint, theme) : [milkyBottomColor(tint, theme)]
}

/** CSS background for a free block in the given finish. */
export function freeBackground(finish: Finish, tint: string, theme: 'light' | 'dark'): string {
  return finish === 'glass' ? glassBackground(tint, theme) : milkyBackground(tint, theme)
}

/** Inner shadow for a free block in the given finish. */
export function freeShadow(finish: Finish, theme: 'light' | 'dark'): string {
  return (finish === 'glass' ? GLASS_SHADOW : MILKY_SHADOW)[theme]
}

/**
 * The free-hours number colour for a finish: the theme's text colour when it
 * reaches 4.5:1 on every backdrop, else black or white, whichever has the
 * better worst case.
 */
export function freeHoursColor(finish: Finish, tint: string, theme: 'light' | 'dark'): string {
  if (finish === 'milky') return hoursTextColor(tint, theme)
  return bestText(freeTextBackdrops(finish, tint, theme), theme) ?? HOURS_TEXT[theme]
}
