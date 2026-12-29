import { describe, expect, it } from 'vitest'
import { describeWhatIf, isValidHypothetical, simulateWhatIf, type WhatIfContext } from '../src/lib/whatIf'
import { computeRelationshipOverlays } from '../src/lib/relationship'
import { blockedDates, mergeIntervals, rankFreeDays, type BusyInterval, type Slot, type Windows } from '../src/lib/availability'
import { freeSlotsByDate } from '../src/lib/annotate'
import type { Budget } from '../src/lib/budgets'
import { DEFAULT_SETTINGS } from '../src/store/settings'

// Tests run with TZ=America/New_York (set in vite.config.ts).
const windows: Windows = {
  morning: { start: '08:00', end: '12:00' },
  afternoon: { start: '12:00', end: '17:00' },
  evening: { start: '17:00', end: '22:00' },
}
const t = (date: string, hm: string) => new Date(`${date}T${hm}:00`)
const block = (date: string, from: string, to: string): BusyInterval => ({ start: t(date, from), end: t(date, to) })

// July 2027: Thu 7/1 … Sat 7/3, Sun 7/4 … Sat 7/10. Every day is booked 08–22
// except Sat 7/3 and Sat 7/10 (wide open) and Wed 7/7 (evening free), all month.
const OPEN = new Set(['2027-07-03', '2027-07-10'])
function baseBusy(): BusyInterval[] {
  const out: BusyInterval[] = []
  for (let n = 1; n <= 31; n++) {
    const date = `2027-07-${String(n).padStart(2, '0')}`
    if (OPEN.has(date)) continue
    out.push(date === '2027-07-07' ? block(date, '08:00', '17:00') : block(date, '08:00', '22:00'))
  }
  return mergeIntervals(out)
}

function ctx(overrides: Partial<WhatIfContext> = {}): WhatIfContext {
  const busy = baseBusy()
  return {
    nonWorkBusy: busy,
    workBusy: [],
    combinedBusy: busy,
    windows,
    threshold: 0.75,
    now: t('2027-07-01', '06:00'),
    horizonStart: t('2027-07-01', '00:00'),
    horizonEnd: t('2027-07-14', '23:59'),
    dataEnd: t('2027-07-15', '23:59'),
    rank: { count: 2, isolationWindow: 3, favorWeekends: true },
    ...overrides,
  }
}

describe('simulateWhatIf', () => {
  it('an event over a top pick takes its windows, drops the pick and promotes the next day', () => {
    const diff = simulateWhatIf(ctx(), { title: 'BBQ', start: t('2027-07-03', '10:00'), end: t('2027-07-03', '20:00') })
    expect(diff.title).toBe('BBQ')
    expect(diff.dates).toEqual(['2027-07-03'])
    expect(diff.windowsLost.map((w) => w.window)).toEqual(['morning', 'afternoon', 'evening'])
    expect(diff.picksLost).toEqual(['2027-07-03'])
    expect(diff.picksGained).toEqual(['2027-07-07'])
    expect(diff.month).toMatchObject({
      key: '2027-07',
      current: true,
      complete: false,
      weekendDays: { before: 2, after: 1 },
      evenings: { before: 3, after: 2 },
    })
    expect(diff.together).toBeNull()
    expect(diff.noImpact).toBe(false)
    // JSON-friendly: survives a round trip unchanged.
    expect(JSON.parse(JSON.stringify(diff))).toEqual(diff)
  })

  it('an event inside already-booked time costs nothing', () => {
    const diff = simulateWhatIf(ctx(), { start: t('2027-07-05', '09:00'), end: t('2027-07-05', '10:00') })
    expect(diff.noImpact).toBe(true)
    expect(describeWhatIf(diff)).toEqual([expect.objectContaining({ tone: 'ok' })])
  })

  it('a short event trims a window that stays above the threshold', () => {
    const diff = simulateWhatIf(ctx(), { start: t('2027-07-07', '17:00'), end: t('2027-07-07', '18:00') })
    expect(diff.windowsLost).toEqual([])
    expect(diff.windowsTrimmed).toEqual([{ date: '2027-07-07', window: 'evening', beforeHours: 5, afterHours: 4 }])
    expect(diff.month.evenings).toEqual({ before: 3, after: 3 })
  })

  it('a longer event flips the window below the threshold', () => {
    const diff = simulateWhatIf(ctx(), { start: t('2027-07-07', '17:00'), end: t('2027-07-07', '19:00') })
    expect(diff.windowsLost).toEqual([{ date: '2027-07-07', window: 'evening', beforeHours: 5, afterHours: 0 }])
    expect(diff.month.evenings).toEqual({ before: 3, after: 2 })
  })

  it('knock-on: booking a neighbour drops a pick by shrinking its clear runway', () => {
    // Open fortnight bounded by booked 7/1 and 7/15; one pick. Sun 7/4 is the
    // earliest day with 3 clear days each side, so it wins until Mon 7/5 gets
    // booked — then Sat 7/10 is the best-isolated weekend day.
    const busy = [block('2027-07-01', '08:00', '22:00'), block('2027-07-15', '08:00', '22:00')]
    const c = ctx({ nonWorkBusy: busy, combinedBusy: busy, rank: { count: 1, isolationWindow: 3, favorWeekends: true } })
    const diff = simulateWhatIf(c, { start: t('2027-07-05', '09:00'), end: t('2027-07-05', '10:00') })
    // B-88: a pick lost on another day (Sun 7/4 → Sat 7/10) isn't reported,
    // nor is the promotion that replaces it.
    expect(diff.picksLost).toEqual([])
    expect(diff.picksGained).toEqual([])
    const lines = describeWhatIf(diff)
    expect(lines.map((l) => l.text).join('\n')).not.toMatch(/top picks/)
  })

  it('knock-on pick loss alone: the panel says it fits', () => {
    // Booked 7/1, 7/5 and 7/15, one pick (Sat 7/10). An early-morning event on
    // Thu 7/8, outside every window, costs no free time; it only shrinks the
    // pick's runway, so the pick moves — which no longer counts (B-88).
    const busy = [
      block('2027-07-01', '08:00', '22:00'),
      block('2027-07-05', '08:00', '22:00'),
      block('2027-07-15', '08:00', '22:00'),
    ]
    const c = ctx({ nonWorkBusy: busy, combinedBusy: busy, rank: { count: 1, isolationWindow: 3, favorWeekends: true } })
    const h = { start: t('2027-07-08', '06:00'), end: t('2027-07-08', '07:00') }
    // Guard: the raw ranking really does move the pick off another day.
    const pool = freeSlotsByDate(busy, [], windows, c.horizonStart, c.horizonEnd, { threshold: c.threshold, now: c.now })
    const top = (b: BusyInterval[]) => rankFreeDays([...pool.entries()], blockedDates(b), c.rank).map(([d]) => d)
    expect(top(busy)).not.toEqual(top([...busy, h]))
    expect(top(busy)).not.toContain('2027-07-08')
    const diff = simulateWhatIf(c, h)
    expect(diff.noImpact).toBe(true)
    expect(describeWhatIf(diff)).toEqual([expect.objectContaining({ key: 'ok', tone: 'ok' })])
  })

  it('relationship mode reports lost time together and lost date options', () => {
    const together: WhatIfContext['together'] = (combinedBusy, month) =>
      computeRelationshipOverlays(
        { combinedBusy, workBusy: [], jointBusy: [], partnerBusy: [], partnerWorkBusy: [], dateMatches: [], startMs: t('2027-07-01', '00:00').getTime(), lookahead: 14, month },
        { ...DEFAULT_SETTINGS, windows },
        'Sam',
      )
    const diff = simulateWhatIf(ctx({ together }), { start: t('2027-07-03', '08:00'), end: t('2027-07-03', '22:00') })
    expect(diff.together?.overlapLost).toContain('2027-07-03')
    expect(diff.together?.datesLost).toEqual(['2027-07-03'])
    const text = describeWhatIf(diff).map((l) => l.text)
    expect(text).toContain('Removes Sat 7/3 as a date option')
  })
})

describe('describeWhatIf', () => {
  it('phrases the cost, most direct first', () => {
    const diff = simulateWhatIf(ctx(), { start: t('2027-07-03', '10:00'), end: t('2027-07-03', '20:00') })
    expect(describeWhatIf(diff).map((l) => l.text)).toEqual([
      'Takes your free morning + afternoon + evening on Sat 7/3',
      'Knocks Sat 7/3 off your top picks',
      'Wed 7/7 moves up into your top picks',
      'Free weekend days left in July: 2 → 1',
      'Unbooked evenings left in July: 3 → 2',
    ])
  })

  it('says "last" when a complete month runs out', () => {
    const diff = simulateWhatIf(ctx({ dataEnd: t('2027-08-01', '00:00'), horizonEnd: t('2027-07-31', '23:59') }), {
      start: t('2027-07-03', '08:00'),
      end: t('2027-07-03', '22:00'),
    })
    // 7/10 is still free, so this is not the last weekend day…
    expect(describeWhatIf(diff).find((l) => l.key === 'weekend')?.text).toBe('Free weekend days left in July: 2 → 1')
    const diff2 = simulateWhatIf(
      ctx({ dataEnd: t('2027-08-01', '00:00'), nonWorkBusy: mergeIntervals([...baseBusy(), block('2027-07-10', '08:00', '22:00')]), combinedBusy: mergeIntervals([...baseBusy(), block('2027-07-10', '08:00', '22:00')]) }),
      { start: t('2027-07-03', '08:00'), end: t('2027-07-03', '22:00') },
    )
    // …but with 7/10 booked it is.
    expect(describeWhatIf(diff2).find((l) => l.key === 'weekend')?.text).toBe('Takes your last free weekend day left in July')
  })
})

describe('isValidHypothetical', () => {
  it('rejects empty or inverted ranges', () => {
    expect(isValidHypothetical({ start: t('2027-07-03', '10:00'), end: t('2027-07-03', '10:00') })).toBe(false)
    expect(isValidHypothetical({ start: t('2027-07-03', '11:00'), end: t('2027-07-03', '10:00') })).toBe(false)
    expect(isValidHypothetical({ start: new Date(NaN), end: t('2027-07-03', '10:00') })).toBe(false)
    expect(isValidHypothetical({ start: t('2027-07-03', '10:00'), end: t('2027-07-03', '11:00') })).toBe(true)
  })
})

describe('what-if budgets (B-15)', () => {
  const eve = (date: string): Slot => ({
    date,
    window: 'evening',
    freeFrom: t(date, '17:00'),
    freeTo: t(date, '22:00'),
    fullyFree: true,
    freeRatio: 1,
  })
  const budget = (over: Partial<Budget> = {}): Budget => ({ id: 'b', name: '', window: 'evening', min: 2, per: 'week', ...over })
  const withBudgets = (list: Budget[], past = new Map<string, Slot[]>()) => ctx({ budgets: { list, past } })
  const wedEvening = { title: 'Drinks', start: t('2027-07-07', '18:00'), end: t('2027-07-07', '21:00') }

  it('reports a budget the event pushes below its floor', () => {
    // Week of 7/4: free evenings on Wed 7/7 and Sat 7/10 — exactly 2.
    const diff = simulateWhatIf(withBudgets([budget({ name: 'Downtime' })]), wedEvening)
    expect(diff.budgets).toEqual([
      {
        budgetId: 'b',
        name: 'Downtime',
        target: 'evening',
        per: 'week',
        period: '2027-07-04',
        periodLabel: 'next week',
        need: 2,
        before: { have: 2, state: 'tight' },
        after: { have: 1, state: 'short' },
      },
    ])
    expect(describeWhatIf(diff).find((l) => l.key.startsWith('budget-'))).toEqual({
      key: 'budget-b-2027-07-04',
      icon: '🛡',
      text: 'Downtime (2 free evenings) falls short next week: 2 → 1 of 2',
      tone: 'loss',
    })
  })

  it('says when a budget loses its slack', () => {
    const diff = simulateWhatIf(withBudgets([budget({ min: 1 })]), wedEvening)
    expect(diff.budgets[0]).toMatchObject({ before: { have: 2, state: 'ok' }, after: { have: 1, state: 'tight' } })
    expect(describeWhatIf(diff).find((l) => l.key.startsWith('budget-'))?.text).toBe(
      'Your 1 free evening budget loses its slack next week: 2 → 1 of 1',
    )
  })

  it('stays quiet when the budget keeps room to spare', () => {
    // July has 3 free evenings in the horizon; a floor of 1 a month survives losing one.
    const diff = simulateWhatIf(withBudgets([budget({ min: 1, per: 'month' })]), wedEvening)
    expect(diff.budgets).toEqual([])
  })

  it('counts days already passed as kept, like the rail', () => {
    // Week of 6/27 (today is Thu 7/1): only Sat 7/3's evening is ahead.
    const sat = { start: t('2027-07-03', '18:00'), end: t('2027-07-03', '21:00') }
    const without = simulateWhatIf(withBudgets([budget()]), sat)
    expect(without.budgets[0]).toMatchObject({ before: { have: 1, state: 'short' }, after: { have: 0, state: 'short' } })
    const past = new Map([['2027-06-28', [eve('2027-06-28')]], ['2027-06-29', [eve('2027-06-29')]]])
    expect(simulateWhatIf(withBudgets([budget()], past), sat).budgets).toEqual([])
  })

  it('a Sunday event can break the clear weekend filed under the previous Saturday', () => {
    // Open the 7/10–7/11 weekend, then book Sunday morning.
    const busy = mergeIntervals(baseBusy().filter((b) => b.start.getDate() !== 11 || b.start.getMonth() !== 6))
    const c = ctx({ nonWorkBusy: busy, combinedBusy: busy, budgets: { list: [budget({ window: 'clear-weekend', min: 1 })], past: new Map() } })
    const diff = simulateWhatIf(c, { start: t('2027-07-11', '09:00'), end: t('2027-07-11', '11:00') })
    expect(diff.budgets).toMatchObject([{ period: '2027-07-04', before: { have: 1 }, after: { have: 0, state: 'short' } }])
  })

  it('without budgets the section is empty and the all-clear still holds', () => {
    const diff = simulateWhatIf(ctx(), { start: t('2027-07-05', '09:00'), end: t('2027-07-05', '10:00') })
    expect(diff.budgets).toEqual([])
  })
})
