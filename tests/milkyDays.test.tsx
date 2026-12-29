// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { endOfDay } from 'date-fns'
import { ArrowUp, Heart } from 'lucide-react'
import FreeCalendar, { type OverlayLayer } from '../src/components/FreeCalendar'
import { DEFAULT_WINDOWS, findFreeSlots, type BusyInterval } from '../src/lib/availability'

// B-98: Milky free-time blocks under a row with the day number and its icons,
// and each upcoming day's free hours at the bottom of its block.
const DAY = '2027-01-05'
const at = (hm: string) => new Date(`${DAY}T${hm}:00`)
const span = (a: string, b: string): BusyInterval => ({ start: at(a), end: at(b) })

function renderDay(busy: BusyInterval[], extra: { layers?: OverlayLayer[]; days?: [string, []][] } = {}) {
  const slotsForDate = (date: string) => {
    const day = new Date(`${date}T00:00:00`)
    return findFreeSlots(busy, DEFAULT_WINDOWS, day, endOfDay(day), { threshold: 0, now: new Date() })
  }
  render(
    <FreeCalendar
      days={extra.days ?? []}
      windows={DEFAULT_WINDOWS}
      busy={busy}
      now={new Date()}
      maxDate={new Date('2027-03-31T12:00:00')}
      dayStart="08:00"
      highlightPicks
      onSelectDay={() => {}}
      slotsForDate={slotsForDate}
      layers={extra.layers}
      selectedMonth={new Date('2027-01-01T00:00:00')}
      onSelectMonth={() => {}}
    />,
  )
  const cell = document.querySelector<HTMLElement>(`[data-date="${DAY}"]`)!
  return {
    cell,
    blocks: [...cell.querySelectorAll<HTMLElement>('[data-free-block]')],
    hours: cell.querySelector('[data-free-hours]')?.textContent ?? null,
    hover: () => {
      fireEvent.pointerEnter(cell)
      return document.querySelector('[data-hover-preview]')?.textContent ?? ''
    },
  }
}

describe('Milky calendar days (B-98)', () => {
  afterEach(cleanup)

  it('work 9 to 5: a sliver at 8–9am, a block at 5–10pm, and 6h in the cell and on hover', () => {
    const d = renderDay([span('09:00', '17:00')])
    expect(d.blocks).toHaveLength(2)
    // 8am–10pm is 14 hours: 8–9 is the top 1/14, 5–10pm the bottom 5/14.
    expect(parseFloat(d.blocks[0].style.top)).toBeCloseTo(0)
    expect(parseFloat(d.blocks[0].style.height)).toBeCloseTo(100 / 14)
    expect(parseFloat(d.blocks[1].style.top)).toBeCloseTo((9 / 14) * 100)
    expect(d.hours).toBe('6h')
    expect(d.hover()).toContain('6h free')
  })

  it('free only 8–9:30am, 1–2:30pm and 6–7:30pm: three slivers and 4.5h', () => {
    const d = renderDay([span('09:30', '13:00'), span('14:30', '18:00'), span('19:30', '22:00')])
    expect(d.blocks).toHaveLength(3)
    expect(d.hours).toBe('4.5h')
    expect(d.hover()).toContain('4.5h free')
  })

  it('one event 10–11am: 12h, each part of the day counting its longest gap', () => {
    const d = renderDay([span('10:00', '11:00')])
    expect(d.blocks).toHaveLength(2)
    expect(d.hours).toBe('12h')
    expect(d.hover()).toContain('12h free')
  })

  it('fully booked: no block and no number', () => {
    const d = renderDay([span('08:00', '22:00')])
    expect(d.blocks).toHaveLength(0)
    expect(d.hours).toBeNull()
  })

  it('puts the number, the top-pick star and marker icons in a row above the block', () => {
    const d = renderDay([], {
      days: [[DAY, []]],
      layers: [{ key: 'dates', dates: new Set([DAY]), color: '#ec4899', style: 'marker', icon: Heart }],
    })
    const row = d.cell.querySelector<HTMLElement>('[data-day-num]')!.parentElement!
    expect([...row.querySelectorAll('[data-day-icon]')].map((i) => i.getAttribute('data-day-icon'))).toEqual(['pick', 'dates'])
    // The row comes before the fill, not on top of it.
    const fill = d.cell.querySelector('[data-day-fill]')!
    expect(row.compareDocumentPosition(fill) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(fill.contains(row)).toBe(false)
    // No large star in the middle of the day, and no emoji left.
    expect(d.cell.textContent).not.toMatch(/★|❤️|⬆️/)
  })

  it('shows at most three icons in the row', () => {
    const one = new Set([DAY])
    const d = renderDay([], {
      days: [[DAY, []]],
      layers: ['a', 'b', 'c'].map((key) => ({ key, dates: one, color: '#888888', style: 'marker' as const, icon: Heart })),
    })
    expect(d.cell.querySelectorAll('[data-day-icon]')).toHaveLength(3)
  })

  it('at 1280px a two-digit day with a pick, a date heart and a what-if arrow fits its row', () => {
    // jsdom has no layout, so add up the row from its Tailwind classes. At 1280px
    // the calendar column leaves a day cell ~65px wide: 55px inside its 1px border
    // and p-1 padding (the cell clips anything wider).
    const INNER_1280 = 65 - 2 - 8
    const two = '2027-01-29'
    const one = new Set([two])
    render(
      <FreeCalendar
        days={[[two, []]]}
        windows={DEFAULT_WINDOWS}
        busy={[]}
        now={new Date()}
        maxDate={new Date('2027-03-31T12:00:00')}
        dayStart="08:00"
        highlightPicks
        onSelectDay={() => {}}
        layers={[
          { key: 'dates', dates: one, color: '#ec4899', style: 'marker', icon: Heart },
          { key: 'whatif', dates: one, color: '#0ea5e9', style: 'marker', icon: ArrowUp },
        ]}
        selectedMonth={new Date('2027-01-01T00:00:00')}
        onSelectMonth={() => {}}
      />,
    )
    const cell = document.querySelector<HTMLElement>(`[data-date="${two}"]`)!
    const row = cell.querySelector<HTMLElement>('[data-day-row]')!
    const num = row.querySelector<HTMLElement>('[data-day-num]')!
    const icons = [...row.querySelectorAll<SVGElement>('[data-day-icon]')]
    expect(icons.map((i) => i.getAttribute('data-day-icon'))).toEqual(['pick', 'dates', 'whatif'])

    const px = (el: Element, re: RegExp, scale = 4) => {
      const m = (el.getAttribute('class') ?? '').match(re)
      expect(m, `${re} on ${el.getAttribute('class')}`).toBeTruthy()
      return m![1].endsWith('px') ? parseFloat(m![1]) : parseFloat(m![1]) * scale
    }
    const font = px(num, /text-\[(\d+px)\]/)
    const numW = num.textContent!.length * font * 0.6 + 2 * px(num, /\bpx-([\d.]+)\b/)
    const rowGap = px(row, /\bgap-([\d.]+)\b/)
    const iconGap = row.querySelector('[data-day-icons]')!.getAttribute('class')!.includes('gap-px') ? 1 : px(row.querySelector('[data-day-icons]')!, /\bgap-([\d.]+)\b/)
    const iconW = px(icons[0], /\bsize-([\d.]+)\b/)
    const total = numW + rowGap + icons.length * iconW + (icons.length - 1) * iconGap
    expect(total).toBeLessThanOrEqual(INNER_1280)
    // And if a cell is ever tighter, the icons shrink instead of the last being cut off.
    for (const i of icons) expect(i.getAttribute('class')).not.toMatch(/\bshrink-0\b/)
    for (const i of icons) expect(i.getAttribute('class')).toMatch(/\bmin-w-0\b/)
    expect(num.getAttribute('class')).toMatch(/\bshrink-0\b/)
  })

  it('without a tint the blocks are grey Milky; a tint feeds the block colour', () => {
    renderDay([])
    const grid = document.querySelector<HTMLElement>('[data-date="2027-01-05"]')!.parentElement!
    expect(grid.style.getPropertyValue('--milky-bg-light')).toContain('#f0f0f0')
    cleanup()
    render(
      <FreeCalendar
        days={[]}
        windows={DEFAULT_WINDOWS}
        busy={[]}
        now={new Date()}
        maxDate={new Date('2027-03-31T12:00:00')}
        dayStart="08:00"
        highlightPicks={false}
        onSelectDay={() => {}}
        selectedMonth={new Date('2027-01-01T00:00:00')}
        onSelectMonth={() => {}}
        freeTint="#3b82f6"
      />,
    )
    const tinted = document.querySelector<HTMLElement>('[data-date="2027-01-05"]')!.parentElement!
    expect(tinted.style.getPropertyValue('--milky-bg-light')).toContain('#3b82f6')
    expect(tinted.style.getPropertyValue('--milky-bg-dark')).toContain('#3b82f6')
  })
})
