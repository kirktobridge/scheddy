// B-93: Getaway windows get their own colour token, a green, while the top-pick
// and query rings stay amber (the Top picks marker colour since B-107).
import { describe, expect, it } from 'vitest'
import { tokenDefault } from '../src/lib/designTokens'
import { markerColor } from '../src/lib/markerColors'
import { DEFAULT_SETTINGS } from '../src/store/settings'
import { contrast, dark, light } from './helpers/themeColors'

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const toHex = (c: number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
/** HSL hue in degrees. */
function hue(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => v / 255)
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return (h * 60 + 360) % 360
}
// FreeCalendar's shade: `${windowColor}94` on the picked window, `33` on the others,
// over the block's opaque card-coloured base (white / dark slate-800).
const over = (fg: string, bg: string, alpha: number) => toHex(rgb(fg).map((c, i) => c * alpha + rgb(bg)[i] * (1 - alpha)))
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
/** OKLab [L, a, b] of a hex or `oklch(L% C h)` colour. */
function oklab(css: string): number[] {
  const m = css.match(/oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)/)
  if (m) {
    const h = (Number(m[3]) * Math.PI) / 180
    return [Number(m[1]) / 100, Number(m[2]) * Math.cos(h), Number(m[2]) * Math.sin(h)]
  }
  const [r, g, b] = rgb(css).map((v) => lin(v / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const mm = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * mm - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * mm + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * mm - 0.808675766 * s,
  ]
}
const deltaE = (x: number[], y: number[]) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])
const DARK_CARD ='#262626' // index.css .dark --color-slate-800: oklch(26.9% 0 0)

describe('Getaway window colour (B-93)', () => {
  const win = tokenDefault('getaway.window')

  it('is its own token, a green, and the rings stay amber', () => {
    expect(win).toMatch(/^#[0-9a-f]{6}$/i)
    // B-107: the rings take the Top picks colour, still amber.
    expect(markerColor(DEFAULT_SETTINGS, 'picks')).toBe('#f59e0b')
    const h = hue(win)
    expect(h).toBeGreaterThan(90)
    expect(h).toBeLessThan(170)
  })

  it('the HOL tag (green-600) stands apart from the picked window under it, both themes', () => {
    const hol = light['green-600']
    expect(dark['green-600']).toBe(hol)
    for (const card of ['#ffffff', DARK_CARD]) {
      const shade = over(win, card, 0x94 / 255)
      // Perceptual difference, not just lightness: in the dark theme the shade is a
      // muted mid green, close to the tag's lightness but far less saturated.
      // ~0.02 is barely noticeable; 0.1 is plainly another colour.
      expect(deltaE(oklab(hol), oklab(shade)), `HOL on ${shade}`).toBeGreaterThanOrEqual(0.1)
    }
    // In the light theme the tag also clearly differs in lightness.
    expect(contrast(hol, over(win, '#ffffff', 0x94 / 255))).toBeGreaterThanOrEqual(2)
  })

  it('is far from the amber it replaces', () => {
    expect(deltaE(oklab(win), oklab('#fbbf24'))).toBeGreaterThanOrEqual(0.15)
  })
})
