/**
 * Subtractive ("paint") color mixing so overlapping metric highlights combine
 * the way pigments do — e.g. blue + yellow = green, not the muddy grey you'd get
 * from averaging RGB. We average the colors in RYB space (red/yellow/blue, the
 * artist's primaries) and convert back to RGB. The RGB↔RYB approximation is the
 * widely-used Gosset/Chen trilinear model, simplified to its component form.
 */

type RGB = [number, number, number]

export function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '')
  const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)]
}

function rgbToHex([r, g, b]: RGB): string {
  const c = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}

function rgbToRyb([r, g, b]: RGB): RGB {
  // Remove the whiteness shared by all channels.
  const w = Math.min(r, g, b)
  r -= w; g -= w; b -= w
  const mg = Math.max(r, g, b)
  // Pull out yellow (the red/green overlap).
  let y = Math.min(r, g)
  r -= y; g -= y
  if (b > 0 && g > 0) { b /= 2; g /= 2 }
  y += g; b += g
  // Renormalize so the strongest RYB channel matches the strongest RGB channel.
  const my = Math.max(r, y, b)
  if (my > 0) { const n = mg / my; r *= n; y *= n; b *= n }
  return [r + w, y + w, b + w]
}

function rybToRgb([r, y, b]: RGB): RGB {
  const w = Math.min(r, y, b)
  r -= w; y -= w; b -= w
  const my = Math.max(r, y, b)
  // Pull green out of the yellow/blue overlap.
  let g = Math.min(y, b)
  y -= g; b -= g
  if (b > 0 && g > 0) { b *= 2; g *= 2 }
  r += y; g += y
  const mg = Math.max(r, g, b)
  if (mg > 0) { const n = my / mg; r *= n; g *= n; b *= n }
  return [r + w, g + w, b + w]
}

/**
 * Pick black or white text for best contrast against a hex background, using the
 * perceived-brightness (YIQ) weighting. Bright backgrounds get black text.
 */
export function readableTextColor(hex: string): '#000000' | '#ffffff' {
  const [r, g, b] = hexToRgb(hex)
  const brightness = (r * 299 + g * 587 + b * 114) / 1000
  return brightness >= 128 ? '#000000' : '#ffffff'
}

/** WCAG 2 relative luminance of a hex color (0 = black, 1 = white). */
export function relativeLuminance(hex: string): number {
  const lin = (v: number) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const [r, g, b] = hexToRgb(hex).map(lin)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 2 contrast ratio between two hex colors (1–21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/**
 * Text on a light accent. Pure black, not the dark theme's near-black: with
 * black and white to choose from, every color gets at least 4.58:1.
 */
export const ON_ACCENT_DARK = '#000000'
/** Text on a dark accent. */
export const ON_ACCENT_LIGHT = '#ffffff'

/**
 * Text color for a filled accent control (B-86): dark text on a light accent,
 * white on a dark one, whichever has the higher WCAG contrast.
 */
export function onAccentColor(hex: string): string {
  return contrastRatio(hex, ON_ACCENT_DARK) > contrastRatio(hex, ON_ACCENT_LIGHT) ? ON_ACCENT_DARK : ON_ACCENT_LIGHT
}

/**
 * Hue (0–360°), saturation and value (0–1) for the colour wheel (B-116). Kept
 * unrounded so `hsvToHex(hexToHsv(x))` gives back exactly `x`.
 */
export type HSV = { h: number; s: number; v: number }

export function hexToHsv(hex: string): HSV {
  const [r, g, b] = hexToRgb(hex).map((c) => c / 255)
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  let h = 0
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return { h, s: max === 0 ? 0 : d / max, v: max }
}

/** Lowercase `#rrggbb` for a hue/saturation/value. */
export function hsvToHex({ h, s, v }: HSV): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return rgbToHex([f(5) * 255, f(3) * 255, f(1) * 255])
}

/**
 * Where a hue/saturation sits on the wheel, as x/y in -1…1 from its centre
 * (y grows downwards, as on screen). Red is at the top and hue runs clockwise,
 * matching a `conic-gradient` that starts at 0deg.
 */
export function wheelPoint(h: number, s: number): { x: number; y: number } {
  const a = (h * Math.PI) / 180
  return { x: s * Math.sin(a), y: -s * Math.cos(a) }
}

/** The hue/saturation under a point on the wheel; outside the rim clamps to it. */
export function pointToHueSat(x: number, y: number): { h: number; s: number } {
  const s = Math.min(1, Math.hypot(x, y))
  let h = (Math.atan2(x, -y) * 180) / Math.PI
  if (h < 0) h += 360
  return { h: s === 0 ? 0 : h, s }
}

/** `#rrggbb` or `rrggbb` → lowercase `#rrggbb`; anything else → null. */
export function parseHex(text: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(text.trim())
  return m ? `#${m[1].toLowerCase()}` : null
}

/**
 * Blend one or more hex colors via RYB averaging. One color passes through
 * unchanged; an empty list returns undefined.
 */
export function mixColors(hexes: string[]): string | undefined {
  if (hexes.length === 0) return undefined
  if (hexes.length === 1) return hexes[0]
  const rybs = hexes.map((h) => rgbToRyb(hexToRgb(h)))
  const avg: RGB = [
    rybs.reduce((s, c) => s + c[0], 0) / rybs.length,
    rybs.reduce((s, c) => s + c[1], 0) / rybs.length,
    rybs.reduce((s, c) => s + c[2], 0) / rybs.length,
  ]
  return rgbToHex(rybToRgb(avg))
}
