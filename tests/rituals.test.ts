import { describe, expect, it } from 'vitest'
import { cadenceLabel, computeRhythm, quotaPeriod, validCadence, type IntervalRhythm, type QuotaRhythm } from '../src/lib/rituals'
import type { GEvent } from '../src/api/calendar'

// Clock pinned to Thu 2026-12-17 10:00 (tests/setup.ts); that week is Sun 12/13 – Sat 12/19.
const now = new Date('2026-12-17T10:00:00')
const ev = (id: string, dateTime: string, extra: Partial<GEvent> = {}): GEvent =>
  ({ id, summary: 'Gym', start: { dateTime }, end: { dateTime }, ...extra }) as GEvent

const weekly3 = { every: 1, unit: 'weeks' as const, count: 3 }

describe('validCadence', () => {
  it('accepts quota and interval shapes, rejects junk', () => {
    expect(validCadence(weekly3)).toBe(true)
    expect(validCadence({ every: 3, unit: 'weeks' })).toBe(true)
    expect(validCadence({ every: 0, unit: 'weeks' })).toBe(false)
    expect(validCadence({ every: 2, unit: 'months' })).toBe(false)
    expect(validCadence({ every: 1, unit: 'weeks', count: 1.5 })).toBe(false)
    expect(validCadence(null)).toBe(false)
  })
})

describe('cadenceLabel', () => {
  it('phrases both shapes', () => {
    expect(cadenceLabel(weekly3)).toBe('3× a week')
    expect(cadenceLabel({ every: 2, unit: 'weeks', count: 2 })).toBe('2× every 2 weeks')
    expect(cadenceLabel({ every: 3, unit: 'weeks' })).toBe('every 3 weeks')
    expect(cadenceLabel({ every: 1, unit: 'weeks' })).toBe('weekly')
  })
})

describe('quota rhythm ("3 times a week")', () => {
  it('counts done and planned within the Sunday-start week only', () => {
    const r = computeRhythm(
      weekly3,
      [
        ev('a', '2026-12-12T08:00:00'), // previous Saturday — other week
        ev('b', '2026-12-14T07:00:00'), // Mon — done
        ev('c', '2026-12-19T09:00:00'), // Sat — planned
        ev('d', '2026-12-20T09:00:00'), // next Sunday — other week
      ],
      now,
    ) as QuotaRhythm
    expect(r.kind).toBe('quota')
    expect([r.done, r.planned, r.open]).toEqual([1, 1, 1])
    expect([r.periodStart, r.periodEnd]).toEqual(['2026-12-13', '2026-12-19'])
    expect(r.daysLeft).toBe(3) // Thu, Fri, Sat
  })

  it('an event later today counts as planned, not done', () => {
    const r = computeRhythm(weekly3, [ev('a', '2026-12-17T18:00:00')], now) as QuotaRhythm
    expect([r.done, r.planned]).toEqual([0, 1])
  })

  it('suggests the best free day left in the week that has no session yet', () => {
    const r = computeRhythm(
      weekly3,
      [ev('a', '2026-12-18T07:00:00')],
      now,
      ['2026-12-12', '2026-12-18', '2026-12-21', '2026-12-19'],
    ) as QuotaRhythm
    expect(r.suggestion).toBe('2026-12-19')
  })

  it('no suggestion once the week is fully booked', () => {
    const r = computeRhythm(
      { every: 1, unit: 'weeks', count: 1 },
      [ev('a', '2026-12-18T07:00:00')],
      now,
      ['2026-12-19'],
    ) as QuotaRhythm
    expect(r.open).toBe(0)
    expect(r.suggestion).toBeNull()
  })

  it('ignores cancelled events', () => {
    const r = computeRhythm(weekly3, [ev('a', '2026-12-14T07:00:00', { status: 'cancelled' })], now) as QuotaRhythm
    expect(r.done).toBe(0)
  })

  it('multi-week periods are anchored, not sliding', () => {
    const a = quotaPeriod(new Date('2026-12-14T12:00:00'), 2)
    const b = quotaPeriod(new Date('2026-12-21T12:00:00'), 2)
    // Two consecutive weeks share a period, or the second starts the next one.
    const same = a.start.getTime() === b.start.getTime()
    const nextStarts = b.start.getTime() === a.end.getTime() + 24 * 3600 * 1000 || b.start > a.end
    expect(same || nextStarts).toBe(true)
    expect(a.start.getDay()).toBe(0)
    expect(Math.round((a.end.getTime() - a.start.getTime()) / 86400000)).toBe(13)
  })
})

describe('interval rhythm ("every 3 weeks")', () => {
  const every3w = { every: 3, unit: 'weeks' as const }

  it('due-in counts down from the last match', () => {
    const r = computeRhythm(every3w, [ev('a', '2026-12-07T19:00:00')], now) as IntervalRhythm
    expect(r.kind).toBe('interval')
    expect(r.last).toBe('2026-12-07')
    expect(r.daysSince).toBe(10)
    expect(r.dueIn).toBe(11)
    expect(r.overdue).toBe(false)
  })

  it('past due with nothing booked is overdue; booked is not', () => {
    const past = [ev('a', '2026-11-01T19:00:00')]
    expect((computeRhythm(every3w, past, now) as IntervalRhythm).overdue).toBe(true)
    const booked = computeRhythm(every3w, [...past, ev('b', '2026-12-20T19:00:00')], now) as IntervalRhythm
    expect(booked.overdue).toBe(false)
    expect(booked.next).toBe('2026-12-20')
    expect(booked.suggestion).toBeNull()
  })

  it('suggestion stays on or before the due date', () => {
    const r = computeRhythm({ every: 5, unit: 'days' }, [ev('a', '2026-12-15T19:00:00')], now, [
      '2026-12-25',
      '2026-12-19',
    ]) as IntervalRhythm
    expect(r.dueIn).toBe(3) // due Sun 12/20
    expect(r.suggestion).toBe('2026-12-19')
    const none = computeRhythm({ every: 5, unit: 'days' }, [ev('a', '2026-12-15T19:00:00')], now, ['2026-12-25'])
    expect((none as IntervalRhythm).suggestion).toBeNull()
  })

  it('with no history, suggests the soonest good day', () => {
    const r = computeRhythm(every3w, [], now, ['2026-12-22', '2026-12-18']) as IntervalRhythm
    expect(r.last).toBeNull()
    expect(r.overdue).toBe(false)
    expect(r.suggestion).toBe('2026-12-22')
  })
})

describe('no cadence', () => {
  it('returns null for an invalid cadence', () => {
    expect(computeRhythm({ every: 0, unit: 'days' }, [], now)).toBeNull()
  })
})
