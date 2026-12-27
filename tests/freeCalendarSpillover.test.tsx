// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import FreeCalendar from '../src/components/FreeCalendar'
import { DEFAULT_WINDOWS } from '../src/lib/availability'

// B-33: a trip spanning Jan 30 – Feb 3 with January on screen highlights the
// visible February days too (they used to drop every layer as "out of month").
describe('FreeCalendar spillover days (B-33)', () => {
  const trip = new Set(['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02', '2027-02-03'])
  const renderJan = () =>
    render(
      <FreeCalendar
        days={[]}
        windows={DEFAULT_WINDOWS}
        busy={[]}
        now={new Date()}
        maxDate={new Date('2027-06-30T12:00:00')}
        dayStart="08:00"
        highlightPicks={false}
        onSelectDay={() => {}}
        selectedMonth={new Date('2027-01-01T00:00:00')}
        onSelectMonth={() => {}}
        overlay={new Map([['2027-02-01', '#ff0000']])}
        layers={[{ key: 'query', dates: trip, color: '#10b981', style: 'ring' }]}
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
})
