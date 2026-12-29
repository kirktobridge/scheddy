import { describe, expect, it } from 'vitest'
import { DAY_NUM, dayNumberClass } from '../src/components/FreeCalendar'

import { contrast, dark, light } from './helpers/themeColors'

// B-81: day numbers are readable in both themes whatever they sit on, and
// faded days (past, other months) share one quiet look.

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
