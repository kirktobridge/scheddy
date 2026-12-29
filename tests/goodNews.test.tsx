// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import TripResults from '../src/components/TripResults'
import WhatIfCard, { type WhatIfDraft } from '../src/components/WhatIfCard'
import { GOOD_TEXT } from '../src/components/tones'
import type { TripRun } from '../src/lib/trips'
import type { TripBalance } from '../src/lib/leaveBalance'

// B-87: "Green for good news, grey for everything else." Which elements get
// the good-news class; tests/goodNewsColours.test.ts checks the colours.

describe('good news in the UI (B-87)', () => {
  afterEach(cleanup)
  const run = (leaveDays: number): TripRun => ({
    start: '2027-01-04', end: '2027-01-06', length: 3, slack: 0,
    best: { start: '2027-01-04', end: '2027-01-06', leaveDays, days: [] },
  })
  const bal = (b: Partial<TripBalance>): TripBalance =>
    ({
      before: 40, after: 40, accrued: 0, cost: 0, hoursPerDay: 8, costHours: 0, plannedOff: 0, forfeited: 0, shortBy: 0, lowest: 40, losses: [], ...b,
    }) as TripBalance
  const card = (leaveDays: number, b: TripBalance) =>
    render(
      <TripResults runs={[run(leaveDays)]} balances={new Map([['2027-01-04', b]])} days={3} bothOfUs={false} lenient={false} onPick={() => {}} onClear={() => {}} />,
    )
  const hasGood = (el: Element) => GOOD_TEXT.split(' ').every((c) => el.classList.contains(c))

  it('"No PTO" and a balance that holds are green', () => {
    card(0, bal({ before: 40, after: 44, accrued: 4, lowest: 44 }))
    expect(hasGood(screen.getByText('No PTO'))).toBe(true)
    expect(hasGood(screen.getByText('44 h'))).toBe(true)
  })

  it('a balance that drops stays amber, a shortfall rose', () => {
    card(2, bal({ before: 40, after: 24, cost: 2, costHours: 16, lowest: 24 }))
    const after = screen.getByText('24 h')
    expect(hasGood(after)).toBe(false)
    expect(after.className).toMatch(/amber/)
    cleanup()
    card(2, bal({ before: 8, after: -8, cost: 2, costHours: 16, shortBy: 8, lowest: -8 }))
    expect(screen.getByText('-8 h').className).toMatch(/rose/)
  })

  it('what-if "fits" line is green, losses are not', () => {
    const draft: WhatIfDraft = { title: 'Dinner', date: '2027-01-04', start: '10:00', end: '11:00' }
    render(
      <WhatIfCard
        draft={draft}
        onChange={() => {}}
        minDate="2026-12-17"
        maxDate="2027-03-01"
        lines={[
          { key: 'ok', icon: '✓', text: 'Fits.', tone: 'ok' },
          { key: 'x', icon: '−', text: 'Takes your free evening.', tone: 'loss' },
        ]}
        onClear={() => {}}
      />,
    )
    expect(hasGood(screen.getByText('Fits.').closest('li')!)).toBe(true)
    expect(hasGood(screen.getByText('Takes your free evening.').closest('li')!)).toBe(false)
  })
})
