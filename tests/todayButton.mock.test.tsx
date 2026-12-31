// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, addMonths, format } from 'date-fns'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'

const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
const cell = (d: string) => document.querySelector<HTMLButtonElement>(`[data-date="${d}"]`)
const viewedMonth = () => document.querySelector('h2.text-2xl.font-bold')?.textContent
const focusedDate = () => (document.activeElement as HTMLElement | null)?.getAttribute('data-date')

async function setup() {
  const user = userEvent.setup()
  renderMock(<FreePage />)
  expect(await screen.findByText(/Top picks/)).toBeTruthy()
  const today = ymd(new Date())
  await waitFor(() => expect(cell(today)).toBeTruthy(), { timeout: 3000 })
  return { user, today }
}

describe('Today button on the calendar (B-113)', () => {
  it('is a calendar icon with today\'s date in it, named "Back to today" (B-132)', async () => {
    await setup()
    const btn = screen.getByRole('button', { name: 'Back to today' })
    expect(btn.title).toBe('Back to today')
    expect(btn.querySelector('svg[data-icon="today"]')).toBeTruthy()
    // Pinned clock is Dec 17: the icon shows 17, no word "Today".
    expect(btn.textContent).toBe('17')
  })

  it('shows 31 on Dec 31 (B-132)', async () => {
    vi.setSystemTime(new Date('2026-12-31T10:00:00'))
    try {
      await setup()
      expect(screen.getByRole('button', { name: 'Back to today' }).textContent).toBe('31')
    } finally {
      // Re-arming fake timers in beforeEach doesn't reset the clock; put it back.
      vi.setSystemTime(new Date('2026-12-17T10:00:00'))
    }
  })

  it('stays in the corner after today is selected (B-132)', async () => {
    const { user, today } = await setup()
    await user.click(cell(today)!)
    await waitFor(() => expect(cell(today)!.className).toContain('ring-brand-500'))
    expect(screen.getByRole('button', { name: 'Back to today' })).toBeTruthy()
  })

  it('brings back this month, selects today and focuses it', async () => {
    const { user, today } = await setup()
    const t = new Date(`${today}T00:00:00`)
    const thisMonth = format(t, 'MMMM yyyy')

    // Pick another day, then page two months ahead.
    const other = ymd(addDays(t, 3))
    await user.click(cell(other)!)
    await user.click(screen.getByTitle('Next month'))
    await user.click(screen.getByTitle('Next month'))
    await waitFor(() => expect(viewedMonth()).toBe(format(addMonths(t, 2), 'MMMM yyyy')))

    await user.click(screen.getByRole('button', { name: 'Back to today' }))
    await waitFor(() => expect(viewedMonth()).toBe(thisMonth))
    await waitFor(() => expect(cell(today)!.className).toContain('ring-brand-500'))
    // The day card shows today.
    expect(screen.getByText(format(t, 'EEE, MMM d'))).toBeTruthy()
    // Keyboard focus is on today, and it is the roving tab stop.
    await waitFor(() => expect(focusedDate()).toBe(today))
    expect(cell(today)!.tabIndex).toBe(0)
  })

  it('does nothing harmful on the current month with today selected', async () => {
    const { user, today } = await setup()
    const thisMonth = viewedMonth()
    // Select today first, so the button runs on an already-current state.
    await user.click(cell(today)!)
    await waitFor(() => expect(cell(today)!.className).toContain('ring-brand-500'))
    await user.click(screen.getByRole('button', { name: 'Back to today' }))
    await user.click(screen.getByRole('button', { name: 'Back to today' }))
    expect(viewedMonth()).toBe(thisMonth)
    await waitFor(() => expect(cell(today)!.className).toContain('ring-brand-500'))
  })

  it('leaves a What if event on its own day', async () => {
    const { user, today } = await setup()
    const later = ymd(addDays(new Date(`${today}T00:00:00`), 5))
    await waitFor(() => expect(screen.getByText(/Your next moves/)).toBeTruthy(), { timeout: 3000 })
    const rail = screen.getByText(/Your next moves/).closest('div') as HTMLElement
    await user.click(within(rail).getByRole('button', { name: 'What if…' }))
    const card = screen.getByRole('region', { name: 'What if' })
    fireEvent.change(within(card).getByLabelText('What if date'), { target: { value: later } })
    const hatchedDay = () =>
      document.querySelector('[data-date] [data-layer="whatif-event"]')?.closest('[data-date]')?.getAttribute('data-date')
    await waitFor(() => expect(hatchedDay()).toBe(later))

    await user.click(screen.getByRole('button', { name: 'Back to today' }))
    await waitFor(() => expect(cell(today)!.className).toContain('ring-brand-500'))
    // The event stays where it was; only the selection moved.
    expect((within(card).getByLabelText('What if date') as HTMLInputElement).value).toBe(later)
    expect(hatchedDay()).toBe(later)
  })

  it('keeps the Travel Planner open', async () => {
    const { user, today } = await setup()
    await waitFor(() => expect(screen.getByText(/Your next moves/)).toBeTruthy(), { timeout: 3000 })
    await user.click(screen.getByRole('button', { name: 'Travel Planner' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Close Travel Planner' })).toBeTruthy())

    await user.click(screen.getByRole('button', { name: 'Back to today' }))
    await waitFor(() => expect(cell(today)!.className).toContain('ring-brand-500'))
    expect(screen.getByRole('button', { name: 'Close Travel Planner' })).toBeTruthy()
    expect(screen.queryByText(/Your next moves/)).toBeNull()
  })
})
