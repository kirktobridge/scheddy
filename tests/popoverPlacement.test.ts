import { describe, expect, it } from 'vitest'
import { placePopover } from '../src/lib/popoverPlacement'

// B-66: the calendar hover card never runs off screen.
const view = { width: 1280, height: 800 }
const cell = (top: number, left: number) => ({ top, bottom: top + 100, left, width: 120 })

describe('placePopover', () => {
  it('opens below the cell, centred, when it fits', () => {
    const p = placePopover(cell(100, 400), { width: 200, height: 120 }, view)
    expect(p).toEqual({ top: 208, left: 360, above: false })
  })

  it('opens above the cell on a lower row when below would pass the bottom', () => {
    const p = placePopover(cell(600, 400), { width: 200, height: 150 }, view)
    expect(p.above).toBe(true)
    expect(p.top).toBe(600 - 8 - 150)
    expect(p.top + 150).toBeLessThanOrEqual(view.height)
  })

  it('a tall card that fits neither side shifts up so its bottom stays on screen', () => {
    // Cell in the middle-lower area; card taller than the room on either side.
    const p = placePopover(cell(450, 400), { width: 200, height: 500 }, view)
    expect(p.top).toBeGreaterThanOrEqual(8)
    expect(p.top + 500).toBeLessThanOrEqual(view.height - 8)
  })

  it('a card taller than the window keeps its top on screen', () => {
    const p = placePopover(cell(600, 400), { width: 200, height: 900 }, view)
    expect(p.top).toBe(8)
  })

  it('shifts left at the right edge', () => {
    const p = placePopover(cell(100, 1200), { width: 288, height: 120 }, view)
    expect(p.left + 288).toBeLessThanOrEqual(view.width - 8)
    expect(p.left).toBe(1280 - 8 - 288)
  })

  it('shifts right at the left edge', () => {
    const p = placePopover(cell(100, 0), { width: 288, height: 120 }, view)
    expect(p.left).toBe(8)
  })

  it('stays below when it just fits', () => {
    // 100 + 100 + 8 + 584 = 792 = 800 - 8
    const p = placePopover(cell(100, 400), { width: 200, height: 584 }, view)
    expect(p.above).toBe(false)
    expect(p.top).toBe(208)
  })
})
