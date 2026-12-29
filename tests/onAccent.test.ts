import { describe, expect, it } from 'vitest'
import { contrastRatio, ON_ACCENT_DARK, ON_ACCENT_LIGHT, onAccentColor } from '../src/lib/colorMix'

describe('onAccentColor (B-86)', () => {
  it('puts dark text on light accents', () => {
    for (const hex of ['#ffffff', '#f2f2f2', '#fde68a', '#a7f3d0', '#fbbf24', '#7dd3fc']) {
      expect(onAccentColor(hex), hex).toBe(ON_ACCENT_DARK)
    }
  })

  it('keeps white text on dark accents, including the built-in light-theme grey', () => {
    for (const hex of ['#404040', '#000000', '#1e3a8a', '#7c3aed', '#b91c1c']) {
      expect(onAccentColor(hex), hex).toBe(ON_ACCENT_LIGHT)
    }
  })

  it('every accent gets at least 4.5:1 text contrast', () => {
    for (let v = 0; v <= 255; v += 15) {
      const c = v.toString(16).padStart(2, '0')
      for (const hex of [`#${c}${c}${c}`, `#${c}0000`, `#00${c}00`, `#0000${c}`, `#${c}${c}00`]) {
        expect(contrastRatio(hex, onAccentColor(hex)), hex).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})
