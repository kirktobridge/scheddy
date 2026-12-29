// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'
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

/** Open the first idle-rail pick's day card. */
async function openPickDay(user: ReturnType<typeof userEvent.setup>) {
  await waitFor(() => expect(screen.getByText(/Your next moves/)).toBeTruthy(), { timeout: 3000 })
  const rail = screen.getByText(/Your next moves/).closest('div') as HTMLElement
  await user.click(within(rail).getAllByText(/h free$/)[0].closest('button')!)
  await waitFor(() => expect(screen.queryByText(/Your next moves/)).toBeNull())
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
    expect((screen.getByRole('combobox', { name: 'Hold calendar' }) as HTMLSelectElement).value).toBe('mock-personal')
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
    expect(await screen.findByText(/Held "Gym"/)).toBeTruthy()
    // B-87: the confirmation is good news, so it's green (not the grey accent).
    const banner = screen.getByText(/Held "Gym"/).closest('[data-booked-msg]')!
    expect(banner.className).toContain('text-green-800')
    expect(banner.className).not.toMatch(/emerald|rose/)
  })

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
