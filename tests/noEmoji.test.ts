// B-110: no emoji left in the interface. Every component (`src/**/*.tsx`) is
// scanned with comments stripped; icons come from lucide instead. Data that
// isn't interface stays allowed: the emoji → icon match table
// (src/lib/metricIcons.ts), legacy titles that migrations read, the mock
// calendar's event titles, and whatever the user's own calendar contains.
import { describe, expect, it } from 'vitest'

const SOURCES = import.meta.glob('../src/**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>

/** Drop block comments (also JSX `{/* … *\/}`) and line comments. */
function stripComments(code: string): string {
  // Keep the newlines of block comments so reported line numbers stay right.
  return code.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, '')).replace(/(^|[\s;{}(),])\/\/.*$/gm, '$1')
}

const EMOJI = /\p{Extended_Pictographic}/gu

describe('no emoji in the interface (B-110)', () => {
  const files = Object.entries(SOURCES)

  it('finds the components to scan', () => {
    expect(files.length).toBeGreaterThan(30)
  })

  it('no component renders an emoji', () => {
    const hits: string[] = []
    for (const [path, code] of files) {
      stripComments(code)
        .split('\n')
        .forEach((line, i) => {
          const m = line.match(EMOJI)
          if (m) hits.push(`${path}:${i + 1} ${m.join(' ')}`)
        })
    }
    expect(hits).toEqual([])
  })

  it('the scan catches an emoji in markup and ignores one in a comment', () => {
    expect(stripComments('<span>🎉 Holiday</span>').match(EMOJI)).not.toBeNull()
    expect(stripComments('// the old 🎉 note\n{/* ★ */}<p>ok</p>').match(EMOJI)).toBeNull()
  })
})
