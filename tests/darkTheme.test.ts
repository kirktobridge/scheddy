import { describe, expect, it } from 'vitest'
import { KIND_CHIP, KIND_SHADE, KIND_TAG } from '../src/components/dayKinds'

// B-34: the dark theme is neutral gray. Components use `slate-*` utilities, and
// index.css remaps the whole slate scale under `.dark` to zero-chroma values.
// B-57: the accent (`emerald-*` in components) is remapped the same way: dark
// grey in light, white in dark.
// Read the file from disk: vitest stubs CSS imports (even `?raw`) to empty, and
// the project has no Node typings, hence the untyped dynamic import.
const fsModule = 'node:fs'
const { readFileSync } = await import(/* @vite-ignore */ fsModule)
const css: string = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
const blocks = (selector: string) =>
  [...css.matchAll(new RegExp(`(?:^|\\n)${selector}\\s*\\{([^}]*)\\}`, 'g'))].map((m) => m[1]).join('\n')
const darkBlock = blocks('\\.dark')
const rootBlock = blocks(':root')

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]

/** [lightness %, chroma] of `--color-<name>-<shade>` in a block, or null. */
function oklch(block: string, name: string, shade: number): [number, number] | null {
  const m = block.match(new RegExp(`--color-${name}-${shade}:\\s*oklch\\(([^)]*)\\)`))
  if (!m) return null
  const [l, c] = m[1].trim().split(/\s+/)
  return [parseFloat(l), Number(c)]
}

describe('dark theme grays', () => {
  it('remaps every slate shade to a neutral (zero-chroma) gray', () => {
    for (const shade of SHADES) {
      const v = oklch(darkBlock, 'slate', shade)
      expect(v, `slate-${shade}`).not.toBeNull()
      expect(v![1], `slate-${shade} chroma`).toBe(0)
    }
  })
})

describe('monochrome accent (B-57)', () => {
  it('remaps every emerald shade to a neutral grey in both themes', () => {
    for (const block of [rootBlock, darkBlock]) {
      for (const shade of SHADES) {
        const v = oklch(block, 'emerald', shade)
        expect(v, `emerald-${shade}`).not.toBeNull()
        expect(v![1], `emerald-${shade} chroma`).toBe(0)
      }
    }
  })

  it('is dark grey in light, white in dark', () => {
    // emerald-500 is the free-time bar, primary button and ring color.
    expect(oklch(rootBlock, 'emerald', 500)![0]).toBeLessThanOrEqual(45)
    expect(oklch(darkBlock, 'emerald', 500)![0]).toBeGreaterThanOrEqual(90)
  })

  it('accent text (600 light, 400 dark) contrasts with the page', () => {
    expect(oklch(rootBlock, 'emerald', 600)![0]).toBeLessThanOrEqual(45)
    expect(oklch(darkBlock, 'emerald', 400)![0]).toBeGreaterThanOrEqual(90)
  })

  it('emerald-950 is the on-accent text: far from the 500/600 fills', () => {
    for (const block of [rootBlock, darkBlock]) {
      const on = oklch(block, 'emerald', 950)![0]
      for (const fill of [500, 600]) expect(Math.abs(on - oklch(block, 'emerald', fill)![0])).toBeGreaterThanOrEqual(55)
    }
  })

  it('Getaway holidays stay green, not the remapped emerald', () => {
    for (const map of [KIND_CHIP, KIND_SHADE, KIND_TAG]) {
      expect(map.holiday).not.toMatch(/emerald/)
      expect(map.holiday).toMatch(/green-/)
    }
  })
})
