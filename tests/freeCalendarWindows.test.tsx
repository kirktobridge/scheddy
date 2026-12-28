// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import FreeCalendar, { type WindowBlock } from '../src/components/FreeCalendar'
import { DEFAULT_WINDOWS } from '../src/lib/availability'
import type { DayKind } from '../src/lib/leave'
import { KIND_TAG } from '../src/components/dayKinds'

// B-45: Getaway windows draw as one shaded, outlined block per week row.
describe('FreeCalendar window blocks (B-45)', () => {
  const renderJan = (windowBlocks: WindowBlock[]) =>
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
        windowBlocks={windowBlocks}
        windowColor="#fbbf24"
      />,
    )
  // The xl single-month card (the only grid with data-date cells).
  const singleCard = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-date]')!.parentElement!

  it('a Thu–Sun window is one piece per week row (weeks start Sunday)', () => {
    // Jan 7 2027 is a Thursday.
    const { container } = renderJan([{ start: '2027-01-07', end: '2027-01-10' }])
    const card = singleCard(container)
    const ps = [...card.querySelectorAll<HTMLElement>('[data-window-piece]')]
    // Thu–Sat on one row, Sun wraps to the next row.
    expect(ps.map((p) => p.dataset.windowPiece)).toEqual(['2027-01-07 2027-01-08 2027-01-09', '2027-01-10'])
    expect(ps[0].style.gridColumn).toBe('5 / span 3')
    expect(ps[1].style.gridColumn).toBe('1 / span 1')
    expect(ps[0].style.gridRow).toBe(String(Number(ps[1].style.gridRow) - 1))
  })

  it('draws the picked window stronger than the others', () => {
    const { container } = renderJan([
      { start: '2027-01-12', end: '2027-01-14' },
      { start: '2027-01-19', end: '2027-01-21', strong: true },
    ])
    const ps = [...singleCard(container).querySelectorAll<HTMLElement>('[data-window-piece]')]
    expect(ps).toHaveLength(2)
    expect(ps[0].dataset.strong).toBeUndefined()
    expect(ps[1].dataset.strong).toBe('true')
    expect(ps[1].style.borderWidth).toBe('3px')
    expect(ps[0].style.borderWidth).toBe('2px')
  })

  it('tags each leave day "PTO", and only those (B-55)', () => {
    // Fri Jan 8 – Mon Jan 11 2027: Fri and Mon cost leave, the weekend doesn't.
    const { container } = renderJan([{ start: '2027-01-08', end: '2027-01-11', pto: ['2027-01-08', '2027-01-11'] }])
    const card = singleCard(container)
    const tags = [...card.querySelectorAll<HTMLElement>('[data-pto]')]
    expect(tags.map((t) => t.dataset.pto)).toEqual(['2027-01-08', '2027-01-11'])
    for (const t of tags) expect(t.textContent).toBe('PTO')
    // B-58: the tag wears the PTO kind's colour, white on amber.
    for (const t of tags) for (const c of KIND_TAG.leave.split(' ')) expect(t.classList).toContain(c)
    for (const t of tags) expect(t.className).not.toMatch(/slate/)
    // Each tag sits in its own day's column of its piece: Fri of [Fri, Sat], Mon of [Sun, Mon].
    const col = (t: HTMLElement) => [...t.parentElement!.parentElement!.children].indexOf(t.parentElement!)
    expect(tags.map(col)).toEqual([0, 1])
  })

  it('keeps the PTO tags when the window is focused (B-55)', () => {
    const focusDays = new Map<string, DayKind>([
      ['2027-01-08', 'leave'], ['2027-01-09', 'weekend'], ['2027-01-10', 'weekend'], ['2027-01-11', 'home'],
    ])
    const { container } = render(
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
        windowBlocks={[{ start: '2027-01-08', end: '2027-01-11', pto: ['2027-01-08'] }]}
        windowColor="#fbbf24"
        focusDays={focusDays}
      />,
    )
    const card = singleCard(container)
    const tags = [...card.querySelectorAll<HTMLElement>('[data-focus] [data-pto]')]
    expect(tags.map((t) => t.dataset.pto)).toEqual(['2027-01-08'])
    expect(tags[0].closest<HTMLElement>('[data-kind]')!.dataset.day).toBe('2027-01-08')
  })

  it('places every day cell explicitly so pieces overlay them', () => {
    const { container } = renderJan([])
    const card = singleCard(container)
    // Jan 1 2027 is a Friday: grid row 2 (after the weekday header), column 6.
    const jan1 = card.querySelector<HTMLElement>('[data-date="2027-01-01"]')!
    expect(jan1.style.gridRow).toBe('2')
    expect(jan1.style.gridColumn).toBe('6')
    expect(card.querySelector('[data-window-piece]')).toBeNull()
  })
})
