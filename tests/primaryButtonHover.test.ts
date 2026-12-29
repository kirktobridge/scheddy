import { describe, expect, it } from 'vitest'
import { PRIMARY_BUTTON } from '../src/components/ActionButton'
import { contrast, dark, light } from './helpers/themeColors'

// B-85: in the dark theme the primary button's hover fill is clearly different
// from its resting fill; the light theme is unchanged.

// B-95: the primary button is shadcn's Button; its `bg-primary` /
// `text-primary-foreground` are bridged to emerald-500 / emerald-950 (B-94).
const BRIDGE: Record<string, string> = { primary: 'emerald-500', 'primary-foreground': 'emerald-950' }
const tokens = PRIMARY_BUTTON.split(/\s+/).map((t) =>
  t.replace(/(bg|text)-(primary(?:-foreground)?)$/, (_, k: string, v: string) => `${k}-${BRIDGE[v]}`),
)
/** The colour a `<prefix>bg-*` / `<prefix>text-*` class resolves to in a theme. */
function colour(prefix: string, kind: 'bg' | 'text', pal: Record<string, string>): string {
  const re = new RegExp(`^${prefix.replace(/:/g, '\\:')}${kind}-([a-z]+-\\d+)$`)
  const tok = tokens.find((t) => re.test(t))
  if (!tok) throw new Error(`no ${prefix}${kind}-* in "${PRIMARY_BUTTON}"`)
  return pal[tok.match(re)![1]]
}

const theme = {
  light: { rest: colour('', 'bg', light), hover: colour('hover:', 'bg', light), text: colour('', 'text', light) },
  dark: { rest: colour('', 'bg', dark), hover: colour('dark:hover:', 'bg', dark), text: colour('', 'text', dark) },
}

describe('primary button hover (B-85)', () => {
  it('dark theme: hover is around 85% white', () => {
    expect(theme.dark.rest).toBe('oklch(95% 0 0)')
    expect(theme.dark.hover).toBe('oklch(85% 0 0)')
  })

  it('dark theme: the hover step is clearly visible', () => {
    // Before B-85 the dark step was 95% → 97% white, a contrast of ~1.05.
    expect(contrast(theme.dark.rest, theme.dark.hover)).toBeGreaterThan(1.25)
  })

  it('light theme is unchanged: 37% grey resting, 50% grey on hover', () => {
    expect(PRIMARY_BUTTON).toContain('hover:bg-emerald-400')
    expect(theme.light.rest).toBe('oklch(37% 0 0)')
    expect(theme.light.hover).toBe('oklch(50% 0 0)')
  })

  it('text stays readable on the dark hover fill', () => {
    expect(contrast(theme.dark.text, theme.dark.hover)).toBeGreaterThanOrEqual(4.5)
  })
})
