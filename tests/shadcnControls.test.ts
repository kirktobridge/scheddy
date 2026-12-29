// B-95: buttons, filters and cards are shadcn/ui components, and Geist is the
// bundled default font. Colours are resolved through the B-94 bridge to the
// real palette in each theme, so these checks follow index.css.
import { describe, expect, it } from 'vitest'
import { toggleVariants } from '@/components/ui/toggle'
import { buttonVariants } from '@/components/ui/button'
import { getToken, tokenDefault } from '@/lib/designTokens'
import { DEFAULT_SETTINGS } from '@/store/settings'
import { contrast, dark, light } from './helpers/themeColors'

const fsModule = 'node:fs'
const { readFileSync } = await import(/* @vite-ignore */ fsModule)
const css: string = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')

function bridge(sel: ':root' | '.dark'): Record<string, string> {
  const out: Record<string, string> = {}
  for (const m of css.matchAll(/(:root|\.dark)\s*\{([^}]*)\}/g)) {
    if (m[1] !== sel) continue
    for (const d of m[2].matchAll(/--([a-z-]+):\s*var\(--color-([\w-]+)\);/g)) {
      if (!d[1].startsWith('color-')) out[d[1]] = d[2]
    }
  }
  return out
}
const THEMES = {
  light: { pal: light, bridge: bridge(':root') },
  dark: { pal: dark, bridge: { ...bridge(':root'), ...bridge('.dark') } },
}
type Theme = keyof typeof THEMES

/**
 * The colour of the `kind` utility (bg / text / border) in `classes` for a
 * theme and state: `data-[state=on]:` wins when on, `dark:` wins in dark.
 */
function colour(classes: string, kind: 'bg' | 'text' | 'border', theme: Theme, on = false): string {
  const { pal, bridge: br } = THEMES[theme]
  const prefixes = [''].concat(theme === 'dark' ? ['dark:'] : [], on ? ['data-[state=on]:'] : [])
  let found: string | undefined
  for (const prefix of prefixes) {
    for (const t of classes.split(/\s+/)) {
      if (!t.startsWith(prefix)) continue
      const rest = t.slice(prefix.length)
      const m = rest.match(new RegExp(`^${kind}-([a-z]+(?:-[a-z]+)?(?:-\\d+)?)$`))
      if (m && (m[1] in pal || m[1] in br)) found = m[1]
    }
  }
  if (!found) throw new Error(`no ${kind} colour in "${classes}" (${theme}, on=${on})`)
  const name = br[found] ?? found
  return pal[name]
}

const filter = toggleVariants({ variant: 'outline', size: 'sm' })
const card = (t: Theme) => THEMES[t].pal[THEMES[t].bridge.card]

describe('filter toggles (B-80, B-95)', () => {
  it('dark theme, "evening" off: its shape shows against the card', () => {
    expect(colour(filter, 'bg', 'dark')).not.toBe(card('dark'))
    expect(contrast(colour(filter, 'bg', 'dark'), card('dark'))).toBeGreaterThan(1.15)
    // The border is lighter still, so the outline reads.
    expect(contrast(colour(filter, 'border', 'dark'), card('dark'))).toBeGreaterThan(1.5)
  })

  for (const theme of ['light', 'dark'] as const) {
    it(`${theme}: "evening" on is clearly stronger than "morning" off`, () => {
      const onBg = colour(filter, 'bg', theme, true)
      const offBg = colour(filter, 'bg', theme)
      expect(contrast(onBg, offBg)).toBeGreaterThan(4)
      expect(contrast(onBg, card(theme))).toBeGreaterThan(contrast(offBg, card(theme)))
    })

    it(`${theme}: filter text has at least 4.5:1 contrast, on and off`, () => {
      expect(contrast(colour(filter, 'text', theme), colour(filter, 'bg', theme))).toBeGreaterThanOrEqual(4.5)
      expect(contrast(colour(filter, 'text', theme, true), colour(filter, 'bg', theme, true))).toBeGreaterThanOrEqual(4.5)
    })
  }
})

describe('buttons (B-95)', () => {
  const primary = buttonVariants({ variant: 'default' })
  it('main button uses the bridged primary, so a custom accent recolours it', () => {
    expect(primary).toContain('bg-primary')
    expect(primary).toContain('text-primary-foreground')
  })
  it('dark theme main button still changes visibly under the mouse (B-85)', () => {
    const rest = colour(primary, 'bg', 'dark')
    const hover = dark[primary.match(/dark:hover:bg-([a-z]+-\d+)/)![1]]
    expect(contrast(rest, hover)).toBeGreaterThan(1.25)
  })
  it('outline buttons have readable text in both themes', () => {
    // Outline sits on the card; its text is the inherited foreground.
    for (const t of ['light', 'dark'] as const) {
      const fg = THEMES[t].pal[THEMES[t].bridge.foreground]
      expect(contrast(fg, card(t))).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('Geist font (B-95)', () => {
  it('is bundled from the package, never linked from Google Fonts', () => {
    expect(css).toContain("@import '@fontsource-variable/geist'")
    expect(css).not.toMatch(/fonts\.googleapis|fonts\.gstatic/)
    const pkgCss: string = readFileSync(
      new URL('../node_modules/@fontsource-variable/geist/index.css', import.meta.url),
      'utf8',
    )
    // Every face is a local file shipped in the build.
    expect(pkgCss).toMatch(/url\(\.\/files\/geist-latin-wght-normal\.woff2\)/)
    expect(pkgCss).not.toMatch(/url\(https?:/)
  })

  it('offline: the service worker precaches the Geist woff2 files', async () => {
    const { workboxGlobPatterns } = await import('../vite.config')
    // A built Geist face, e.g. dist/assets/geist-latin-wght-normal-Ab12.woff2.
    const file = 'assets/geist-latin-wght-normal-Ab12.woff2'
    const ext = file.split('.').pop()!
    const covered = workboxGlobPatterns.some((p) => {
      const m = p.match(/^\*\*\/\*\.(?:\{([^}]+)\}|(\w+))$/)
      return !!m && (m[1] ? m[1].split(',') : [m[2]]).includes(ext)
    })
    expect(covered).toBe(true)
  })

  it('is the stylesheet default and the token default', () => {
    expect(css).toMatch(/--font-sans:\s*'Geist Variable'/)
    expect(tokenDefault('font.sans').startsWith('"Geist Variable"')).toBe(true)
    expect(getToken(DEFAULT_SETTINGS, 'font.sans').startsWith('"Geist Variable"')).toBe(true)
  })

  it('a font picked before stays picked', () => {
    const verdana = 'Verdana, Geneva, Tahoma, sans-serif'
    const system =
      'ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"'
    for (const v of [verdana, system]) {
      expect(getToken({ ...DEFAULT_SETTINGS, tokens: { 'font.sans': v } }, 'font.sans')).toBe(v)
    }
  })
})
