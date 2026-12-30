import { describe, expect, it } from 'vitest'
import { hexToHsv, hsvToHex, parseHex, pointToHueSat, wheelPoint } from '../src/lib/colorMix'
import { DAYLIGHT_PRESETS, DEFAULT_DAYLIGHT, FREE_TINTS } from '../src/lib/freeFill'

// B-116: the maths behind the colour wheel.
describe('hex ↔ HSV', () => {
  it('known colours', () => {
    expect(hexToHsv('#ff0000')).toEqual({ h: 0, s: 1, v: 1 })
    expect(hexToHsv('#00ff00')).toEqual({ h: 120, s: 1, v: 1 })
    expect(hexToHsv('#0000ff')).toEqual({ h: 240, s: 1, v: 1 })
    expect(hexToHsv('#000000')).toEqual({ h: 0, s: 0, v: 0 })
    expect(hexToHsv('#ffffff')).toEqual({ h: 0, s: 0, v: 1 })
    expect(hsvToHex({ h: 60, s: 1, v: 1 })).toBe('#ffff00')
    expect(hsvToHex({ h: 300, s: 0.5, v: 1 })).toBe('#ff80ff')
    expect(hsvToHex({ h: 200, s: 0, v: 0.5 })).toBe('#808080')
  })

  it('every preset and default round-trips without drifting', () => {
    const all = [
      ...DAYLIGHT_PRESETS.flatMap((p) => [...p.stops.light, ...p.stops.dark]),
      ...DEFAULT_DAYLIGHT.light,
      ...DEFAULT_DAYLIGHT.dark,
      ...FREE_TINTS.map((t) => t.color).filter(Boolean),
    ]
    for (const hex of all) expect(hsvToHex(hexToHsv(hex))).toBe(hex.toLowerCase())
  })

  it('a sweep of colours round-trips exactly', () => {
    for (let r = 0; r < 256; r += 15)
      for (let g = 0; g < 256; g += 17)
        for (let b = 0; b < 256; b += 13) {
          const hex = '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')
          expect(hsvToHex(hexToHsv(hex))).toBe(hex)
        }
  })
})

describe('point ↔ hue/saturation', () => {
  it('red at the top, hue runs clockwise, grey in the centre', () => {
    expect(pointToHueSat(0, -1)).toEqual({ h: 0, s: 1 })
    expect(pointToHueSat(1, 0)).toEqual({ h: 90, s: 1 })
    expect(pointToHueSat(0, 1)).toEqual({ h: 180, s: 1 })
    expect(pointToHueSat(-0.5, 0)).toEqual({ h: 270, s: 0.5 })
    expect(pointToHueSat(0, 0)).toEqual({ h: 0, s: 0 })
  })

  it('outside the rim clamps to full saturation', () => {
    expect(pointToHueSat(3, 0)).toEqual({ h: 90, s: 1 })
  })

  it('wheelPoint is the inverse', () => {
    for (const [h, s] of [[0, 1], [45, 0.3], [200, 0.8], [359, 0.5]]) {
      const p = wheelPoint(h, s)
      const back = pointToHueSat(p.x, p.y)
      expect(back.h).toBeCloseTo(h, 6)
      expect(back.s).toBeCloseTo(s, 6)
    }
  })
})

describe('parseHex', () => {
  it('takes #rrggbb or rrggbb, lowercases; rejects the rest', () => {
    expect(parseHex('#AABBCC')).toBe('#aabbcc')
    expect(parseHex('12ab34')).toBe('#12ab34')
    expect(parseHex(' #123456 ')).toBe('#123456')
    expect(parseHex('#abc')).toBeNull()
    expect(parseHex('zzzzzz')).toBeNull()
    expect(parseHex('#1234567')).toBeNull()
  })
})
