// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import FreeCalendar, { type OverlayLayer } from '../src/components/FreeCalendar'
import { DEFAULT_WINDOWS } from '../src/lib/availability'

// B-82: the what-if day's grey hatch is not washed pink by the red strike.
describe('FreeCalendar what-if ghost layers (B-82)', () => {
  const layers: OverlayLayer[] = [
    { key: 'whatif-event', dates: new Set(['2027-01-12']), color: '#737373', style: 'hatch' },
    { key: 'whatif-lost', dates: new Set(['2027-01-12', '2027-01-16']), color: '#f43f5e', style: 'strike' },
  ]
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
        layers={layers}
      />,
    )
  const cell = (c: HTMLElement, date: string) => c.querySelector<HTMLElement>(`[data-date="${date}"]`)!

  it('the hatched day shows its hatch and no strike', () => {
    const { container } = renderJan()
    const day = cell(container, '2027-01-12')
    expect(day.querySelector('[data-layer="whatif-event"]')).not.toBeNull()
    expect(day.querySelector('[data-layer="whatif-lost"]')).toBeNull()
  })

  it('other days that lose time keep the strike', () => {
    const { container } = renderJan()
    const day = cell(container, '2027-01-16')
    expect(day.querySelector('[data-layer="whatif-lost"]')).not.toBeNull()
    expect(day.querySelector('[data-layer="whatif-event"]')).toBeNull()
  })
})
