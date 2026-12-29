// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, addMonths, format } from 'date-fns'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'

const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
const cell = (d: string) => document.querySelector<HTMLButtonElement>(`[data-date="${d}"]`)
const viewedMonth = () => document.querySelector('span.text-2xl.font-bold')?.textContent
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
  it('is shown with visible text "Today" and the name "Back to today"', async () => {
    await setup()
    const btn = screen.getByRole('button', { name: 'Back to today' })
    expect(btn.textContent).toBe('Today')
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
    await waitFor(() => expect(cell(today)!.className).toContain('ring-emerald-500'))
    // The day card shows today.
    expect(screen.getByText(format(t, 'EEE, MMM d'))).toBeTruthy()
    // Keyboard focus is on today, and it is the roving tab stop.
    await waitFor(() => expect(focusedDate()).toBe(today))
    expect(cell(today)!.tabIndex).toBe(0)
  })

  it('does nothing harmful on the current month with today selected', async () => {
    const { user, today } = await setup()
    const thisMonth = viewedMonth()
    await user.click(screen.getByRole('button', { name: 'Back to today' }))
    await user.click(screen.getByRole('button', { name: 'Back to today' }))
    expect(viewedMonth()).toBe(thisMonth)
    await waitFor(() => expect(cell(today)!.className).toContain('ring-emerald-500'))
  })
})
