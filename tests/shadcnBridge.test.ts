// B-94: shadcn/ui's color variables are bridged to the app's remapped palette,
// so a shadcn component looks like today's equivalent and follows a custom accent.
import { describe, expect, it } from 'vitest'
// Imported through the `@/` alias on purpose: this proves vitest resolves it.
import { applyTokenVars, TOKEN_GROUPS } from '@/lib/designTokens'
import { DEFAULT_SETTINGS } from '@/store/settings'
import { contrast, dark, light } from './helpers/themeColors'

const fsModule = 'node:fs'
const { readFileSync } = await import(/* @vite-ignore */ fsModule)
const css: string = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')

/** The shadcn variables (`--primary: var(--color-…)`) declared in :root or .dark blocks. */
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
const lightBridge = bridge(':root')
const darkBridge = { ...lightBridge, ...bridge('.dark') }

// What today's components use for each role (light / dark palette names).
const EXPECTED: Record<string, [string, string]> = {
  background: ['slate-100', 'slate-900'],
  foreground: ['slate-900', 'slate-100'],
  card: ['white', 'slate-800'],
  'card-foreground': ['slate-900', 'slate-100'],
  popover: ['white', 'slate-800'],
  'popover-foreground': ['slate-900', 'slate-100'],
  primary: ['emerald-500', 'emerald-500'],
  'primary-foreground': ['emerald-950', 'emerald-950'],
  secondary: ['slate-100', 'slate-700'],
  'secondary-foreground': ['slate-900', 'slate-100'],
  muted: ['slate-100', 'slate-800'],
  'muted-foreground': ['slate-500', 'slate-400'],
  accent: ['slate-100', 'slate-700'],
  'accent-foreground': ['slate-900', 'slate-100'],
  destructive: ['rose-600', 'rose-400'],
  border: ['slate-200', 'slate-700'],
  input: ['slate-300', 'slate-600'],
  ring: ['emerald-500', 'emerald-500'],
}

describe('shadcn/ui variable bridge (B-94)', () => {
  it('maps every shadcn role to the palette color the app already uses, in both themes', () => {
    for (const [name, [l, d]] of Object.entries(EXPECTED)) {
      expect(lightBridge[name], `light --${name}`).toBe(l)
      expect(darkBridge[name], `dark --${name}`).toBe(d)
      // Every target exists in the resolved theme, so nothing falls back to unset.
      expect(light[l], `light ${l}`).toBeTruthy()
      expect(dark[d], `dark ${d}`).toBeTruthy()
    }
  })

  it('gives every bridged variable a Tailwind utility (bg-primary, text-muted-foreground, …)', () => {
    const theme = css.match(/@theme inline\s*\{([^}]*)\}/)?.[1] ?? ''
    for (const name of Object.keys(EXPECTED)) expect(theme).toContain(`--color-${name}: var(--${name});`)
  })

  it('keeps shadcn text readable on its surfaces in both themes', () => {
    const pairs: [string, string][] = [
      ['foreground', 'background'],
      ['card-foreground', 'card'],
      ['popover-foreground', 'popover'],
      ['primary-foreground', 'primary'],
      ['secondary-foreground', 'secondary'],
      ['accent-foreground', 'accent'],
      ['muted-foreground', 'card'],
    ]
    for (const [palette, b] of [[light, lightBridge], [dark, darkBridge]] as const) {
      for (const [fg, bg] of pairs) {
        expect(contrast(palette[b[fg]], palette[b[bg]]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('points --primary and its text at the variables applyTokenVars writes for a custom accent', () => {
    const accent = TOKEN_GROUPS.flatMap((g) => g.entries).find((e) => e.key === 'accent.primary')!
    expect(accent.cssVars).toContain(`--color-${lightBridge.primary}`)
    expect(accent.onColorVar).toBe(`--color-${lightBridge['primary-foreground']}`)
    expect(`--color-${lightBridge.ring}`).toBe(accent.cssVars![0])
  })

  it('a saved accent #fde047 sets that yellow with dark text; reset restores the built-ins', () => {
    // Node environment (themeColors reads files by file: URL), so a stand-in <html>
    // whose inline style behaves like CSSStyleDeclaration for custom properties.
    const props = new Map<string, string>()
    const style = {
      setProperty: (k: string, v: string) => void props.set(k, v),
      removeProperty: (k: string) => void props.delete(k),
      getPropertyValue: (k: string) => props.get(k) ?? '',
    }
    const root = { style }
    ;(globalThis as { document?: unknown }).document = { documentElement: root }
    applyTokenVars({ ...DEFAULT_SETTINGS, tokens: { 'accent.primary': '#fde047' } })
    expect(root.style.getPropertyValue('--color-emerald-500')).toBe('#fde047')
    const onAccent = root.style.getPropertyValue('--color-emerald-950')
    expect(contrast(onAccent, '#fde047')).toBeGreaterThanOrEqual(4.5)
    expect(contrast(onAccent, '#000000')).toBeLessThan(2)
    applyTokenVars({ ...DEFAULT_SETTINGS, tokens: {} })
    expect(root.style.getPropertyValue('--color-emerald-500')).toBe('')
    expect(root.style.getPropertyValue('--color-emerald-950')).toBe('')
    delete (globalThis as { document?: unknown }).document
  })
})
