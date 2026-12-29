// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'
import type { NewEvent } from '../src/api/calendar'

// Record every write that reaches the mock API (createEvent → mockCreateEvent).
const created = vi.hoisted(() => [] as { calendarId: string; event: NewEvent }[])
const failNext = vi.hoisted(() => ({ on: false }))
vi.mock('../src/api/mock', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../src/api/mock')>()
  return {
    ...mod,
    mockCreateEvent: (calendarId: string, event: NewEvent) => {
      if (failNext.on) {
        failNext.on = false
        return Promise.reject(new Error('Google said no'))
      }
      created.push({ calendarId, event })
      return mod.mockCreateEvent(calendarId, event)
    },
  }
})

/** Open the first idle-rail pick's day card. */
async function openPickDay(user: ReturnType<typeof userEvent.setup>) {
  await waitFor(() => expect(screen.getByText(/Your next moves/)).toBeTruthy(), { timeout: 3000 })
  const rail = screen.getByText(/Your next moves/).closest('div') as HTMLElement
  await user.click(within(rail).getAllByText(/h free$/)[0].closest('button')!)
  // B-102: the card sits above next moves, which stays.
  await waitFor(() => expect(screen.getAllByRole('button', { name: /^Hold (morning|afternoon|evening)$/ }).length).toBeGreaterThan(0))
}

describe('B-07 quick-block (mock mode, desktop)', () => {
  it('Hold on a slot writes an event over that slot with the edited title', async () => {
    created.length = 0
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await openPickDay(user)

    await user.click(screen.getAllByRole('button', { name: /^Hold (morning|afternoon|evening)$/ })[0])

    // Inline form, pre-filled from settings: default title, first blocking calendar.
    const title = screen.getByRole('textbox', { name: 'Hold title' }) as HTMLInputElement
    expect(title.value).toBe('Hold')
    expect(screen.getByRole('combobox', { name: 'Hold calendar' }).getAttribute('data-value')).toBe('mock-personal')
    await user.clear(title)
    await user.type(title, 'Gym')

    await user.click(screen.getByRole('button', { name: 'Hold' }))

    await waitFor(() => expect(created).toHaveLength(1))
    const { calendarId, event } = created[0]
    expect(calendarId).toBe('mock-personal')
    expect(event.summary).toBe('Gym')
    const start = new Date(event.start.dateTime)
    const end = new Date(event.end.dateTime)
    expect(end.getTime() - start.getTime()).toBeGreaterThanOrEqual(30 * 60 * 1000)
    // Whole quarter hours (snapped to the planner grid).
    expect(start.getMinutes() % 15).toBe(0)
    // B-96: a Sonner toast names the part of day, with the title, day and times.
    const toast = (await screen.findByText(/^(Morning|Afternoon|Evening) held$/)).closest('[data-sonner-toast]')!
    expect(toast.textContent).toMatch(/"Gym" · \w{3} \d+\/\d+, \d+:\d\d(?: [AP]M)?–\d+:\d\d [AP]M/)
    expect(toast.getAttribute('data-type')).toBe('success')
    // It can be closed.
    await user.click(within(toast as HTMLElement).getByRole('button', { name: /close/i }))
    await waitFor(() => expect(screen.queryByText(/^(Morning|Afternoon|Evening) held$/)).toBeNull())
  })

  it('a failed hold shows an error message that stays until closed (B-96)', async () => {
    created.length = 0
    failNext.on = true
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await openPickDay(user)
    await user.click(screen.getAllByRole('button', { name: /^Hold (morning|afternoon|evening)$/ })[0])
    await user.click(screen.getByRole('button', { name: 'Hold' }))

    const toast = (await screen.findByText('Google said no')).closest('[data-sonner-toast]') as HTMLElement
    expect(toast.getAttribute('data-type')).toBe('error')
    expect(created).toHaveLength(0)
    // Still there well after a normal toast would have faded.
    await new Promise((r) => setTimeout(r, 4500))
    expect(screen.getByText('Google said no')).toBeTruthy()
    await user.click(within(toast).getByRole('button', { name: /close/i }))
    await waitFor(() => expect(screen.queryByText('Google said no')).toBeNull())
  }, 15000)

  it('Cancel closes the hold form without writing', async () => {
    created.length = 0
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await openPickDay(user)

    await user.click(screen.getAllByRole('button', { name: /^Hold (morning|afternoon|evening)$/ })[0])
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('textbox', { name: 'Hold title' })).toBeNull()
    expect(created).toHaveLength(0)
  })

  it('works in solo mode (no relationship mode needed)', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />, { relationshipMode: false })
    await openPickDay(user)
    expect(screen.queryByRole('button', { name: 'Plan date' })).toBeNull()
    expect(screen.getAllByRole('button', { name: /^Hold (morning|afternoon|evening)$/ }).length).toBeGreaterThan(0)
  })
})
