// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { addDays, format } from 'date-fns'
import TripResults, { mathLines, reasonText, WindowStats } from '../src/components/TripResults'
import type { NearMiss, TripRun } from '../src/lib/trips'
import type { TripBalance } from '../src/lib/leaveBalance'

const span = (s: string, e: string) => ({ start: new Date(s), end: new Date(e) })

const misses: NearMiss[] = [
  {
    start: '2027-01-04', end: '2027-01-08', length: 5,
    blockers: [
      { date: '2027-01-09', kind: 'allDay', events: [{ title: 'Family visit' }] },
      {
        date: '2027-01-03', kind: 'busy',
        groups: [{ title: 'Work shift', spans: [span('2027-01-03T09:00', '2027-01-03T12:00'), span('2027-01-03T14:00', '2027-01-03T17:00')] }],
      },
    ],
    skipped: [{ date: '2027-01-06', titles: ['Trash day'] }],
  },
  { start: '2027-01-12', end: '2027-01-12', length: 1, blockers: [{ date: '2027-01-11', kind: 'busy', groups: [{ title: '', spans: [span('2027-01-11T09:00', '2027-01-11T17:00')] }] }], skipped: [] },
]

describe('TripResults empty state (B-29)', () => {
  afterEach(cleanup)
  it('formats blocker reasons', () => {
    expect(reasonText(misses[0].blockers[0])).toBe('Sat Jan 9: "Family visit" (all-day)')
    expect(reasonText(misses[0].blockers[1])).toBe('Sun Jan 3: "Work shift" 9:00–12:00 and 14:00–17:00')
    expect(reasonText(misses[1].blockers[0])).toBe('Mon Jan 11: busy 9:00–17:00')
  })

  it('"Both of us" blockers name whose event; full days read "all day" (B-75)', () => {
    expect(reasonText({
      date: '2027-01-09', kind: 'allDay',
      events: [{ title: 'Conference', owner: 'Robin' }, { title: 'Family visit', owner: 'Both' }],
    })).toBe('Sat Jan 9: Robin: "Conference", Both: "Family visit" (all-day)')
    expect(reasonText({
      date: '2027-01-02', kind: 'busy',
      groups: [
        { title: 'Work shift', owner: 'You', spans: [span('2027-01-02T09:00', '2027-01-02T12:00')] },
        { title: 'Work shift', owner: 'Robin', spans: [span('2027-01-02T08:00', '2027-01-02T22:00')], allDay: true },
      ],
    })).toBe('Sat Jan 2: You: "Work shift" 9:00–12:00; Robin: "Work shift" all day')
  })

  it('names the first three events on a busy day, then "+N more" (B-38)', () => {
    const groups = ['A', 'B', 'C', 'D', 'E'].map((title, i) => ({
      title, spans: [span(`2027-01-02T${10 + i}:00`, `2027-01-02T${10 + i}:30`)],
    }))
    expect(reasonText({ date: '2027-01-02', kind: 'busy', groups })).toBe(
      'Sat Jan 2: "A" 10:00–10:30; "B" 11:00–11:30; "C" 12:00–12:30 +2 more',
    )
  })

  it('names near misses, their blockers, and skipped repeats with the rule hint', () => {
    render(
      <TripResults runs={[]} misses={misses} days={7} bothOfUs={false} lenient={false} onPick={() => {}} onClear={() => {}} />,
    )
    expect(screen.getByText(/No 7 clear days in a row/)).toBeTruthy()
    const list = screen.getByRole('list', { name: 'Near misses' })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0].textContent).toContain('Jan 4 – Jan 8 clear (5 days)')
    expect(items[0].textContent).toContain('Sat Jan 9: "Family visit" (all-day)')
    expect(items[1].textContent).toContain('Only Jan 12 clear (1 day)')
    const rep = screen.getByLabelText('Repeating events not counted')
    expect(rep.textContent).toContain('Wed Jan 6: "Trash day"')
    // B-43: the long rule sentence became a short link to Settings → Metrics.
    expect(rep.textContent).not.toMatch(/Always block time/)
    // B-67: the link counts the events it means.
    const link = within(rep).getByRole('link', { name: 'Ignore… (1)' })
    expect(link.getAttribute('href')).toBe('#/settings/metrics')
  })

  it('shows no near-miss section without misses', () => {
    render(<TripResults runs={[]} days={7} bothOfUs={false} lenient onPick={() => {}} onClear={() => {}} />)
    expect(screen.queryByRole('list', { name: 'Near misses' })).toBeNull()
  })
})

describe('TripResults ignored repeats (B-37)', () => {
  afterEach(cleanup)
  const run: TripRun = {
    start: '2027-01-04', end: '2027-01-10', length: 7,
    best: {
      start: '2027-01-04', end: '2027-01-06', leaveDays: 2,
      days: [
        { date: '2027-01-04', kind: 'leave' },
        { date: '2027-01-05', kind: 'home' },
        { date: '2027-01-06', kind: 'leave' },
      ],
    },
    slack: 4,
  }

  it('a card has no "Show days" list; the calendar tags the days instead (B-90)', () => {
    render(<TripResults runs={[run]} days={3} bothOfUs={false} lenient={false} onPick={() => {}} onClear={() => {}} />)
    expect(screen.getByRole('button', { name: /^Mon, Jan 4 – .*\D2 days ?of PTO$/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Show days|Hide days/ })).toBeNull()
    expect(screen.queryByRole('list', { name: 'Trip days' })).toBeNull()
  })

  it('shows a short "Ignore… (2)" link, not the long note, when repeats were skipped (B-43, B-67)', () => {
    const skipped = new Map([
      ['2027-01-05', ['Trash day']],
      ['2027-01-08', ['Pay rent', 'Trash day']],
    ])
    const { container } = render(
      <TripResults runs={[run]} skipped={skipped} days={3} bothOfUs={false} lenient={false} onPick={() => {}} onClear={() => {}} />,
    )
    expect(container.textContent).not.toMatch(/Ignored:|Always block time/)
    const link = screen.getByRole('link', { name: 'Ignore… (2)' })
    expect(link.getAttribute('href')).toBe('#/settings/metrics')
    // The names stay one hover away.
    expect(link.getAttribute('title')).toContain('Trash day, Pay rent')
  })

  it('shows no ignore link when nothing was skipped', () => {
    render(<TripResults runs={[run]} skipped={new Map()} days={3} bothOfUs={false} lenient={false} onPick={() => {}} onClear={() => {}} />)
    expect(screen.queryByRole('link', { name: /^Ignore…/ })).toBeNull()
  })

  // B-67: only repeats inside trips that get a card, inside the dates searched.
  const runAt = (start: string, end: string, leaveDays: number): TripRun => ({
    start, end, length: 3, slack: 0,
    best: { start, end, leaveDays, days: [] },
  })
  // Eight cards a week apart (Feb 1–3, Feb 8–10, …, Mar 22–24) plus a ninth,
  // costlier run that only gets "+1 more".
  const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
  const listed = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(new Date('2027-02-01T12:00:00'), i * 7)
    return runAt(ymd(start), ymd(addDays(start, 2)), 1)
  })
  const hidden = runAt('2027-04-20', '2027-04-22', 3)

  it('names and counts only repeats inside the listed trips, not between or outside them', () => {
    const skipped = new Map([
      ['2027-02-02', ['Trash day']], // inside the first card
      ['2027-02-05', ['Pay rent']], // between cards
      ['2027-04-21', ['Book club']], // inside the ninth run: B-141 lists every trip
      ['2027-06-01', ['Out of office']], // past every trip
    ])
    render(
      <TripResults runs={[...listed, hidden]} skipped={skipped} days={3} bothOfUs={false} lenient={false} onPick={() => {}} onClear={() => {}} />,
    )
    expect(screen.queryByText(/^\+\d+ more$/)).toBeNull()
    const link = screen.getByRole('link', { name: 'Ignore… (2)' })
    expect(link.getAttribute('title')).toMatch(/Trash day/)
    expect(link.getAttribute('title')).toMatch(/Book club/)
    expect(link.getAttribute('title')).not.toMatch(/Pay rent|Out of office/)
  })

  it('hides the link when the only repeats sit in a closed month row (B-141)', () => {
    render(
      <TripResults runs={[...listed, hidden]} range={['2027-02-01', '2027-04-30']} skipped={new Map([['2027-04-21', ['Book club']]])} days={3} bothOfUs={false} lenient={false} onPick={() => {}} onClear={() => {}} />,
    )
    expect(screen.getByRole('region', { name: 'By month' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /^Ignore…/ })).toBeNull()
  })

  it('a month row opens its trips, turns the calendar, and closes again (B-141)', () => {
    const turned: string[] = []
    render(
      <TripResults runs={[...listed, hidden]} range={['2027-02-01', '2027-05-31']} days={3} bothOfUs={false} lenient={false} onPick={() => {}} onClear={() => {}} onMonth={(m) => turned.push(m)} />,
    )
    const byMonth = screen.getByRole('region', { name: 'By month' })
    const rows = within(byMonth).getAllByRole('button')
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringMatching(/^February.*4 trips$/),
      expect.stringMatching(/^March.*4 trips$/),
      expect.stringMatching(/^April.*1 trip$/),
      expect.stringMatching(/^May.*No trips$/),
    ])
    // Rows start closed; a month without trips is disabled.
    expect(screen.queryByRole('list', { name: /^Trips in / })).toBeNull()
    expect((rows[3] as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(rows[1])
    expect(rows[1].getAttribute('aria-expanded')).toBe('true')
    expect(turned).toEqual(['2027-03-01'])
    const march = screen.getByRole('list', { name: /^Trips in March/ })
    expect(within(march).getAllByRole('listitem')).toHaveLength(4)
    // Closing doesn't turn the calendar again.
    fireEvent.click(rows[1])
    expect(screen.queryByRole('list', { name: /^Trips in / })).toBeNull()
    expect(turned).toEqual(['2027-03-01'])
  })

  it('one month, or three trips or fewer, is a flat list (B-141)', () => {
    render(
      <TripResults runs={listed.slice(0, 3)} range={['2027-02-01', '2027-03-31']} days={3} bothOfUs={false} lenient={false} onPick={() => {}} onClear={() => {}} />,
    )
    expect(screen.getByRole('list', { name: 'Trip options' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'By month' })).toBeNull()
  })
})

/** No accrual, forfeits or planned leave inside the trip. */
const NONE = { accrued: 0, forfeited: 0, plannedOff: 0, losses: [] as TripBalance['losses'] }

/** A TripBalance in hours (B-49), 8-hour days: `costHours` follows `cost` (days). */
const B = (o: Omit<TripBalance, 'costHours' | 'hoursPerDay' | keyof typeof NONE> & Partial<TripBalance>): TripBalance => ({
  ...NONE, hoursPerDay: 8, costHours: o.cost * (o.hoursPerDay ?? 8), ...o,
})

describe('TripResults leave balance (B-42)', () => {
  afterEach(cleanup)
  const mk = (start: string, end: string): TripRun => ({
    start, end, length: 3, slack: 0,
    best: { start, end, leaveDays: 1, days: [] },
  })
  const a = mk('2027-01-04', '2027-01-06')
  const b = mk('2027-01-11', '2027-01-13')
  const c = mk('2027-01-18', '2027-01-20')

  it('shows before → after and lists trips that run short last', () => {
    const balances = new Map([
      [a.start, B({ before: 16, after: 4, cost: 1.5, shortBy: 12, lowest: -12 })],
      [b.start, B({ before: 68, after: 44, cost: 3, shortBy: 0, lowest: 44 })],
      [c.start, B({ before: 32, after: 24, cost: 1, shortBy: 0, lowest: 24 })],
    ])
    render(<TripResults runs={[a, b, c]} balances={balances} days={3} bothOfUs={false} lenient={false} onPick={() => {}} onClear={() => {}} />)
    const cards = cardsOf()
    expect(cards.map((el) => el.textContent!.match(/Balance (\S+) h → (-?[\d.]+) h/)!.slice(1).join('>'))).toEqual(['68>44', '32>24', '16>4'])
    expect(cards[2].textContent).toMatch(/Short by 12 h$/)
    expect(cards[0].textContent).not.toMatch(/Short by/)
  })
})

const cardsOf = () =>
  within(screen.getByRole('list', { name: 'Trip options' }))
    .getAllByRole('button')
    .filter((el) => !el.hasAttribute('aria-expanded'))

describe('TripResults stat block (B-44)', () => {
  afterEach(cleanup)
  const mk = (leaveDays: number): TripRun => ({
    start: '2027-01-04', end: '2027-01-06', length: 3, slack: 0,
    best: { start: '2027-01-04', end: '2027-01-06', leaveDays, days: [] },
  })
  const renderOne = (leaveDays: number, bal?: TripBalance) =>
    render(
      <TripResults runs={[mk(leaveDays)]} balances={bal && new Map([['2027-01-04', bal]])} days={3} bothOfUs={false} lenient={false} onPick={() => {}} onClear={() => {}} />,
    )

  it('puts cost and before → after in one block on the right', () => {
    const { container } = renderOne(3, B({ before: 68, after: 44, cost: 3, shortBy: 0, lowest: 44 }))
    const stat = container.querySelector('[data-stat]')!
    expect(stat.textContent).toBe(' 3 days of PTOBalance 68 h → 44 h')
    // B-108: the down arrow is a lucide icon, not a ▼ character.
    expect(stat.querySelector('svg[data-icon="pto-down"]')).not.toBeNull()
    // The date range keeps its own column; no separate balance line.
    expect(cardsOf()[0].textContent).toMatch(/^Mon, Jan 4 – Wed, Jan 6 3 days of PTO/)
  })

  // B-91: the visible cost says "PTO", not "days"; the screen-reader text keeps "N days of PTO".
  const visible = (el: Element) => {
    const copy = el.cloneNode(true) as Element
    copy.querySelectorAll('.sr-only').forEach((n) => n.remove())
    // The browser collapses the two spaces around the removed span into one.
    return copy.textContent!.replace(/\s+/g, ' ')
  }
  it.each([
    [2, '2 PTO', '2 days of PTO'],
    [1, '1 PTO', '1 day of PTO'],
  ])('shows a %i-day cost as "%s"', (n, shown, spoken) => {
    const { container } = renderOne(n)
    const stat = container.querySelector('[data-stat]')!
    expect(visible(stat).trim()).toBe(shown)
    expect(visible(stat)).not.toMatch(/days?/)
    expect(stat.textContent!.trim()).toBe(spoken)
  })

  it('says "No PTO" with no arrow, and shows the cost only without a balance', () => {
    const { container } = renderOne(0)
    expect(container.querySelector('[data-stat]')!.textContent).toBe('No PTO')
    fireEvent.mouseEnter(container.querySelector('[data-stat]')!)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('hovering or focusing the card shows the math', () => {
    const { container } = renderOne(3, B({ accrued: 4, before: 16, after: -4, cost: 3, shortBy: 28, lowest: -28 }))
    expect(screen.queryByRole('tooltip')).toBeNull()
    fireEvent.mouseEnter(container.querySelector('[data-stat]')!)
    const tip = screen.getByRole('tooltip')
    const lines = [...tip.querySelectorAll('div')].map((d) => d.textContent)
    expect(lines).toEqual(['Before the trip16', 'Trip, 3 days × 8 h−24', 'Accrued during the trip+4', 'After-4', 'Lowest later (planned PTO)-28'])
    expect(tip.textContent).toMatch(/In hours$/)
    expect(cardsOf()[0].getAttribute('aria-describedby')).toBe(tip.id)
    fireEvent.mouseLeave(container.querySelector('[data-stat]')!)
    expect(screen.queryByRole('tooltip')).toBeNull()
    fireEvent.focus(cardsOf()[0])
    expect(screen.getByRole('tooltip')).toBeTruthy()
    fireEvent.blur(cardsOf()[0])
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('clicking a Tab-focused card closes its math (B-84)', () => {
    renderOne(3, B({ before: 68, after: 44, cost: 3, shortBy: 0, lowest: 44 }))
    fireEvent.focus(cardsOf()[0])
    expect(screen.getByRole('tooltip')).toBeTruthy()
    // Already focused, so the click brings no new focus event.
    fireEvent.pointerDown(cardsOf()[0])
    fireEvent.click(cardsOf()[0])
    expect(screen.queryByRole('tooltip')).toBeNull()
    expect(cardsOf()[0].hasAttribute('aria-describedby')).toBe(false)
    // Tab away and back still opens it.
    fireEvent.blur(cardsOf()[0])
    fireEvent.focus(cardsOf()[0])
    expect(screen.getByRole('tooltip')).toBeTruthy()
  })

  it('names leave already planned inside the trip and planned time off during it', () => {
    // Inside planned time off: costs nothing more, but planned days still come off.
    expect(mathLines(3, B({ plannedOff: 2, before: 32, after: 16, cost: 1, shortBy: 0, lowest: 16 }))).toEqual([
      ['Before the trip', '32'],
      ['Trip, 1 day × 8 h (2 already planned as PTO)', '−8'],
      ['Planned PTO during the trip', '−8'],
      ['After', '16'],
    ])
  })

  it('names carry-over forfeited at Jan 1 separately from accrual', () => {
    // Review of #51: Dec 31 – Jan 2 with a 40-hour carry limit: 64 → 42, cost 2 days.
    expect(mathLines(2, B({ accrued: 10, forfeited: 16, before: 64, after: 42, cost: 2, shortBy: 0, lowest: 42 }))).toEqual([
      ['Before the trip', '64'],
      ['Trip, 2 days × 8 h', '−16'],
      ['Accrued during the trip', '+10'],
      ['Carry-over forfeited', '−16'],
      ['After', '42'],
    ])
  })

  it('says when carry-over was lost at New Year or expiry (B-70)', () => {
    // Same numbers as above, now with the cause named.
    const losses: TripBalance['losses'] = [
      { date: '2026-03-31', kind: 'expiry', hours: 4, during: false },
      { date: '2027-01-01', kind: 'newYear', hours: 16, limit: 40, during: true },
    ]
    expect(mathLines(2, B({ accrued: 10, forfeited: 16, before: 64, after: 42, cost: 2, shortBy: 0, lowest: 42, losses }))).toEqual([
      ['Before the trip', '64'],
      ['Includes −4 h lost when carry-over expired Mar 31', ''],
      ['Trip, 2 days × 8 h', '−16'],
      ['Accrued during the trip', '+10'],
      ['Lost at New Year (carry-over limit 40 h)', '−16'],
      ['After', '42'],
    ])
  })

  it('the calendar hover stats name carry-over losses too (B-70)', () => {
    const losses: TripBalance['losses'] = [{ date: '2027-01-01', kind: 'newYear', hours: 8, limit: 40, during: false }]
    const { container } = render(
      <WindowStats run={mk(3)} days={3} bal={B({ before: 40, after: 16, cost: 3, shortBy: 0, lowest: 16, losses })} />,
    )
    expect([...container.querySelectorAll('[data-carry-loss]')].map((p) => p.textContent)).toEqual([
      '−8 h lost at New Year (carry-over limit 40 h)',
    ])
    // The stat block's numbers are unchanged.
    expect(container.querySelector('[data-stat]')!.textContent).toContain('40 h → 16 h')
  })

  it('shows the conversion with a shorter workday (B-49)', () => {
    expect(mathLines(3, B({ before: 40, after: 22, cost: 3, hoursPerDay: 6, shortBy: 0, lowest: 22 }))[1]).toEqual(['Trip, 3 days × 6 h', '−18'])
  })

  it('never calls an unexplained change planned time off when none is planned', () => {
    expect(mathLines(1, B({ before: 32, after: 20, cost: 1, shortBy: 0, lowest: 20 }))).toContainEqual(['Other changes', '−4'])
  })
})
