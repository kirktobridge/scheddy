import { describe, expect, it } from 'vitest'
import { DAY_NUM, dayNumberClass } from '../src/components/FreeCalendar'

// No Node typings in the project: untyped dynamic import, as in darkTheme.test.ts.
const fsModule = 'node:fs'
const { readFileSync } = await import(/* @vite-ignore */ fsModule)

// B-81: day numbers are readable in both themes whatever they sit on, and
// faded days (past, other months) share one quiet look.

// --- Resolve Tailwind colour tokens the way the app does -------------------
// Light: Tailwind's theme, overridden by index.css `:root`. Dark: that, then
// index.css `.dark` (B-34 neutral slate, B-57 monochrome emerald).
const vars = (css: string) => Object.fromEntries([...css.matchAll(/--color-([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
const themeCss: string = readFileSync(new URL('../node_modules/tailwindcss/theme.css', import.meta.url), 'utf8')
const appCss: string = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
const block = (sel: string) =>
  [...appCss.matchAll(/(:root|\.dark)\s*\{([^}]*)\}/g)].filter((m) => m[1] === sel).map((m) => vars(m[2]))
const light: Record<string, string> = Object.assign({}, vars(themeCss), ...block(':root'))
const dark: Record<string, string> = Object.assign({}, light, ...block('.dark'))

const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
/** Relative luminance of a CSS colour (hex or oklch). */
function luminance(css: string): number {
  let rgb: number[]
  if (css.startsWith('#')) {
    const h = css.length === 4 ? [...css.slice(1)].map((c) => c + c).join('') : css.slice(1)
    rgb = [0, 2, 4].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255))
  } else {
    const m = css.match(/oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)/)
    if (!m) throw new Error(`unparsed colour ${css}`)
    const L = Number(m[1]) / 100
    const C = Number(m[2])
    const h = (Number(m[3]) * Math.PI) / 180
    const a = C * Math.cos(h)
    const b = C * Math.sin(h)
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
    rgb = [
      4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s,
    ].map((v) => Math.min(1, Math.max(0, v)))
  }
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
}
const contrast = (x: string, y: string) => {
  const [a, b] = [luminance(x), luminance(y)].sort((p, q) => q - p)
  return (a + 0.05) / (b + 0.05)
}

/** The pill's [text, background] colours in a theme, from its class list. */
function pill(cls: string, theme: 'light' | 'dark'): [string, string] {
  const tokens = cls.split(/\s+/)
  const pick = (kind: 'text' | 'bg') => {
    const re = new RegExp(`^${kind}-([a-z]+(?:-\\d+)?)$`)
    const darkTok = theme === 'dark' ? tokens.find((t) => t.startsWith('dark:') && re.test(t.slice(5))) : undefined
    const tok = darkTok ? darkTok.slice(5) : tokens.find((t) => re.test(t))
    if (!tok) throw new Error(`no opaque ${kind} colour in "${cls}"`)
    const name = tok.match(re)![1]
    const pal = theme === 'dark' ? dark : light
    const v = pal[name]
    if (!v) throw new Error(`unknown colour ${name}`)
    return v
  }
  return [pick('text'), pick('bg')]
}

describe('day-number pills (B-81)', () => {
  it.each(Object.entries(DAY_NUM))('%s is opaque and has ≥ 4.5:1 contrast in both themes', (_, cls) => {
    // No alpha on any background: what's under the pill can't change its contrast.
    expect(cls).not.toMatch(/bg-[\w-]+\/\d+/)
    for (const theme of ['light', 'dark'] as const) {
      const [text, bg] = pill(cls, theme)
      expect(contrast(text, bg), `${theme}: ${text} on ${bg}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('faded days are visibly quieter than upcoming ones, not just greyer', () => {
    expect(DAY_NUM.faded).toMatch(/font-normal/)
    expect(DAY_NUM.upcoming).toMatch(/font-semibold/)
    for (const theme of ['light', 'dark'] as const) {
      expect(contrast(...pill(DAY_NUM.faded, theme))).toBeLessThan(contrast(...pill(DAY_NUM.upcoming, theme)))
    }
    // The faded pill is the card's own colour (white / slate-800), so on a bare
    // past cell it reads as no pill at all.
    for (const c of ['bg-white', 'dark:bg-slate-800']) expect(DAY_NUM.faded.split(' ')).toContain(c)
  })

  // The December 2026 card, today Thu Dec 17 (tests/setup.ts).
  const o = {
    month: new Date('2026-12-01T00:00:00'),
    todayMs: new Date('2026-12-17T00:00:00').getTime(),
    maxMs: new Date('2027-06-30T00:00:00').getTime(),
  }
  const cls = (d: string, extra: { selected?: string; onShade?: boolean } = {}) =>
    dayNumberClass(new Date(`${d}T00:00:00`), { ...o, ...extra })

  it('Nov 29–30, past December days and Jan 1–2 share one faded look', () => {
    for (const d of ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-16', '2027-01-01', '2027-01-02']) {
      expect(cls(d), d).toBe(DAY_NUM.faded)
    }
  })

  it('upcoming December days, today and the selected day keep their own looks', () => {
    expect(cls('2026-12-18')).toBe(DAY_NUM.upcoming)
    expect(cls('2026-12-31')).toBe(DAY_NUM.upcoming)
    expect(cls('2026-12-17')).toBe(DAY_NUM.today)
    expect(cls('2027-01-01', { selected: '2027-01-01' })).toBe(DAY_NUM.selected)
  })

  it('inside a Getaway window a next-month day reads as upcoming (B-63)', () => {
    expect(cls('2027-01-01', { onShade: true })).toBe(DAY_NUM.upcoming)
  })
})
