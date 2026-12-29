import { describe, expect, it } from 'vitest'
import { GOOD_BANNER, GOOD_TEXT, WARN_BANNER } from '../src/components/tones'
import { contrast, dark, light } from './helpers/themeColors'

// B-87: "Green for good news, grey for everything else." The good-news
// classes resolve to real greens in both themes and stay readable.

/** The colour a `<prefix><kind>-<name>` class in `cls` resolves to in a theme. */
function colour(cls: string, prefix: string, kind: 'bg' | 'text', pal: Record<string, string>): string {
  const re = new RegExp(`^${prefix.replace(/:/g, '\\:')}${kind}-([a-z]+-\\d+)$`)
  const tok = cls.split(/\s+/).find((t) => re.test(t))
  if (!tok) throw new Error(`no ${prefix}${kind}-* in "${cls}"`)
  return pal[tok.match(re)![1]]
}
/** Chroma of an oklch colour (0 = grey). */
function chroma(css: string): number {
  const m = css.match(/oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)/)
  if (!m) throw new Error(`unparsed colour ${css}`)
  return Number(m[2])
}

describe('good-news colours (B-87)', () => {
  it('use green, never the monochrome emerald accent', () => {
    for (const cls of [GOOD_TEXT, GOOD_BANNER]) {
      expect(cls).not.toMatch(/emerald/)
      for (const t of cls.split(/\s+/)) expect(t).toMatch(/-green-/)
    }
  })

  it('are actually green in both themes (emerald would be grey)', () => {
    expect(chroma(colour(GOOD_TEXT, '', 'text', light))).toBeGreaterThan(0.1)
    expect(chroma(colour(GOOD_TEXT, 'dark:', 'text', dark))).toBeGreaterThan(0.1)
    expect(chroma(colour(GOOD_BANNER, '', 'text', light))).toBeGreaterThan(0.1)
    expect(chroma(colour(GOOD_BANNER, 'dark:', 'text', dark))).toBeGreaterThan(0.1)
    // The trap this avoids: emerald is remapped to greys in both themes.
    expect(chroma(light['emerald-600'])).toBe(0)
    expect(chroma(dark['emerald-400'])).toBe(0)
  })

  it('text is readable on cards and the page in both themes', () => {
    const lt = colour(GOOD_TEXT, '', 'text', light)
    const dt = colour(GOOD_TEXT, 'dark:', 'text', dark)
    expect(contrast(lt, '#fff')).toBeGreaterThanOrEqual(4.5) // light card
    expect(contrast(lt, light['slate-100'])).toBeGreaterThanOrEqual(4.5) // light page
    expect(contrast(dt, dark['slate-800'])).toBeGreaterThanOrEqual(4.5) // dark card
    expect(contrast(dt, dark['slate-900'])).toBeGreaterThanOrEqual(4.5) // dark page
  })

  it('banner text is readable on its fill', () => {
    for (const cls of [GOOD_BANNER, WARN_BANNER]) {
      expect(contrast(colour(cls, '', 'text', light), colour(cls, '', 'bg', light))).toBeGreaterThanOrEqual(4.5)
      // Dark fill is a 15% tint over the slate-900 page: barely lighter than it.
      expect(contrast(colour(cls, 'dark:', 'text', dark), dark['slate-800'])).toBeGreaterThanOrEqual(4.5)
    }
  })
})
