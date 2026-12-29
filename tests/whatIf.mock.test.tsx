// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'
import type { NewEvent } from '../src/api/calendar'

// A what-if must never write: count every createEvent that reaches the mock API.
const created = vi.hoisted(() => [] as NewEvent[])
vi.mock('../src/api/mock', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../src/api/mock')>()
  return {
    ...mod,
    mockCreateEvent: (calendarId: string, event: NewEvent) => {
      created.push(event)
      return mod.mockCreateEvent(calendarId, event)
    },
  }
})

const rail = () => screen.getByText(/Your next moves/).closest('div') as HTMLElement
// Desktop grid only (the frozen multi-month grid is in the DOM too, CSS-hidden).
const layer = (key: string) => document.querySelectorAll(`[data-date] [data-layer="${key}"]`)

async function openFromRail(user: ReturnType<typeof userEvent.setup>) {
  await waitFor(() => expect(screen.getByText(/Your next moves/)).toBeTruthy(), { timeout: 3000 })
  await user.click(within(rail()).getByRole('button', { name: 'What if…' }))
  return screen.getByRole('region', { name: 'What if' })
}

describe('B-22 what-if (mock mode, desktop)', () => {
  it('previews a tentative event on the first top pick and clears back exactly', async () => {
    created.length = 0
    const user = userEvent.setup()
    renderMock(<FreePage />)
    const card = await openFromRail(user)

    // Prefilled on the soonest pick, inside its longest free stretch: it costs that window.
    const costs = await within(card).findByRole('list', { name: 'What it costs' })
    const text = costs.textContent ?? ''
    expect(text).toMatch(/Takes your free|Trims your/)

    // Ghost mode: the day is hatched and the cost is struck on the canvas.
    expect(layer('whatif-event').length).toBe(1)
    // B-82: the hatched day itself carries no red strike (it would turn the grey
    // stripes pink); the cost still shows in the panel.
    const hatchedCell = layer('whatif-event')[0].closest('[data-date]') as HTMLElement
    expect(hatchedCell.querySelector('[data-layer="whatif-lost"]')).toBeNull()
    // B-76: the hatch is neutral grey (#737373), not blue-tinted slate (#64748b).
    const hatch = (layer('whatif-event')[0] as HTMLElement).style.backgroundImage
    expect(hatch).toMatch(/#73737399|rgba\(115, 115, 115/)
    expect(hatch).not.toMatch(/64748b|100, 116, 139/)

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region', { name: 'What if' })).toBeNull()
    expect(layer('whatif-event').length).toBe(0)
    expect(layer('whatif-lost').length).toBe(0)
    expect(screen.getByText(/Your next moves/)).toBeTruthy()
    expect(created).toHaveLength(0)
  })

  it('opens from the day card and explains an invalid time range', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await waitFor(() => expect(screen.getByText(/Your next moves/)).toBeTruthy(), { timeout: 3000 })
    await user.click(within(rail()).getAllByText(/h free$/)[0].closest('button')!)
    // B-102: the day card sits above next moves, so its "What if…" comes first.
    await user.click(screen.getAllByRole('button', { name: 'What if…' })[0])

    const card = screen.getByRole('region', { name: 'What if' })
    fireEvent.change(within(card).getByLabelText('What if start'), { target: { value: '20:00' } })
    fireEvent.change(within(card).getByLabelText('What if end'), { target: { value: '19:00' } })
    expect(await within(card).findByText('The end time has to be after the start.')).toBeTruthy()
    expect(layer('whatif-event').length).toBe(0)

    await user.click(within(card).getByRole('button', { name: 'Clear' }))
    expect(screen.queryByRole('region', { name: 'What if' })).toBeNull()
  })

  it('an event outside every window takes no free window', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    const card = await openFromRail(user)
    // 3am sits before every window, so no free stretch shrinks (the day can
    // still count as "booked" for the picks' breathing-room scoring).
    fireEvent.change(within(card).getByLabelText('What if start'), { target: { value: '03:00' } })
    fireEvent.change(within(card).getByLabelText('What if end'), { target: { value: '03:30' } })
    await waitFor(() => expect(within(card).queryByText(/Takes your free|Trims your/)).toBeNull())
    expect(within(card).getAllByText(/Fits without costing|top picks/).length).toBeGreaterThan(0)
  })

  it('names a budget the event would push short (B-15)', async () => {
    // Pin the clock (Date only) so the mock week is known: Thu 2026-12-17, and
    // the 12/19–12/20 weekend is the week's only clear one (mock "Weekend off").
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-17T10:00:00'))
    try {
      const user = userEvent.setup()
      renderMock(<FreePage />)
      const card = await openFromRail(user)
      fireEvent.change(within(card).getByLabelText('What if date'), { target: { value: '2026-12-20' } })
      fireEvent.change(within(card).getByLabelText('What if start'), { target: { value: '10:00' } })
      fireEvent.change(within(card).getByLabelText('What if end'), { target: { value: '12:00' } })
      expect(
        await within(card).findByText('Weekend off (1 clear weekend) falls short this week: 1 → 0 of 1'),
      ).toBeTruthy()
      expect(created).toHaveLength(0)
    } finally {
      vi.useRealTimers()
    }
  })
})
