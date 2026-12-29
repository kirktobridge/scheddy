// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import FreeCalendar, { type OverlayLayer } from '../src/components/FreeCalendar'
import { DEFAULT_WINDOWS } from '../src/lib/availability'
import { Heart } from 'lucide-react'

// B-33: a range spanning Jan 30 – Feb 3 with January on screen highlights the
// visible February days too. B-64: only that kind of answer carries over; the
// month's metric layers stay off greyed next-month days.
describe('FreeCalendar spillover days (B-33, B-64)', () => {
  afterEach(cleanup)
  const trip = new Set(['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02', '2027-02-03'])
  const renderJan = (extra: OverlayLayer[] = [], highlightPicks = false, days: [string, []][] = []) =>
    render(
      <FreeCalendar
        days={days}
        windows={DEFAULT_WINDOWS}
        busy={[]}
        now={new Date()}
        maxDate={new Date('2027-06-30T12:00:00')}
        dayStart="08:00"
        highlightPicks={highlightPicks}
        onSelectDay={() => {}}
        selectedMonth={new Date('2027-01-01T00:00:00')}
        onSelectMonth={() => {}}
        overlay={new Map([['2027-02-01', '#ff0000']])}
        layers={[{ key: 'query', dates: trip, color: '#10b981', style: 'ring', spillover: true }, ...extra]}
      />,
    )

  const ringed = (d: string) => !!document.querySelector(`[data-date="${d}"] [data-ring]`)

  it('rings every visible trip day, including February spillover', () => {
    renderJan()
    for (const d of trip) expect(ringed(d), d).toBe(true)
    expect(ringed('2027-01-29')).toBe(false)
    expect(ringed('2027-02-04')).toBe(false)
  })

  it('keeps the monthly metric overlay off spillover days', () => {
    renderJan()
    // Feb 1 is in the overlay and the trip: only the trip ring (one shadow) draws.
    const ring = document.querySelector<HTMLElement>('[data-date="2027-02-01"] [data-ring]')!
    expect(ring.style.boxShadow.split('inset').length - 1).toBe(1)
  })

  it('draws no metric layers (protect rings, tints, markers) on spillover days', () => {
    const both = new Set(['2027-01-28', '2027-02-04', '2027-02-05'])
    renderJan([
      { key: 'budget-days', dates: both, color: '#f43f5e', style: 'ring' },
      { key: 'not-working', dates: both, color: '#a855f7', style: 'tint' },
      { key: 'dates', dates: both, color: '#ec4899', style: 'marker', icon: Heart },
    ])
    const cell = (d: string) => document.querySelector<HTMLElement>(`[data-date="${d}"]`)!
    const divs = (d: string) => cell(d).querySelectorAll('div').length
    for (const d of ['2027-02-04', '2027-02-05']) {
      expect(cell(d).querySelector('[data-ring]'), d).toBeNull()
      expect(cell(d).querySelector('[data-day-icon="dates"]'), d).toBeNull()
    }
    // No tint either: Thu Feb 4 has as many layers as Thu Jan 21 (none).
    expect(divs('2027-02-04')).toBe(divs('2027-01-21'))
    // In-month days still carry them (tint + ring on top of the plain day).
    const jan28 = cell('2027-01-28')
    expect(jan28.querySelector('[data-ring]')).not.toBeNull()
    expect(jan28.querySelector('[data-day-icon="dates"]')).not.toBeNull()
    expect(divs('2027-01-28')).toBe(divs('2027-01-21') + 2)
  })

  it('draws no top-pick star on spillover days', () => {
    renderJan([], true, [
      ['2027-01-28', []],
      ['2027-02-04', []],
    ])
    expect(document.querySelector('[data-date="2027-01-28"] [data-day-icon="pick"]')).not.toBeNull()
    expect(document.querySelector('[data-date="2027-02-04"] [data-day-icon="pick"]')).toBeNull()
  })

  it('gives next-month day numbers a legible, still faded look', () => {
    renderJan()
    const num = document.querySelector<HTMLElement>('[data-date="2027-02-04"] [data-day-num]')!
    expect(num.textContent).toBe('4')
    // Not the old near-invisible slate-300 / dark slate-600.
    expect(num.className).not.toMatch(/text-slate-300|dark:text-slate-600/)
    for (const c of ['text-slate-500', 'dark:text-slate-400']) expect(num.classList).toContain(c)
    // Still quieter than an in-month day's number (B-81: weight, not low contrast).
    const janNum = document.querySelector<HTMLElement>('[data-date="2027-01-28"] [data-day-num]')!
    expect(janNum.classList).toContain('font-semibold')
    expect(num.classList).toContain('font-normal')
  })
})
