// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, addMonths, format } from 'date-fns'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'

const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
/** Cells of the desktop single-month grid (the only one with roving tabindex). */
const cell = (d: string) => document.querySelector<HTMLButtonElement>(`[data-date="${d}"]`)
/** The desktop single-month card's heading (month names also label the mobile grid). */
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

describe('calendar keyboard navigation (B-13)', () => {
  it('puts exactly one cell — today — in the tab order', async () => {
    const { today } = await setup()
    const tabbable = [...document.querySelectorAll<HTMLElement>('[data-date]')].filter((el) => el.tabIndex === 0)
    expect(tabbable.map((el) => el.dataset.date)).toEqual([today])
  })

  it('arrows move focus by day/week and Enter selects the focused day', async () => {
    const { user, today } = await setup()
    cell(today)!.focus()
    const t = new Date(`${today}T00:00:00`)

    await user.keyboard('{ArrowRight}')
    await waitFor(() => expect(focusedDate()).toBe(ymd(addDays(t, 1))))
    await user.keyboard('{ArrowLeft}')
    await waitFor(() => expect(focusedDate()).toBe(today))
    await user.keyboard('{ArrowDown}')
    const week = ymd(addDays(t, 7))
    await waitFor(() => expect(focusedDate()).toBe(week))
    expect(cell(week)!.tabIndex).toBe(0)
    expect(cell(today)!.tabIndex).toBe(-1)

    await user.keyboard('{Enter}')
    await waitFor(() => expect(cell(week)!.className).toContain('ring-emerald-500'))
    // Selecting puts that day in the day card (B-102: next moves stays below it).
    expect(screen.getByText(format(addDays(t, 7), 'EEE, MMM d'))).toBeTruthy()
  })

  it('PageDown/PageUp page the month and keep focus on the matching day', async () => {
    const { user, today } = await setup()
    cell(today)!.focus()
    const t = new Date(`${today}T00:00:00`)

    await user.keyboard('{PageDown}')
    const next = ymd(addMonths(t, 1))
    await waitFor(() => expect(focusedDate()).toBe(next))
    expect(viewedMonth()).toBe(format(addMonths(t, 1), 'MMMM yyyy'))

    await user.keyboard('{PageUp}')
    await waitFor(() => expect(focusedDate()).toBe(today))

    // Before the current month is out of range: ignored, focus stays put.
    await user.keyboard('{PageUp}')
    expect(focusedDate()).toBe(today)
    expect(viewedMonth()).toBe(format(t, 'MMMM yyyy'))
  })
})
