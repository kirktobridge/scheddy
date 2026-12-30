import { describe, expect, it } from 'vitest'
import { KIND_TAG } from '../src/components/dayKinds'

// B-34: the dark theme is neutral gray. Components use the app's `ash-*` scale
// (B-110; it was a remapped `slate-*`), zero-chroma under `.dark`.
// B-57: the accent (`brand-*`, was a remapped `emerald-*`) is monochrome: dark
// grey in light, white in dark.
// Read the file from disk: vitest stubs CSS imports (even `?raw`) to empty, and
// the project has no Node typings, hence the untyped dynamic import.
const fsModule = 'node:fs'
const { readFileSync, readdirSync, statSync } = await import(/* @vite-ignore */ fsModule)
const css: string = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
const blocks = (selector: string) =>
  [...css.matchAll(new RegExp(`(?:^|\\n)${selector}\\s*\\{([^}]*)\\}`, 'g'))].map((m) => m[1]).join('\n')
const darkBlock = blocks('\\.dark')
const rootBlock = blocks('@theme static')

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]

/** [lightness %, chroma] of `--color-<name>-<shade>` in a block, or null. */
function oklch(block: string, name: string, shade: number): [number, number] | null {
  const m = block.match(new RegExp(`--color-${name}-${shade}:\\s*oklch\\(([^)]*)\\)`))
  if (!m) return null
  const [l, c] = m[1].trim().split(/\s+/)
  return [parseFloat(l), Number(c)]
}

describe('dark theme grays', () => {
  it('every ash shade is a neutral (zero-chroma) gray in dark', () => {
    for (const shade of SHADES) {
      const v = oklch(darkBlock, 'ash', shade)
      expect(v, `ash-${shade}`).not.toBeNull()
      expect(v![1], `ash-${shade} chroma`).toBe(0)
    }
  })

  it('every ash shade keeps the old light slate value (B-110: nothing looks different)', () => {
    const theme: string = readFileSync(new URL('../node_modules/tailwindcss/theme.css', import.meta.url), 'utf8')
    for (const shade of SHADES) {
      expect(oklch(rootBlock, 'ash', shade), `ash-${shade}`).toEqual(oklch(theme, 'slate', shade))
    }
  })
})

describe('monochrome accent (B-57)', () => {
  it('every brand shade is a neutral grey in both themes', () => {
    for (const block of [rootBlock, darkBlock]) {
      for (const shade of SHADES) {
        const v = oklch(block, 'brand', shade)
        expect(v, `brand-${shade}`).not.toBeNull()
        expect(v![1], `brand-${shade} chroma`).toBe(0)
      }
    }
  })

  it('is dark grey in light, white in dark', () => {
    // brand-500 is the free-time bar, primary button and ring color.
    expect(oklch(rootBlock, 'brand', 500)![0]).toBeLessThanOrEqual(45)
    expect(oklch(darkBlock, 'brand', 500)![0]).toBeGreaterThanOrEqual(90)
  })

  it('accent text (600 light, 400 dark) contrasts with the page', () => {
    expect(oklch(rootBlock, 'brand', 600)![0]).toBeLessThanOrEqual(45)
    expect(oklch(darkBlock, 'brand', 400)![0]).toBeGreaterThanOrEqual(90)
  })

  it('brand-950 is the on-accent text: far from the 500/600 fills', () => {
    for (const block of [rootBlock, darkBlock]) {
      const on = oklch(block, 'brand', 950)![0]
      for (const fill of [500, 600]) expect(Math.abs(on - oklch(block, 'brand', fill)![0])).toBeGreaterThanOrEqual(55)
    }
  })

  it('Getaway holidays stay green, not the grey brand scale', () => {
    expect(KIND_TAG.holiday).not.toMatch(/brand/)
    expect(KIND_TAG.holiday).toMatch(/green-/)
  })
})

describe('B-110: no remapped Tailwind palettes', () => {
  it('index.css no longer redefines slate or emerald', () => {
    expect(css).not.toMatch(/--color-(slate|emerald)-/)
  })

  it('no source file uses slate-* or emerald-* classes', () => {
    const hits: string[] = []
    const walk = (dir: URL) => {
      for (const name of readdirSync(dir) as string[]) {
        const url = new URL(name, dir)
        if (statSync(url).isDirectory()) walk(new URL(`${name}/`, dir))
        else if (/\.(tsx?|css)$/.test(name) && /\b(slate|emerald)-\d/.test(readFileSync(url, 'utf8'))) hits.push(name)
      }
    }
    walk(new URL('../src/', import.meta.url))
    expect(hits).toEqual([])
  })
})
