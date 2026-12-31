import { describe, expect, it } from 'vitest'
import { buildHash, parseHash, parseQueryParams, SETTINGS_TABS, serializeQueryParams } from '../src/lib/hashRoute'

describe('parseHash / buildHash', () => {
  it('lands on the canvas for an empty, bare or unknown hash', () => {
    for (const h of ['', '#', '#/', '#/free', '#/check?preset=weekend', '#/nope']) {
      expect(parseHash(h).route).toBe('free')
    }
  })

  it('recognizes settings, with or without a trailing slash', () => {
    expect(parseHash('#/settings')).toEqual({ route: 'settings', params: '' })
    expect(parseHash('#/settings/')).toEqual({ route: 'settings', params: '' })
  })

  it('reads a settings tab from the path (B-43)', () => {
    expect(parseHash('#/settings/metrics')).toEqual({ route: 'settings', params: '', tab: 'metrics' })
    expect(parseHash('#/settings/metrics/')).toEqual({ route: 'settings', params: '', tab: 'metrics' })
    // An unknown tab still opens Settings, with no tab picked.
    expect(parseHash('#/settings/nope')).toEqual({ route: 'settings', params: '' })
    for (const t of SETTINGS_TABS) {
      const h = buildHash('settings', '', t)
      expect(h).toBe(`#/settings/${t}`)
      expect(parseHash(h).tab).toBe(t)
    }
  })

  it('keeps the canvas params', () => {
    expect(parseHash('#/?preset=weekend&both=1')).toEqual({ route: 'free', params: 'preset=weekend&both=1' })
  })

  it('round-trips', () => {
    expect(buildHash('free')).toBe('#/')
    expect(buildHash('free', 'month=2027-01')).toBe('#/?month=2027-01')
    expect(buildHash('settings', 'ignored=1')).toBe('#/settings')
    for (const h of ['#/', '#/?month=2027-01', '#/settings']) {
      const { route, params } = parseHash(h)
      expect(buildHash(route, params)).toBe(h)
    }
  })
})

describe('parseQueryParams / serializeQueryParams', () => {
  it('ignores the removed free-time search links (B-130)', () => {
    for (const qs of ['preset=weekend', 'month=2027-01', 'from=2026-12-20&to=2026-12-27', 'windows=morning', 'both=1']) {
      expect(parseQueryParams(qs)).toEqual({})
    }
  })

  it('drops invalid values instead of failing', () => {
    expect(parseQueryParams('trip=3&both=yes')).toEqual({ trip: 3 })
    expect(parseQueryParams('trip=')).toEqual({})
  })

  it('serializes in a fixed order, and round-trips', () => {
    const qs = serializeQueryParams({ both: true, lenient: true, trip: 4 })
    expect(qs).toBe('trip=4&lenient=1&both=1')
    expect(parseQueryParams(qs)).toEqual({ trip: 4, lenient: true, both: true })
    expect(serializeQueryParams({})).toBe('')
  })

  it('round-trips Travel Planner trips (B-17), clamped to 2–14 days', () => {
    expect(parseQueryParams('trip=5&lenient=1&both=1')).toEqual({ trip: 5, lenient: true, both: true })
    expect(serializeQueryParams({ trip: 5, lenient: true })).toBe('trip=5&lenient=1')
    expect(parseQueryParams('trip=1')).toEqual({})
    expect(parseQueryParams('trip=15')).toEqual({})
    expect(parseQueryParams('trip=2.5')).toEqual({})
    // Lenient means nothing without a trip; B-130: trip wins over old params.
    expect(parseQueryParams('lenient=1')).toEqual({})
    expect(parseQueryParams('trip=3&month=2027-01')).toEqual({ trip: 3 })
  })

  it('round-trips the When range (B-131); trip wins over a bare from/to', () => {
    expect(parseQueryParams('trip=3&from=2027-01-11&to=2027-01-30')).toEqual({ trip: 3, from: '2027-01-11', to: '2027-01-30' })
    expect(serializeQueryParams({ trip: 3, from: '2027-01-11', to: '2027-01-30' })).toBe('trip=3&from=2027-01-11&to=2027-01-30')
    // Backwards comes back in order; a half or broken range is dropped.
    expect(parseQueryParams('trip=3&from=2027-01-30&to=2027-01-11')).toEqual({ trip: 3, from: '2027-01-11', to: '2027-01-30' })
    expect(parseQueryParams('trip=3&from=2027-01-11')).toEqual({ trip: 3 })
    expect(parseQueryParams('trip=3&from=2027-02-30&to=2027-03-01')).toEqual({ trip: 3 })
    // A range wins over an old `ahead`.
    expect(parseQueryParams('trip=3&ahead=90&from=2027-01-11&to=2027-01-30')).toEqual({ trip: 3, from: '2027-01-11', to: '2027-01-30' })
    // Without trip, from/to is the old free-time search: the plain calendar.
    expect(parseQueryParams('from=2027-01-11&to=2027-01-30')).toEqual({})
  })

  it('still reads an old Getaway search length (B-52), only listed choices', () => {
    expect(parseQueryParams('trip=3&ahead=180')).toEqual({ trip: 3, ahead: 180 })
    expect(serializeQueryParams({ trip: 3, lenient: true, ahead: 180 })).toBe('trip=3&lenient=1&ahead=180')
    expect(parseQueryParams('trip=3&ahead=45')).toEqual({ trip: 3 })
    // Search ahead means nothing without a trip.
    expect(parseQueryParams('ahead=90')).toEqual({})
  })
})
