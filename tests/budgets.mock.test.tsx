// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import SettingsPage from '../src/pages/SettingsPage'
import { renderMock } from './helpers/mockApp'
import { pickOption } from './helpers/select'
import { getSettings } from '../src/store/settings'
import type { NewEvent } from '../src/api/calendar'

// Record every write that reaches the mock API (createEvent → mockCreateEvent).
const created = vi.hoisted(() => [] as { calendarId: string; event: NewEvent }[])
vi.mock('../src/api/mock', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../src/api/mock')>()
  return {
    ...mod,
    mockCreateEvent: (calendarId: string, event: NewEvent) => {
      created.push({ calendarId, event })
      return mod.mockCreateEvent(calendarId, event)
    },
  }
})

// The mock data is relative to today and budgets depend on the weekday, so pin
// the clock (Date only; timers stay real for Testing Library) to Thu 2026-12-17.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-17T10:00:00'))
  created.length = 0
})
afterEach(() => vi.useRealTimers())

async function rail() {
  await screen.findByText(/Top picks/)
  return screen.getByRole('heading', { name: 'Defense' }).parentElement as HTMLElement
}
const rowOf = (el: HTMLElement) => el.closest('.rounded-xl') as HTMLElement

describe('B-15 budgets on the defense rail (mock mode)', () => {
  it('shows a row per budget with its status in words', async () => {
    renderMock(<FreePage />)
    const r = await rail()
    const evenings = rowOf(await within(r).findByText('of 3 free evenings'))
    // "floor met" needs Sun–Wed, already past: proves the elapsed-days fetch counts them as kept.
    expect(within(evenings).getByText('Downtime · this week · floor met')).toBeTruthy()
    const weekend = rowOf(within(r).getByText('of 1 clear weekend'))
    expect(within(weekend).getByText('Weekend off · this week · no slack')).toBeTruthy()
    expect(within(weekend).getByRole('button', { name: 'Protect 12/19' })).toBeTruthy()
    // Rows without risk offer no write.
    expect(within(evenings).queryByRole('button')).toBeNull()
  })

  it('a short budget spells out the deficit', async () => {
    renderMock(<FreePage />, { budgets: [{ id: 'x', name: '', window: 'clear-weekend', min: 5, per: 'month' }] })
    const r = await rail()
    const row = rowOf(await within(r).findByText('of 5 clear weekends'))
    expect(within(row).getByText(/^December · \d short$/)).toBeTruthy()
  })

  it('choosing another day disarms Protect without writing', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    const r = await rail()
    await user.click(await within(r).findByRole('button', { name: 'Protect 12/19' }))
    expect(within(r).getByRole('button', { name: 'Confirm hold' })).toBeTruthy()
    await user.click(document.querySelector<HTMLElement>('[data-date="2026-12-22"]')!)
    expect(within(r).getByRole('button', { name: 'Protect 12/19' })).toBeTruthy()
    expect(created).toHaveLength(0)
  })

  it('marks the days to protect with a red shield and lists them as a layer', async () => {
    renderMock(<FreePage />)
    await rail()
    await userEvent.setup().click(screen.getByRole('tab', { name: 'Layers' }))
    const layer = await screen.findByRole('button', { name: /Days to protect/ })
    expect(within(layer).getByText('2')).toBeTruthy()
    const shields = document.querySelectorAll<SVGElement>('[data-day-icon="budget-days"]')
    expect(shields.length).toBeGreaterThan(0)
    expect(shields[0].getAttribute('style')).toMatch(/rgb\(239, 68, 68\)|#ef4444/i)
  })

  it('stays silent with no budgets', async () => {
    renderMock(<FreePage />, { budgets: [] })
    const r = await rail()
    expect(within(r).queryByText(/^of \d/)).toBeNull()
    expect(screen.queryByRole('button', { name: /Days to protect/ })).toBeNull()
  })

  // Last: the writes land in the shared mock dataset and would book the weekend for later tests.
  it('Protect arms, selects the day and only Confirm writes the holds', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    const r = await rail()
    await user.click(await within(r).findByRole('button', { name: 'Protect 12/19' }))
    expect(created).toHaveLength(0)
    const row = rowOf(within(r).getByText('of 1 clear weekend'))
    expect(within(row).getByText(/^the Dec 19 weekend · "Hold" on Personal \(mock\)$/)).toBeTruthy()
    expect(screen.getByText('Sat, Dec 19')).toBeTruthy()

    await user.click(within(row).getByRole('button', { name: 'Confirm hold' }))
    await waitFor(() => expect(created).toHaveLength(2))
    // Saturday and Sunday, each a whole-day hold, on the hold calendar with the hold title.
    expect(created.map((c) => c.calendarId)).toEqual(['mock-personal', 'mock-personal'])
    expect(created.map((c) => c.event.summary)).toEqual(['Hold', 'Hold'])
    expect(created.map((c) => new Date(c.event.start.dateTime).getDate())).toEqual([19, 20])
    expect(await screen.findByText(/Protected the Dec 19 weekend/)).toBeTruthy()
  })
})

describe('B-15 Settings → Budgets', () => {
  it('adds, edits and deletes a budget', async () => {
    const user = userEvent.setup()
    renderMock(<SettingsPage />, { budgets: [] })
    await user.click(screen.getAllByRole('button', { name: /Budgets/ }).at(-1)!)
    await user.click(screen.getAllByRole('button', { name: 'Add budget' }).at(-1)!)
    expect(getSettings().budgets).toEqual([expect.objectContaining({ window: 'evening', min: 2, per: 'week' })])

    const card = screen.getAllByTestId('budget').at(-1)!
    await user.type(within(card).getByRole('textbox', { name: 'Budget name' }), 'Quiet')
    await pickOption(user, within(card).getByRole('combobox', { name: 'Budget counts' }), 'clear-weekend')
    // A week holds one weekend, so the floor clamps to 1.
    expect(getSettings().budgets[0]).toMatchObject({ name: 'Quiet', window: 'clear-weekend', min: 1, per: 'week' })
    // B-106: week / month is a segmented choice; At least a stepper.
    await user.click(within(card).getByRole('button', { name: 'month' }))
    expect(getSettings().budgets[0].per).toBe('month')
    expect(within(card).getByText('At least 1 clear weekend a month')).toBeTruthy()
    await user.click(within(card).getByRole('button', { name: 'More' }))
    expect(getSettings().budgets[0].min).toBe(2)
    expect(within(card).getByTestId('budget-min').textContent).toBe('2')
    expect(within(card).getByRole('heading', { name: 'Quiet' })).toBeTruthy()

    await user.click(within(card).getByRole('button', { name: /Delete budget/ }))
    expect(getSettings().budgets).toEqual([])
  })

  it('flags a budget whose window was deleted', async () => {
    const user = userEvent.setup()
    renderMock(<SettingsPage />, { budgets: [{ id: 'g', name: '', window: 'lunch', min: 2, per: 'week' }] })
    await user.click(screen.getAllByRole('button', { name: /Budgets/ }).at(-1)!)
    expect(screen.getAllByText(/window no longer exists/).length).toBeGreaterThan(0)
  })
})
