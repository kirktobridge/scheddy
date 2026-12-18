import { describe, expect, it } from 'vitest'
import { addDays, format } from 'date-fns'
import { atTime, DEFAULT_WINDOWS, type Slot } from '../src/lib/availability'
import {
  budgetPeriods,
  budgetPhrase,
  budgetUnits,
  evaluateBudget,
  headlineStatus,
  type Budget,
  type BudgetContext,
} from '../src/lib/budgets'

const windows = DEFAULT_WINDOWS
const d = (k: string) => new Date(k + 'T12:00:00')
const k = (base: string, n: number) => format(addDays(d(base), n), 'yyyy-MM-dd')

function slot(date: string, window: string): Slot {
  const day = new Date(date + 'T00:00:00')
  const w = windows[window]
  return {
    date,
    window,
    freeFrom: atTime(day, w.start),
    freeTo: atTime(day, w.end),
    fullyFree: true,
    freeRatio: 1,
  }
}

/** byDate from { date: [windows...] }. */
function map(spec: Record<string, string[]>): Map<string, Slot[]> {
  return new Map(Object.entries(spec).map(([date, ws]) => [date, ws.map((w) => slot(date, w))]))
}

const ALL = ['morning', 'afternoon', 'evening']
// Thursday 2026-12-17; its week runs Sun 12-13 … Sat 12-19.
const TODAY = '2026-12-17'

function ctx(byDate: Map<string, Slot[]>, over: Partial<BudgetContext> = {}): BudgetContext {
  return {
    byDate,
    blocked: new Set(),
    windows,
    rank: { isolationWindow: 3, favorWeekends: true },
    today: d(TODAY),
    horizonEnd: d('2027-02-28'),
    ...over,
  }
}

const evenings: Budget = { id: 'eve', name: 'Evenings', window: 'evening', min: 2, per: 'week' }

describe('budgetPeriods', () => {
  it('weeks start on Sunday, like the week picks', () => {
    const ps = budgetPeriods('week', d('2026-12-17'), d('2026-12-24'))
    expect(ps.map((p) => p.period)).toEqual(['2026-12-13', '2026-12-20'])
    expect(format(ps[0].end, 'yyyy-MM-dd')).toBe('2026-12-19')
  })

  it('months cover whole calendar months', () => {
    const ps = budgetPeriods('month', d('2026-12-17'), d('2027-01-02'))
    expect(ps.map((p) => p.period)).toEqual(['2026-12', '2027-01'])
    expect(format(ps[0].start, 'yyyy-MM-dd')).toBe('2026-12-01')
    expect(format(ps[1].end, 'yyyy-MM-dd')).toBe('2027-01-31')
  })
})

describe('budgetUnits', () => {
  it('window budgets count days with that window free', () => {
    const units = budgetUnits('evening', map({ '2026-12-17': ['evening'], '2026-12-18': ['morning'] }), windows)
    expect(units.map((u) => u.date)).toEqual(['2026-12-17'])
    expect(units[0].holds).toEqual([
      { start: atTime(d('2026-12-17'), '17:00').toISOString(), end: atTime(d('2026-12-17'), '22:00').toISOString() },
    ])
  })

  it('weekend-day needs every window free on a Saturday or Sunday', () => {
    const units = budgetUnits(
      'weekend-day',
      map({ '2026-12-18': ALL, '2026-12-19': ALL, '2026-12-20': ['morning', 'evening'] }),
      windows,
    )
    expect(units.map((u) => u.date)).toEqual(['2026-12-19'])
    // One hold spanning the day's free windows.
    expect(units[0].holds).toHaveLength(1)
  })

  it('clear-weekend needs both Saturday and Sunday, keyed by Saturday, with a hold each', () => {
    const units = budgetUnits(
      'clear-weekend',
      map({ '2026-12-19': ALL, '2026-12-20': ALL, '2026-12-26': ALL, '2026-12-27': ['evening'] }),
      windows,
    )
    expect(units.map((u) => u.date)).toEqual(['2026-12-19'])
    expect(units[0].holds).toHaveLength(2)
  })
})

describe('evaluateBudget', () => {
  const week = (byDate: Map<string, Slot[]>, b = evenings, over: Partial<BudgetContext> = {}) =>
    evaluateBudget(b, ctx(byDate, over), d(TODAY), d(TODAY))[0]

  it('ok with slack: the best `need` days are the candidates', () => {
    const s = week(map({ '2026-12-17': ['evening'], '2026-12-18': ['evening'], '2026-12-19': ['evening'] }))
    expect(s).toMatchObject({ period: '2026-12-13', need: 2, kept: 0, left: 3, have: 3, deficit: 0, state: 'ok' })
    expect(s.candidates).toHaveLength(2)
  })

  it('tight when exactly enough are left', () => {
    const s = week(map({ '2026-12-17': ['evening'], '2026-12-19': ['evening'] }))
    expect(s.state).toBe('tight')
    expect(s.candidates.map((c) => c.date)).toEqual(expect.arrayContaining(['2026-12-17', '2026-12-19']))
  })

  it('short with a deficit; every remaining day is a candidate', () => {
    const s = week(map({ '2026-12-18': ['evening'] }))
    expect(s).toMatchObject({ have: 1, deficit: 1, state: 'short' })
    expect(s.candidates.map((c) => c.date)).toEqual(['2026-12-18'])
  })

  it('short with nothing left has no candidates', () => {
    const s = week(map({}))
    expect(s).toMatchObject({ have: 0, deficit: 2, state: 'short', candidates: [] })
  })

  it('days before today count as kept; met when they cover the floor', () => {
    const s = week(map({ '2026-12-14': ['evening'], '2026-12-15': ['evening'], '2026-12-18': ['evening'] }))
    expect(s).toMatchObject({ kept: 2, left: 1, state: 'met', candidates: [] })
  })

  it('kept days lower how many candidates are needed', () => {
    const s = week(map({ '2026-12-14': ['evening'], '2026-12-18': ['evening'], '2026-12-19': ['evening'] }))
    expect(s).toMatchObject({ kept: 1, left: 2, state: 'ok' })
    expect(s.candidates).toHaveLength(1)
  })

  it('ranks candidates with the top-picks ranking: isolated days first', () => {
    // Fri is next to a blocked Sat; Wed 12-23 is clear on both sides.
    const byDate = map({ '2026-12-18': ['evening'], '2026-12-23': ['evening'] })
    const b: Budget = { ...evenings, min: 1, per: 'month' }
    const [s] = evaluateBudget(b, ctx(byDate, { blocked: new Set(['2026-12-19', '2026-12-17']) }), d(TODAY), d(TODAY))
    expect(s.candidates.map((c) => c.date)).toEqual(['2026-12-23'])
  })

  it('a period past the horizon that falls short is pending, not short', () => {
    const s = week(map({ '2026-12-17': ['evening'] }), evenings, { horizonEnd: d('2026-12-18') })
    expect(s).toMatchObject({ partial: true, state: 'pending' })
  })

  it('a partial period that already clears the floor is still ok', () => {
    const s = week(
      map({ '2026-12-17': ['evening'], '2026-12-18': ['evening'], '2026-12-19': ['evening'] }),
      evenings,
      { horizonEnd: d('2026-12-18') },
    )
    expect(s.state).toBe('ok')
  })

  it('a clear weekend on the month’s last Saturday needs the Sunday inside the horizon', () => {
    const b: Budget = { id: 'cw', name: 'Weekend', window: 'clear-weekend', min: 1, per: 'month' }
    // 2027-01-30 is the last Saturday of January; horizon stops on it.
    const [s] = evaluateBudget(b, ctx(map({}), { horizonEnd: d('2027-01-30') }), d('2027-01-05'), d('2027-01-05'))
    expect(s.partial).toBe(true)
  })

  it('evaluates every period across a range', () => {
    const byDate = new Map<string, Slot[]>()
    for (let i = 0; i < 21; i++) byDate.set(k(TODAY, i), [slot(k(TODAY, i), 'evening')])
    const out = evaluateBudget(evenings, ctx(byDate), d(TODAY), d(k(TODAY, 14)))
    expect(out.map((s) => s.period)).toEqual(['2026-12-13', '2026-12-20', '2026-12-27'])
  })

  it('output is JSON-friendly (round-trips unchanged)', () => {
    const s = week(map({ '2026-12-17': ['evening'] }))
    expect(JSON.parse(JSON.stringify(s))).toEqual(s)
  })
})

describe('headlineStatus', () => {
  it('leads with the soonest at-risk period that can still be protected, skipping ended ones', () => {
    // Week 12/13: nothing left (short, lost). Week 12/20: 3 free (ok).
    // Week 12/27: 1 left (short, protectable). Week 1/3: nothing (short, lost).
    const byDate = map({
      '2026-12-20': ['evening'], '2026-12-21': ['evening'], '2026-12-22': ['evening'],
      '2026-12-27': ['evening'],
    })
    const out = evaluateBudget(evenings, ctx(byDate), d('2026-12-06'), d('2027-01-09'))
    expect(headlineStatus(out, d(TODAY))?.period).toBe('2026-12-27')
    // A sooner tight week that can be protected comes first.
    byDate.set('2026-12-18', [slot('2026-12-18', 'evening')])
    byDate.set('2026-12-19', [slot('2026-12-19', 'evening')])
    const h2 = headlineStatus(evaluateBudget(evenings, ctx(byDate), d(TODAY), d('2027-01-09')), d(TODAY))
    expect(h2).toMatchObject({ period: '2026-12-13', state: 'tight' })
  })

  it('with nothing protectable, the soonest short period is still the news', () => {
    const out = evaluateBudget(evenings, ctx(map({})), d(TODAY), d('2027-01-09'))
    expect(headlineStatus(out, d(TODAY))).toMatchObject({ period: '2026-12-13', state: 'short', candidates: [] })
  })

  it('with nothing at risk, leads with the current period rather than a later one', () => {
    const byDate = map({ '2026-12-14': ['evening'], '2026-12-15': ['evening'] })
    for (let i = 3; i < 21; i++) byDate.set(k(TODAY, i), [slot(k(TODAY, i), 'evening')])
    const h = headlineStatus(evaluateBudget(evenings, ctx(byDate), d(TODAY), d('2027-01-02')), d(TODAY))
    expect(h).toMatchObject({ period: '2026-12-13', state: 'met' })
  })
})

describe('budgetPhrase', () => {
  it('spells the deficit out', () => {
    const s = evaluateBudget(evenings, ctx(map({ '2026-12-18': ['evening'] })), d(TODAY), d(TODAY))[0]
    expect(budgetPhrase(s, d(TODAY))).toEqual({ hero: '1', label: 'of 2 free evenings', detail: 'this week · 1 short' })
  })

  it('names next week and months', () => {
    const next = evaluateBudget(evenings, ctx(map({ '2026-12-21': ['evening'], '2026-12-22': ['evening'] })), d('2026-12-21'), d('2026-12-21'))[0]
    expect(budgetPhrase(next, d(TODAY)).detail).toBe('next week · no slack')
    const b: Budget = { id: 'wd', name: 'W', window: 'weekend-day', min: 1, per: 'month' }
    const m = evaluateBudget(b, ctx(map({ '2026-12-19': ALL, '2026-12-20': ALL })), d(TODAY), d(TODAY))[0]
    expect(budgetPhrase(m, d(TODAY))).toEqual({ hero: '2', label: 'of 1 free weekend day', detail: 'December · 1 to spare' })
  })
})
