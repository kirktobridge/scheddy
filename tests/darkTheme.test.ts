import { describe, expect, it } from 'vitest'

// B-34: the dark theme is neutral gray. Components use `slate-*` utilities, and
// index.css remaps the whole slate scale under `.dark` to zero-chroma values.
// Read the file from disk: vitest stubs CSS imports (even `?raw`) to empty, and
// the project has no Node typings, hence the untyped dynamic import.
const fsModule = 'node:fs'
const { readFileSync } = await import(/* @vite-ignore */ fsModule)
const css: string = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
const darkBlock = css.match(/\.dark\s*\{([^}]*)\}/)?.[1] ?? ''

describe('dark theme grays', () => {
  it('remaps every slate shade to a neutral (zero-chroma) gray', () => {
    for (const shade of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]) {
      const m = darkBlock.match(new RegExp(`--color-slate-${shade}:\\s*oklch\\(([^)]*)\\)`))
      expect(m, `slate-${shade}`).not.toBeNull()
      const [, chroma] = m![1].trim().split(/\s+/)
      expect(Number(chroma), `slate-${shade} chroma`).toBe(0)
    }
  })
})
