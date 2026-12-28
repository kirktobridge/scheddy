import { describe, expect, it } from 'vitest'
import { KIND_CHIP, KIND_SHADE, KIND_TAG } from '../src/components/dayKinds'
import type { DayKind } from '../src/lib/leave'

/** Tailwind colour families named in a class list, e.g. "amber". */
const hues = (classes: string) =>
  new Set([...classes.matchAll(/(?:^|\s|:)(?:bg|text)-([a-z]+)-\d{2,3}/g)].map((m) => m[1]))

const KINDS: DayKind[] = ['leave', 'home', 'weekend', 'holiday']

describe('day-kind colours stay linked (B-58)', () => {
  it.each(KINDS)('%s: tag, chip and shade share one hue', (kind) => {
    const chip = hues(KIND_CHIP[kind])
    expect(chip.size).toBe(1)
    const [hue] = chip
    expect(hues(KIND_SHADE[kind])).toEqual(new Set([hue]))
    // The tag's background is the kind's hue; its text is white.
    expect(hues(KIND_TAG[kind])).toEqual(new Set([hue]))
    expect(KIND_TAG[kind]).toMatch(/\btext-white\b/)
  })

  it('the PTO tag is a solid amber with white text', () => {
    expect(KIND_TAG.leave).toBe('bg-amber-600 text-white')
  })
})
