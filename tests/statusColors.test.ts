import { describe, expect, it } from 'vitest'
import { BUDGET_COLORS, NEUTRAL_400, NEUTRAL_500, WHATIF_HATCH } from '../src/lib/statusColors'

/** A hex grey with no hue: red, green and blue are equal. */
function isNeutral(hex: string): boolean {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!m) return false
  return m[1] === m[2] && m[2] === m[3]
}

describe('B-76 neutral greys', () => {
  it('the pending budget accent is a neutral grey, not blue-tinted slate', () => {
    expect(BUDGET_COLORS.pending).toBe(NEUTRAL_400)
    expect(isNeutral(BUDGET_COLORS.pending)).toBe(true)
    expect(BUDGET_COLORS.pending).not.toBe('#94a3b8')
  })

  it('the what-if hatch is a neutral grey, not blue-tinted slate', () => {
    expect(WHATIF_HATCH).toBe(NEUTRAL_500)
    expect(isNeutral(WHATIF_HATCH)).toBe(true)
    expect(WHATIF_HATCH).not.toBe('#64748b')
  })

  it('the status hues keep their colour', () => {
    expect(isNeutral(BUDGET_COLORS.met)).toBe(false)
    expect(isNeutral(BUDGET_COLORS.tight)).toBe(false)
    expect(isNeutral(BUDGET_COLORS.short)).toBe(false)
  })
})
