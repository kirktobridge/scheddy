// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import TripResults, { reasonText } from '../src/components/TripResults'
import type { NearMiss, TripRun } from '../src/lib/trips'

const misses: NearMiss[] = [
  {
    start: '2027-01-04', end: '2027-01-08', length: 5,
    blockers: [
      { date: '2027-01-09', kind: 'allDay', titles: ['Family visit'] },
      { date: '2027-01-03', kind: 'busy', start: new Date('2027-01-03T09:00'), end: new Date('2027-01-03T17:00') },
    ],
    skipped: [{ date: '2027-01-06', titles: ['Trash day'] }],
  },
  { start: '2027-01-12', end: '2027-01-12', length: 1, blockers: [{ date: '2027-01-11', kind: 'busy', start: new Date('2027-01-11T09:00'), end: new Date('2027-01-11T17:00') }], skipped: [] },
]

describe('TripResults empty state (B-29)', () => {
  afterEach(cleanup)
  it('formats blocker reasons', () => {
    expect(reasonText(misses[0].blockers[0])).toBe('Sat Jan 9: "Family visit" (all-day)')
    expect(reasonText(misses[0].blockers[1])).toBe('Sun Jan 3: busy 9:00–17:00')
  })

  it('names near misses, their blockers, and skipped repeats with the rule hint', () => {
    render(
      <TripResults runs={[]} misses={misses} days={7} until={new Date('2027-02-10T12:00')} bothOfUs={false} lenient={false} onPick={() => {}} onClear={() => {}} />,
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
    expect(rep.textContent).toMatch(/Settings → Metrics with All-day matches set to “Always block time”/)
  })

  it('shows no near-miss section without misses', () => {
    render(<TripResults runs={[]} days={7} until={new Date('2027-02-10T12:00')} bothOfUs={false} lenient onPick={() => {}} onClear={() => {}} />)
    expect(screen.queryByRole('list', { name: 'Near misses' })).toBeNull()
  })
})

describe('TripResults ignored repeats (B-37)', () => {
  afterEach(cleanup)
  const run: TripRun = {
    start: '2027-01-04', end: '2027-01-10', length: 7,
    best: { start: '2027-01-04', end: '2027-01-06', leaveDays: 3 },
    slack: 4,
  }

  it('lists ignored repeating events under found trips, with the rule hint', () => {
    render(
      <TripResults runs={[run]} ignored={['Trash day', 'Pay rent']} days={3} until={new Date('2027-02-10T12:00')} bothOfUs={false} lenient={false} onPick={() => {}} onClear={() => {}} />,
    )
    const line = screen.getByLabelText('Ignored repeating events')
    expect(line.textContent).toContain('Ignored: Trash day, Pay rent.')
    expect(line.textContent).toMatch(/Settings → Metrics with All-day matches set to “Always block time”/)
  })

  it('shows no ignored line when nothing was skipped', () => {
    render(<TripResults runs={[run]} days={3} until={new Date('2027-02-10T12:00')} bothOfUs={false} lenient={false} onPick={() => {}} onClear={() => {}} />)
    expect(screen.queryByLabelText('Ignored repeating events')).toBeNull()
  })
})
