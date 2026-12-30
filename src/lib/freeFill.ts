/**
 * The Milky free-time finish (B-98, Plan 31): the look of the free blocks in a
 * calendar day, and the readable colour of the free-hours number on them.
 * Values come from `renderVals()` in docs/plans/shadcn-mockups/calendar.html.
 */
import { hexToRgb } from './colorMix'

type RGB = [number, number, number]

/** Card colours the blocks sit on: white, and the dark theme's ash-800 (#262626). */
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
  // B-117: about 50% lighter than B-98's grey (light stops halfway to white,
  // dark white ×1.5).
  return theme === 'dark'
    ? 'linear-gradient(180deg, rgba(255,255,255,.39), rgba(255,255,255,.26))'
    : 'linear-gradient(180deg, #f8f8f8, #ebebeb)'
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
  return theme === 'dark' ? blend([255, 255, 255], 0.26) : [0xeb, 0xeb, 0xeb]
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

/* ---------- B-100: the Daylight finish ---------- */

/** Morning, midday, afternoon, evening. */
export type SkyStops = [string, string, string, string]
/** Daylight's colours, one set per theme: they are changed separately. */
export type DaylightStops = { light: SkyStops; dark: SkyStops }

/** The three gradient presets (mockup `P`), per theme. Daylight is the default and Reset. */
export const DAYLIGHT_PRESETS: { label: string; stops: DaylightStops }[] = [
  {
    label: 'Daylight',
    stops: { dark: ['#e8b23a', '#4b8fc4', '#4169ab', '#6048a6'], light: ['#ffd76a', '#cbe5fb', '#c2d8fb', '#c3b5ef'] },
  },
  {
    label: 'Sunset',
    stops: { dark: ['#e9a07c', '#c9607c', '#8d4a92', '#443a80'], light: ['#ffdcae', '#ffc2b8', '#eab6dc', '#bdb0ea'] },
  },
  {
    label: 'Meadow',
    stops: { dark: ['#d9c65a', '#4fa583', '#2f7d84', '#2d4f80'], light: ['#fdeb9a', '#c9ecd3', '#b5e0df', '#b3cdee'] },
  },
]
export const DEFAULT_DAYLIGHT: DaylightStops = DAYLIGHT_PRESETS[0].stops

/** The pale step between morning and midday that keeps gold from greying into blue. */
const pale = (a: string, b: string, theme: 'light' | 'dark') =>
  `color-mix(in oklab, color-mix(in oklab, ${a}, ${b}), #fff ${theme === 'dark' ? 38 : 60}%)`

/** The full-day sky (mockup `grad`): 180deg runs down a calendar day, 90deg along the day card. */
export function skyGradient(c: readonly string[], theme: 'light' | 'dark', deg = 180): string {
  return `linear-gradient(${deg}deg, ${c[0]} 0%, ${c[0]} 5%, ${pale(c[0], c[1], theme)} 17%, ${c[1]} 34%, ${c[2]} 62%, ${c[3]} 100%)`
}

/** Busy time under Daylight: a frosted trace of the same sky (mockup `frost`). */
export function skyFrost(c: readonly string[]): string {
  return `linear-gradient(180deg, ${mix(c[0], 16)}, ${mix(c[1], 16)} 34%, ${mix(c[2], 16)} 62%, ${mix(c[3], 16)})`
}

/**
 * Background size and position that cut one free block out of the full-day
 * sky (mockup `slice`), so a 5–10pm block shows the evening colours rather
 * than a whole small sky. Fractions of the day, 0 = start, 1 = end.
 */
export function skySlice(startFrac: number, endFrac: number): { size: string; position: string } {
  const h = Math.max(endFrac - startFrac, 1e-6)
  const at = h >= 1 ? 0 : (startFrac / (1 - h)) * 100
  return { size: `100% ${(100 / h).toFixed(2)}%`, position: `0 ${at.toFixed(2)}%` }
}

/* Oklab mixing, to check the contrast of what the browser's color-mix(in oklab) draws. */
const toLin = (v: number) => {
  const s = v / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
const fromLin = (v: number) => {
  const s = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.max(v, 0) ** (1 / 2.4) - 0.055
  return Math.min(255, Math.max(0, Math.round(s * 255)))
}
function toOklab([r, g, b]: RGB): RGB {
  const [R, G, B] = [r, g, b].map(toLin)
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}
function fromOklab([L, a, b]: RGB): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    fromLin(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLin(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLin(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}
/** p = share of `b` (0..1), in oklab. */
export function mixOklab(a: RGB, b: RGB, p: number): RGB {
  const [x, y] = [toOklab(a), toOklab(b)]
  return fromOklab(x.map((v, i) => v * (1 - p) + y[i] * p) as RGB)
}
const mixRgb = (a: RGB, b: RGB, p: number): RGB => a.map((v, i) => v * (1 - p) + b[i] * p) as RGB

/** Solid colours along the sky: the stops, the pale step, and points between them. */
export function skySamples(c: readonly string[], theme: 'light' | 'dark'): RGB[] {
  const [m, d, a, e] = c.map(hexToRgb)
  const p = mixOklab(mixOklab(m, d, 0.5), [255, 255, 255], theme === 'dark' ? 0.38 : 0.6)
  const out: RGB[] = [m, p, d, a, e]
  const pairs: [RGB, RGB][] = [[m, p], [p, d], [d, a], [a, e]]
  for (const [x, y] of pairs) for (const t of [0.25, 0.5, 0.75]) out.push(mixRgb(x, y, t))
  return out
}

/** Busy-time frost colours over the card (16% of each stop). */
function frostSamples(c: readonly string[], theme: 'light' | 'dark'): RGB[] {
  return c.map((x) => blendOnCard(hexToRgb(x), 0.16, theme))
}

/**
 * What the free-hours number can sit on under Daylight. The sky keeps its
 * place in the day, and the number sits at the bottom of the day, so it is
 * always over the evening end: afternoon→evening from about 70% of the day
 * down, free (the sky) or busy (its frost).
 */
export function daylightHoursBackdrops(c: readonly string[], theme: 'light' | 'dark'): RGB[] {
  const [, , a, e] = c.map(hexToRgb)
  const sky = [0.25, 0.5, 0.75, 1].map((t) => mixRgb(a, e, t))
  return [...sky, ...frostSamples([c[2], c[3]], theme)]
}

/**
 * Colour for the free-hours number on Daylight: theme text, black or white,
 * whichever reaches 4.5:1 on every backdrop; null when none does (a custom
 * gradient whose evening end mixes a very light and a very dark colour).
 * B-124: the calendar picks per day with `daylightDayHoursColor`; this is the
 * any-day check the presets are held to.
 */
export function daylightHoursColor(c: readonly string[], theme: 'light' | 'dark'): string | null {
  return bestText(daylightHoursBackdrops(c, theme), theme)
}

/** B-124: the share of the day, from the bottom, that the free-hours number covers. */
export const HOURS_STRIP = 0.15

/**
 * B-124: what is under one day's free-hours number on Daylight: the bottom
 * strip of the sky when the day is free to its end, else of its frost. Both
 * run afternoon (62% of the day) to evening (100%), as in `skyGradient`.
 */
export function daylightDayBackdrops(c: readonly string[], theme: 'light' | 'dark', bottomFree: boolean): RGB[] {
  const [a, e] = bottomFree ? [hexToRgb(c[2]), hexToRgb(c[3])] : frostSamples([c[2], c[3]], theme)
  const from = (1 - HOURS_STRIP - 0.62) / 0.38
  return [0, 0.25, 0.5, 0.75, 1].map((k) => mixRgb(a, e, from + (1 - from) * k))
}

/**
 * B-124: colour for one day's free-hours number on Daylight. Theme text when
 * it reaches 4.5:1 on what is under the number (so the built-in skies look as
 * before), else black or white, whichever has the higher worst-case contrast
 * there, even when neither reaches 4.5:1. Never a chip.
 */
export function daylightDayHoursColor(c: readonly string[], theme: 'light' | 'dark', bottomFree: boolean): string {
  const bgs = daylightDayBackdrops(c, theme, bottomFree)
  const worst = (t: RGB) => Math.min(...bgs.map((bg) => contrastRatio(t, bg)))
  const own = HOURS_TEXT[theme]
  if (worst(hexToRgb(own)) >= 4.5) return own
  return worst([0, 0, 0]) >= worst([255, 255, 255]) ? '#000000' : '#ffffff'
}
