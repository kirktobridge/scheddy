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
  it('parses each mode', () => {
    expect(parseQueryParams('preset=weekend')).toEqual({ preset: 'weekend' })
    expect(parseQueryParams('month=2027-01')).toEqual({ month: '2027-01' })
    expect(parseQueryParams('from=2026-12-20&to=2026-12-27')).toEqual({ from: '2026-12-20', to: '2026-12-27' })
  })

  it('keeps one mode, preset first', () => {
    expect(parseQueryParams('month=2027-01&preset=today&from=2026-12-20')).toEqual({ preset: 'today' })
    expect(parseQueryParams('from=2026-12-20&month=2027-01')).toEqual({ month: '2027-01' })
  })

  it('drops invalid values instead of failing', () => {
    expect(parseQueryParams('preset=someday')).toEqual({})
    expect(parseQueryParams('month=2027-13')).toEqual({})
    expect(parseQueryParams('from=tomorrow')).toEqual({})
    expect(parseQueryParams('both=yes')).toEqual({})
    expect(parseQueryParams('windows=,,')).toEqual({})
  })

  it('defaults a missing or bad "to" to "from"', () => {
    expect(parseQueryParams('from=2026-12-20')).toEqual({ from: '2026-12-20', to: '2026-12-20' })
    expect(parseQueryParams('from=2026-12-20&to=x')).toEqual({ from: '2026-12-20', to: '2026-12-20' })
  })

  it('parses windows and both', () => {
    expect(parseQueryParams('preset=today&windows=morning,evening&both=1')).toEqual({
      preset: 'today',
      windows: ['morning', 'evening'],
      both: true,
    })
  })

  it('serializes in a fixed order with readable commas, and round-trips', () => {
    const qs = serializeQueryParams({ both: true, windows: ['morning', 'evening'], month: '2027-01' })
    expect(qs).toBe('month=2027-01&windows=morning,evening&both=1')
    expect(parseQueryParams(qs)).toEqual({ month: '2027-01', windows: ['morning', 'evening'], both: true })
    expect(serializeQueryParams({})).toBe('')
  })

  it('round-trips getaway trips (B-17), clamped to 2–14 days', () => {
    expect(parseQueryParams('trip=5&lenient=1&both=1')).toEqual({ trip: 5, lenient: true, both: true })
    expect(serializeQueryParams({ trip: 5, lenient: true })).toBe('trip=5&lenient=1')
    expect(parseQueryParams('trip=1')).toEqual({})
    expect(parseQueryParams('trip=15')).toEqual({})
    expect(parseQueryParams('trip=2.5')).toEqual({})
    // Lenient means nothing without a trip; other modes win over trip.
    expect(parseQueryParams('lenient=1')).toEqual({})
    expect(parseQueryParams('trip=3&month=2027-01')).toEqual({ month: '2027-01' })
  })

  it('round-trips the Getaway search length (B-52), only listed choices', () => {
    expect(parseQueryParams('trip=3&ahead=180')).toEqual({ trip: 3, ahead: 180 })
    expect(serializeQueryParams({ trip: 3, lenient: true, ahead: 180 })).toBe('trip=3&lenient=1&ahead=180')
    expect(parseQueryParams('trip=3&ahead=45')).toEqual({ trip: 3 })
    // Search ahead means nothing without a trip.
    expect(parseQueryParams('ahead=90')).toEqual({})
  })
})
