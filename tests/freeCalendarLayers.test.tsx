// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { Dumbbell, Heart, Moon, Shield, Star } from 'lucide-react'
import FreeCalendar, { type DayShade, type OverlayLayer } from '../src/components/FreeCalendar'
import { busyOutsideWindow, DEFAULT_WINDOWS, type BusyInterval } from '../src/lib/availability'
import { contrastRatio } from '../src/lib/colorMix'

const JAN6 = '2027-01-06'
const at = (hm: string) => new Date(`${JAN6}T${hm}:00`)
const PINK = '#ec4899'

function renderJan(props: { layers?: OverlayLayer[]; busy?: BusyInterval[]; overlapBusy?: BusyInterval[]; highlightPicks?: boolean; shades?: DayShade[] }) {
  return render(
    <FreeCalendar
      days={[]}
      windows={DEFAULT_WINDOWS}
      busy={props.busy ?? []}
      now={new Date('2026-12-17T10:00:00')}
      maxDate={new Date('2027-06-30T12:00:00')}
      dayStart="08:00"
      highlightPicks={props.highlightPicks ?? false}
      onSelectDay={() => {}}
      selectedMonth={new Date('2027-01-01T00:00:00')}
      onSelectMonth={() => {}}
      layers={props.layers}
      overlapBusy={props.overlapBusy}
      overlapShadeColor={props.overlapBusy ? PINK : undefined}
      shades={props.shades}
      slotsForDate={(d) =>
        d === JAN6 ? [{ date: d, window: 'evening', freeFrom: at('17:00'), freeTo: at('22:00'), fullyFree: true, freeRatio: 1 }] : []
      }
    />,
  )
}
const cell = (c: HTMLElement, date: string) => c.querySelector<HTMLElement>(`[data-date="${date}"]`)!

// B-101: a layer that is on is drawn as its icon, never as a wash or ring.
describe('FreeCalendar layer icons (B-101)', () => {
  it('Top picks and Gym on, Gym on Jan 6 → a gray dumbbell and no wash', () => {
    const { container } = renderJan({
      highlightPicks: true,
      layers: [
        { key: 'picks', dates: new Set(['2027-01-09']), color: '#eab308', style: 'marker', icon: Star, label: 'Top pick' },
        { key: 'metric:gym', dates: new Set([JAN6]), color: '#71717a', style: 'tint', icon: Dumbbell, label: 'Gym' },
      ],
    })
    const day = cell(container, JAN6)
    const icon = day.querySelector<HTMLElement>('[data-day-icon="metric:gym"]')!
    expect(icon).not.toBeNull()
    expect(icon.style.color).toBe('rgb(113, 113, 122)')
    expect(day.querySelector('[data-ring]')).toBeNull()
    expect([...day.querySelectorAll<HTMLElement>('div')].some((d) => d.style.backgroundColor.startsWith('rgba(113'))).toBe(false)
    expect(day.querySelector('[data-day-icon="pick"]')).toBeNull()
  })

  it('shield, star, heart and moon → three icons and "+1"; the name lists all four', () => {
    const on = new Set([JAN6])
    const { container } = renderJan({
      layers: [
        { key: 'protect', dates: on, color: '#ef4444', style: 'marker', icon: Shield, label: 'Day to protect' },
        { key: 'picks', dates: on, color: '#eab308', style: 'marker', icon: Star, label: 'Top pick' },
        { key: 'date', dates: on, color: PINK, style: 'marker', icon: Heart, label: 'Date option' },
        { key: 'evenings', dates: on, color: '#8b5cf6', style: 'tint', icon: Moon, label: 'Unbooked evening' },
      ],
    })
    const day = cell(container, JAN6)
    expect([...day.querySelectorAll('[data-day-icon]')].map((e) => e.getAttribute('data-day-icon'))).toEqual(['protect', 'picks', 'date'])
    expect(day.querySelector('[data-day-more]')!.textContent).toBe('+1')
    expect(day.textContent).toContain('Day to protect, Top pick, Date option, Unbooked evening')
  })
})

// B-101: "Our overlap" shades only the shared hours, with the hours number readable on it.
describe('FreeCalendar overlap shading (B-101)', () => {
  it('free 5–10pm, partner 7–10pm → 7–10pm is pink, 5–7pm keeps the finish', () => {
    const { container } = renderJan({
      busy: [{ start: at('08:00'), end: at('17:00') }],
      overlapBusy: [{ start: at('08:00'), end: at('19:00') }],
    })
    const day = cell(container, JAN6)
    const free = day.querySelector<HTMLElement>('[data-free-block]')!
    const shade = [...day.querySelectorAll<HTMLElement>('[data-overlap]')]
    expect(shade).toHaveLength(1)
    // Day bar is 8am–10pm (14h): 5pm = 9/14, 7pm = 11/14.
    expect(parseFloat(free.style.top)).toBeCloseTo((9 / 14) * 100, 3)
    expect(parseFloat(shade[0].style.top)).toBeCloseTo((11 / 14) * 100, 3)
    expect(parseFloat(shade[0].style.top) + parseFloat(shade[0].style.height)).toBeCloseTo(100, 3)
  })

  it('the hours number on overlap shading reaches 4.5:1', () => {
    const { container } = renderJan({
      busy: [{ start: at('08:00'), end: at('17:00') }],
      overlapBusy: [{ start: at('08:00'), end: at('19:00') }],
    })
    const hours = cell(container, JAN6).querySelector<HTMLElement>('[data-free-hours]')!
    expect(hours.hasAttribute('data-on-overlap')).toBe(true)
    const hex = hours.style.color === 'rgb(0, 0, 0)' ? '#000000' : '#ffffff'
    expect(contrastRatio(hex, PINK)).toBeGreaterThanOrEqual(4.5)
  })

  it('overlap 5:30–6pm then busy 8–10pm → the hours number keeps the finish colours', () => {
    const { container } = renderJan({
      busy: [{ start: at('08:00'), end: at('17:00') }],
      overlapBusy: [
        { start: at('08:00'), end: at('17:30') },
        { start: at('18:00'), end: at('22:00') },
      ],
    })
    const day = cell(container, JAN6)
    expect(day.querySelectorAll('[data-overlap]')).toHaveLength(1)
    const hours = day.querySelector<HTMLElement>('[data-free-hours]')!
    expect(hours.hasAttribute('data-on-overlap')).toBe(false)
    expect(hours.style.color).toBe('')
  })

  it('without overlap the hours number keeps the finish colours', () => {
    const { container } = renderJan({ busy: [{ start: at('08:00'), end: at('17:00') }] })
    const hours = cell(container, JAN6).querySelector<HTMLElement>('[data-free-hours]')!
    expect(hours.hasAttribute('data-on-overlap')).toBe(false)
    expect(hours.style.color).toBe('')
  })
})

// B-114: Unbooked evenings and Free weekend days shade their free hours, like the overlap.
const VIOLET = '#8b5cf6'
const AMBER = '#fbbf24'
const eveningsShade: DayShade = { key: 'evenings', dates: new Set([JAN6]), color: VIOLET, window: 'evening', label: 'Unbooked evening' }
const weekendShade: DayShade = { key: 'weekend', dates: new Set([JAN6]), color: AMBER, label: 'Free weekend day' }

describe('busyOutsideWindow (B-114)', () => {
  it('leaves only the evening window free', () => {
    const out = busyOutsideWindow([{ start: at('18:00'), end: at('19:00') }], DEFAULT_WINDOWS, 'evening', JAN6)
    const free = (t: string) => !out.some((b) => b.start <= at(t) && at(t) < b.end)
    expect(free('16:30')).toBe(false)
    expect(free('17:30')).toBe(true)
    expect(free('18:30')).toBe(false)
    expect(free('21:30')).toBe(true)
    expect(free('22:30')).toBe(false)
  })
  it('an unknown window leaves busy as is', () => {
    const busy = [{ start: at('18:00'), end: at('19:00') }]
    expect(busyOutsideWindow(busy, DEFAULT_WINDOWS, 'nope', JAN6)).toBe(busy)
  })
})

describe('FreeCalendar free-hours shading (B-114)', () => {
  it('free noon–10pm, Unbooked evenings on → 5–10pm violet, earlier hours keep the finish, no moon', () => {
    const { container } = renderJan({ busy: [{ start: at('08:00'), end: at('12:00') }], shades: [eveningsShade] })
    const day = cell(container, JAN6)
    const shade = [...day.querySelectorAll<HTMLElement>('[data-shade="evenings"]')]
    expect(shade).toHaveLength(1)
    // Day bar is 8am–10pm (14h): 5pm = 9/14.
    expect(parseFloat(shade[0].style.top)).toBeCloseTo((9 / 14) * 100, 3)
    expect(parseFloat(shade[0].style.top) + parseFloat(shade[0].style.height)).toBeCloseTo(100, 3)
    expect(shade[0].style.backgroundColor).toBe('rgb(139, 92, 246)')
    expect(day.querySelector('[data-day-icon]')).toBeNull()
    expect(day.textContent).toMatch(/Unbooked evening/)
  })

  it('Free weekend days on → every free hour amber, and the day says so', () => {
    const { container } = renderJan({ busy: [{ start: at('12:00'), end: at('14:00') }], shades: [weekendShade] })
    const day = cell(container, JAN6)
    expect(day.querySelectorAll('[data-shade="weekend"]')).toHaveLength(2)
    expect(day.textContent).toMatch(/Free weekend day/)
  })

  it('all three on, both free 7–10pm → pink on top, violet under it, amber under both', () => {
    const { container } = renderJan({
      overlapBusy: [{ start: at('08:00'), end: at('19:00') }],
      shades: [weekendShade, eveningsShade],
    })
    const day = cell(container, JAN6)
    // Later in the DOM paints on top: amber, then violet, then pink.
    const order = [...day.querySelectorAll<HTMLElement>('[data-shade]')].map((d) => d.dataset.shade)
    expect(order).toEqual(['weekend', 'evenings', 'overlap'])
    const pink = day.querySelector<HTMLElement>('[data-shade="overlap"]')!
    expect(parseFloat(pink.style.top)).toBeCloseTo((11 / 14) * 100, 3)
    const hours = day.querySelector<HTMLElement>('[data-free-hours]')!
    expect(hours.dataset.onShade).toBe('overlap')
    expect(hours.hasAttribute('data-on-overlap')).toBe(true)
  })

  it.each([
    ['evenings', eveningsShade, VIOLET],
    ['weekend', weekendShade, AMBER],
  ] as const)('the hours number on %s shading reaches 4.5:1', (key, shade, color) => {
    const { container } = renderJan({ busy: [{ start: at('08:00'), end: at('17:00') }], shades: [shade] })
    const hours = cell(container, JAN6).querySelector<HTMLElement>('[data-free-hours]')!
    expect(hours.dataset.onShade).toBe(key)
    const hex = hours.style.color === 'rgb(0, 0, 0)' ? '#000000' : '#ffffff'
    expect(contrastRatio(hex, color)).toBeGreaterThanOrEqual(4.5)
  })
})
