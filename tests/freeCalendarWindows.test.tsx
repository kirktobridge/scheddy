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
    expect(ps[0].style.borderWidth).toBe('1px')
  })

  // B-63: readable day numbers, one solid block, a clearly deeper pick.
  it('repeats each day number on top of the shade, styled like the cell', () => {
    const { container } = renderJan([{ start: '2027-01-07', end: '2027-01-09' }])
    const card = singleCard(container)
    const piece = card.querySelector<HTMLElement>('[data-window-piece]')!
    const nums = [...piece.querySelectorAll<HTMLElement>('[data-piece-day]')]
    expect(nums.map((n) => n.dataset.pieceDay)).toEqual(['2027-01-07', '2027-01-08', '2027-01-09'])
    expect(nums.map((n) => n.textContent)).toEqual(['7', '8', '9'])
    // The number is painted after (so above) the shade.
    const shade = piece.querySelector<HTMLElement>('[data-window-shade]')!
    expect(shade.compareDocumentPosition(nums[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // Same look as the cell's own number, in the cell's column.
    for (const n of nums) {
      // B-98: the cell's number sits in a row; the piece places its copy over it.
      const cellNum = card.querySelector<HTMLElement>(`[data-date="${n.dataset.pieceDay}"] [data-day-num]`)!
      expect(n.className.endsWith(cellNum.className)).toBe(true)
    }
    const col = (n: HTMLElement) => [...n.parentElement!.parentElement!.children].indexOf(n.parentElement!)
    expect(nums.map(col)).toEqual([0, 1, 2])
  })

  it('next-month days inside a window keep a full-strength number', () => {
    // Sun Jan 31 – Tue Feb 2 2027: Feb 1–2 are greyed spillover on the January card.
    const { container } = renderJan([{ start: '2027-01-31', end: '2027-02-02' }])
    const card = singleCard(container)
    const num = card.querySelector<HTMLElement>('[data-piece-day="2027-02-01"]')!
    expect(num.className).not.toMatch(/text-slate-300/)
    expect(num.className).toMatch(/font-semibold text-slate-800/)
    // The cell itself stays faded (B-64's legible faded look).
    expect(card.querySelector<HTMLElement>('[data-date="2027-02-01"] [data-day-num]')!.className).toMatch(/text-slate-500/)
  })

  it('draws each piece as one solid block: an opaque base under a translucent shade', () => {
    const { container } = renderJan([{ start: '2027-01-07', end: '2027-01-09' }])
    const piece = singleCard(container).querySelector<HTMLElement>('[data-window-piece]')!
    // B-108: the card token (white / slate-800, opaque in every finish).
    expect(piece.classList).toContain('bg-card')
  })

  it('makes the pick much deeper, with a 3 px outline in the strong theme colour', () => {
    const { container } = renderJan([
      { start: '2027-01-12', end: '2027-01-14' },
      { start: '2027-01-19', end: '2027-01-21', strong: true },
    ])
    const [other, pick] = [...singleCard(container).querySelectorAll<HTMLElement>('[data-window-piece]')]
    const alpha = (p: HTMLElement) => {
      const bg = p.querySelector<HTMLElement>('[data-window-shade]')!.style.backgroundColor
      const m = bg.match(/rgba?\(([^)]+)\)/)
      if (m) return Number(m[1].split(',')[3] ?? 1)
      return parseInt(bg.slice(7, 9), 16) / 255
    }
    expect(alpha(other)).toBeCloseTo(0.2, 1)
    expect(alpha(pick)).toBeGreaterThanOrEqual(0.55)
    expect(alpha(pick)).toBeLessThanOrEqual(0.6)
    // B-108: the strong outline is the theme's foreground token, the base the card token.
    expect(pick.classList).toContain('border-foreground')
    expect(pick.classList).toContain('bg-card')
    expect(other.className).not.toMatch(/border-foreground/)
    // The others' outline is faint: the window colour at half strength.
    expect(other.style.borderColor).not.toBe('')
    expect(pick.style.borderColor).toBe('')
  })

  it('tags each leave day "PTO", and only those (B-55)', () => {
    // Fri Jan 8 – Mon Jan 11 2027: Fri and Mon cost leave, the weekend doesn't.
    const { container } = renderJan([{ start: '2027-01-08', end: '2027-01-11', tags: { '2027-01-08': 'leave', '2027-01-11': 'leave' } }])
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

  it('tags each day with its kind: PTO, HOME, HOL, WKD on the kind hue (B-90)', () => {
    const tagsIn: Record<string, DayKind> = {
      '2027-01-08': 'leave', '2027-01-09': 'weekend', '2027-01-10': 'holiday', '2027-01-11': 'home',
    }
    const { container } = renderJan([{ start: '2027-01-08', end: '2027-01-11', strong: true, tags: tagsIn }])
    const card = singleCard(container)
    const tags = [...card.querySelectorAll<HTMLElement>('[data-tag]')]
    expect(tags.map((t) => [t.dataset.tagDay, t.textContent])).toEqual([
      ['2027-01-08', 'PTO'], ['2027-01-09', 'WKD'], ['2027-01-10', 'HOL'], ['2027-01-11', 'HOME'],
    ])
    for (const t of tags) for (const c of KIND_TAG[t.dataset.tag as DayKind].split(' ')) expect(t.classList).toContain(c)
    // Only the PTO tag carries data-pto; the B-51 kind shading is gone.
    expect([...card.querySelectorAll<HTMLElement>('[data-pto]')].map((t) => t.dataset.pto)).toEqual(['2027-01-08'])
    expect(card.querySelector('[data-kind], [data-focus]')).toBeNull()
    // Each tag sits in its own day's column of its piece: [Fri, Sat], then [Sun, Mon].
    const col = (t: HTMLElement) => [...t.parentElement!.parentElement!.children].indexOf(t.parentElement!)
    expect(tags.map(col)).toEqual([0, 1, 0, 1])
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

// B-83: the selected day's outline stays inside a Getaway window block.
describe('FreeCalendar selected day inside a window (B-83)', () => {
  const renderSel = (selected: string, windowBlocks: WindowBlock[]) =>
    render(
      <FreeCalendar
        days={[]}
        windows={DEFAULT_WINDOWS}
        busy={[]}
        now={new Date()}
        maxDate={new Date('2027-06-30T12:00:00')}
        dayStart="08:00"
        highlightPicks={false}
        selected={selected}
        onSelectDay={() => {}}
        selectedMonth={new Date('2027-01-01T00:00:00')}
        onSelectMonth={() => {}}
        windowBlocks={windowBlocks}
        windowColor="#fbbf24"
      />,
    )
  const singleCard = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-date]')!.parentElement!

  // B-111: no box at all on a selected day inside a window (picking a card
  // selects its first day, and a box there read as a stray highlight).
  const noBoxes = (card: HTMLElement) => {
    expect(card.querySelector('[data-window-piece] .ring-2')).toBeNull()
    expect(card.querySelector('[data-piece-selected]')).toBeNull()
  }

  it('draws no box on the selected first day of the picked window', () => {
    const { container } = renderSel('2027-01-07', [{ start: '2027-01-07', end: '2027-01-09', strong: true }])
    const card = singleCard(container)
    const cell = card.querySelector<HTMLElement>('[data-date="2027-01-07"]')!
    expect(cell.className).not.toContain('ring-offset-1')
    expect(cell.className).not.toContain('ring-2')
    noBoxes(card)
    // The picked window keeps its stronger outline.
    expect(card.querySelector<HTMLElement>('[data-window-piece]')!.dataset.strong).toBe('true')
  })

  it('draws no box on a selected middle day either', () => {
    const { container } = renderSel('2027-01-08', [{ start: '2027-01-07', end: '2027-01-09', strong: true }])
    const card = singleCard(container)
    expect(card.querySelector<HTMLElement>('[data-date="2027-01-08"]')!.className).not.toContain('ring-2')
    noBoxes(card)
  })

  it('draws no box inside a window that is not the picked one', () => {
    const { container } = renderSel('2027-01-08', [{ start: '2027-01-07', end: '2027-01-09' }])
    const card = singleCard(container)
    expect(card.querySelector<HTMLElement>('[data-date="2027-01-08"]')!.className).not.toContain('ring-offset-1')
    noBoxes(card)
  })

  it('keeps the usual ring outside a window', () => {
    const { container } = renderSel('2027-01-20', [{ start: '2027-01-07', end: '2027-01-09', strong: true }])
    const card = singleCard(container)
    expect(card.querySelector<HTMLElement>('[data-date="2027-01-20"]')!.className).toContain('ring-offset-1')
    expect(card.querySelector('[data-piece-selected]')).toBeNull()
  })
})
