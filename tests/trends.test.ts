import { describe, expect, it } from 'vitest'
import { metricSeries, trendOf, trendPhrase, yearReview } from '../src/lib/trends'
import { summarizeMonths } from '../src/lib/metrics'
import type { MonthlyRecord } from '../src/lib/snapshots'
import type { Windows } from '../src/lib/availability'
import type { GEvent } from '../src/api/calendar'

const rec = (month: string, perMetric: Record<string, number>, labels: Record<string, string> = {}): MonthlyRecord => ({
  v: 1,
  month,
  perMetric,
  labels,
  computedAt: 0,
  source: 'close',
})
const pts = (...values: (number | null)[]) => values.map((value, i) => ({ month: `2026-${String(i + 1).padStart(2, '0')}`, value }))

describe('metricSeries', () => {
  it('fills n months ending at endMonth with gaps as null', () => {
    const recs = [rec('2026-10', { evenings: 5 }), rec('2026-12', { evenings: 3 })]
    expect(metricSeries(recs, 'evenings', '2026-12', 4)).toEqual([
      { month: '2026-09', value: null },
      { month: '2026-10', value: 5 },
      { month: '2026-11', value: null },
      { month: '2026-12', value: 3 },
    ])
    expect(metricSeries(recs, 'rule:x', '2026-12', 1)).toEqual([{ month: '2026-12', value: null }])
  })
})

describe('trendOf', () => {
  it('compares the latest month to the trailing 3-month average', () => {
    const t = trendOf(pts(99, 10, 10, 10, 6))!
    expect(t.baseline).toBe(10)
    expect(t.delta).toBe(-4)
    expect(t.pct).toBeCloseTo(-0.4)
    expect(t.direction).toBe('down')
    expect(t.baselineMonths).toBe(3)
    expect(trendPhrase(t)).toBe('down 40% vs. 3-mo avg')
  })

  it('skips gaps rather than treating them as zero', () => {
    const t = trendOf(pts(4, null, 4, 8))!
    expect(t.baseline).toBe(4)
    expect(t.direction).toBe('up')
    expect(t.baselineMonths).toBe(2)
    expect(trendPhrase(t)).toBe('up 100% vs. 2-mo avg')
  })

  it('reads small moves as steady', () => {
    expect(trendOf(pts(20, 20, 20, 18))!.direction).toBe('flat') // −10%
    expect(trendOf(pts(2, 2, 2, 2.5))!.direction).toBe('flat') // under 1 absolute
    expect(trendPhrase(trendOf(pts(20, 20, 20, 18))!)).toBe('steady')
  })

  it('handles a zero baseline', () => {
    const t = trendOf(pts(0, 3))!
    expect(t.pct).toBeNull()
    expect(t.direction).toBe('up')
    expect(trendPhrase(t)).toBe('up from 0')
  })

  it('needs two recorded months', () => {
    expect(trendOf(pts(null, 5))).toBeNull()
    expect(trendOf([])).toBeNull()
  })
})

describe('yearReview', () => {
  const recs = [
    rec('2026-01', { evenings: 10, 'rule:old': 2 }, { 'rule:old': '🎾 Tennis' }),
    rec('2026-02', { evenings: 14 }),
    rec('2026-03', { evenings: 14 }),
    rec('2026-04', { evenings: 8 }),
  ]

  it('totals, best and worst (ties to the later month), trend', () => {
    const [ev] = yearReview(recs, '2026-04', [{ key: 'evenings', label: 'Unbooked evenings' }], 4)
    expect(ev.total).toBe(46)
    expect(ev.best).toEqual({ month: '2026-03', value: 14 })
    expect(ev.worst).toEqual({ month: '2026-04', value: 8 })
    expect(ev.trend?.direction).toBe('down')
  })

  it('keeps a deleted rule under its stored label, its emoji drawn as an icon (B-97)', () => {
    const out = yearReview(recs, '2026-04', [{ key: 'evenings', label: 'Unbooked evenings' }], 4)
    expect(out.map((m) => m.label)).toEqual(['Unbooked evenings', 'Tennis'])
    expect(out[1].icon).toBe('bike')
  })
})

describe('summarizeMonths', () => {
  const windows: Windows = {
    morning: { start: '08:00', end: '12:00' },
    afternoon: { start: '12:00', end: '17:00' },
    evening: { start: '17:00', end: '22:00' },
  }
  const timed = (id: string, summary: string, start: string, end: string): GEvent => ({
    id,
    summary,
    start: { dateTime: start },
    end: { dateTime: end },
  })

  it('counts whole months from one multi-month event list', () => {
    const events = [
      timed('a', 'Dinner date', '2026-02-03T18:00', '2026-02-03T22:00'), // Tue: books an evening
      timed('b', 'Busy Saturday', '2026-02-07T09:00', '2026-02-07T20:00'), // Sat: takes the weekend day
      timed('c', 'Date night', '2026-03-10T18:00', '2026-03-10T21:00'),
    ]
    const rules = [{ id: 'dn', name: 'Date nights', keyword: 'date', icon: '❤️', matchDescription: false }]
    const out = summarizeMonths(events, ['2026-02', '2026-03'], { rules, windows, threshold: 0.75 })
    const feb = out.get('2026-02')!
    // Feb 2026 has 28 evenings, 8 weekend days.
    expect(feb.perMetric.evenings).toBe(26)
    expect(feb.perMetric.weekend).toBe(7)
    expect(feb.perMetric['rule:dn']).toBe(1)
    expect(feb.labels['rule:dn']).toBe('Date nights')
    const mar = out.get('2026-03')!
    expect(mar.perMetric.evenings).toBe(30)
    expect(mar.perMetric['rule:dn']).toBe(1)
  })
})
