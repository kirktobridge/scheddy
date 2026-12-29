import { describe, expect, it } from 'vitest'
import { KIND_SHORT, KIND_TAG } from '../src/components/dayKinds'
import type { DayKind } from '../src/lib/leave'

/** Tailwind colour families named in a class list, e.g. "amber". */
const hues = (classes: string) =>
  new Set([...classes.matchAll(/(?:^|\s|:)(?:bg|text)-([a-z]+)-\d{2,3}/g)].map((m) => m[1]))

describe('day-kind tags (B-58, B-90)', () => {
  // The hues the old "Show days" list used for each kind (B-51), kept for the tags.
  it.each<[DayKind, string]>([
    ['leave', 'amber'],
    ['home', 'sky'],
    ['weekend', 'violet'],
    ['holiday', 'green'],
  ])('%s: a solid %s tag with white text', (kind, hue) => {
    expect(hues(KIND_TAG[kind])).toEqual(new Set([hue]))
    expect(KIND_TAG[kind]).toMatch(/\btext-white\b/)
  })

  it('the PTO tag is a solid amber with white text', () => {
    expect(KIND_TAG.leave).toBe('bg-amber-600 text-white')
  })

  it('labels are short: PTO, HOME, HOL, WKD', () => {
    expect(KIND_SHORT).toEqual({ leave: 'PTO', home: 'HOME', holiday: 'HOL', weekend: 'WKD' })
  })
})
