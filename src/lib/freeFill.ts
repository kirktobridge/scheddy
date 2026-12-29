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
