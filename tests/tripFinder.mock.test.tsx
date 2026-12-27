// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, format, startOfDay } from 'date-fns'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'

async function openGetaway() {
  const user = userEvent.setup()
  renderMock(<FreePage />)
  await waitFor(() => expect(screen.getByText('When are we free?')).toBeTruthy(), { timeout: 3000 })
  await user.click(screen.getByRole('button', { name: /Getaway/ }))
  return user
}

describe('Getaway query (B-17, mock mode)', () => {
  it('lists clear runs in the rail, skipping the all-day Tokyo trip', async () => {
    await openGetaway()
    expect(await screen.findByText('When can I get away for 3 days?')).toBeTruthy()
    const list = screen.getByRole('list', { name: 'Getaway options' })
    const cards = within(list).getAllByRole('button')
    expect(cards.length).toBeGreaterThan(0)
    expect(cards.length).toBeLessThanOrEqual(8)
    // The mock books "Trip to Tokyo" as a 5-day all-day event from today+10,
    // marked Free like Google's default. One-off all-day events block trip
    // search, so no card's clear span (or best window) overlaps it.
    const today = startOfDay(new Date())
    const byLabel = new Map<string, number>()
    for (let n = 0; n < 360; n++) byLabel.set(format(addDays(today, n), 'MMM d'), n)
    const offset = (label: string) => {
      const n = byLabel.get(label.replace(/^\w{3}, /, '').trim())
      expect(n, label).toBeDefined()
      return n!
    }
    for (const card of cards) {
      const text = card.textContent!
      const clear = text.match(/Clear (\w{3} \d+) – (\w{3} \d+)/)
      // First span is the best window ("Tue, Jan 6 – Thu, Jan 8").
      const best = card.querySelector('span')!.textContent!.match(/^(\w{3}, \w{3} \d+) – (\w{3}, \w{3} \d+)$/)!
      const [lo, hi] = clear ? [offset(clear[1]), offset(clear[2])] : [offset(best[1]), offset(best[2])]
      expect(hi < 10 || lo > 14, text).toBe(true)
    }
    // Every card says what it costs in leave.
    for (const card of cards) expect(card.textContent).toMatch(/leave day/i)
  })

  it('stepper changes the trip length and stays within 2–14', async () => {
    const user = await openGetaway()
    const fewer = screen.getByRole('button', { name: 'Fewer days' })
    await user.click(fewer)
    expect(await screen.findByText('When can I get away for 2 days?')).toBeTruthy()
    expect((fewer as HTMLButtonElement).disabled).toBe(true)
    const more = screen.getByRole('button', { name: 'More days' })
    for (let i = 0; i < 15; i++) await user.click(more)
    expect(await screen.findByText('When can I get away for 14 days?')).toBeTruthy()
    expect((more as HTMLButtonElement).disabled).toBe(true)
  })

  it('"Both of us" switches to the mutual question; lenient toggles', async () => {
    const user = await openGetaway()
    await user.click(screen.getByRole('button', { name: /Both of us/ }))
    expect(await screen.findByText('When can we both get away for 3 days?')).toBeTruthy()
    const lenient = screen.getByRole('button', { name: 'Ignore short events' })
    await user.click(lenient)
    expect(lenient.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText(/nor do events under an hour/)).toBeTruthy()
  })

  it('a weekly recurring reminder does not cap trips (B-29)', async () => {
    const user = await openGetaway()
    const more = screen.getByRole('button', { name: 'More days' })
    for (let i = 0; i < 11; i++) await user.click(more)
    expect(await screen.findByText('When can I get away for 14 days?')).toBeTruthy()
    // The mock has a weekly all-day "Trash day"; before B-29 it capped every run at 6 days.
    const list = screen.getByRole('list', { name: 'Getaway options' })
    expect(within(list).getAllByRole('button').length).toBeGreaterThan(0)
    // ...and the results say it was ignored, once, not once per week (B-37).
    const ignored = screen.getByLabelText('Ignored repeating events')
    expect(ignored.textContent).toContain('Ignored: Trash day.')
    expect(ignored.textContent!.match(/Trash day/g)).toHaveLength(1)
  })

  it('clearing returns the rail to idle', async () => {
    const user = await openGetaway()
    await user.click(await screen.findByRole('button', { name: 'Clear query' }))
    await waitFor(() => expect(screen.getByText(/Your next moves/)).toBeTruthy())
    expect(screen.queryByRole('button', { name: 'Fewer days' })).toBeNull()
  })

  it('a work meeting on a holiday blocks the day (B-31)', async () => {
    await openGetaway()
    const list = await screen.findByRole('list', { name: 'Getaway options' })
    // The mock's "Public holiday" is today+7, a weekday with no office day but
    // a work on-call check-in. Holidays cost no leave, so that work now blocks the day:
    // no clear run may cover it.
    const today = startOfDay(new Date())
    const byLabel = new Map<string, number>()
    for (let n = 0; n < 360; n++) byLabel.set(format(addDays(today, n), 'MMM d'), n)
    const offset = (label: string) => byLabel.get(label.replace(/^\w{3}, /, '').trim())!
    for (const card of within(list).getAllByRole('button')) {
      const text = card.textContent!
      const clear = text.match(/Clear (\w{3} \d+) – (\w{3} \d+)/)
      const best = card.querySelector('span')!.textContent!.match(/^(\w{3}, \w{3} \d+) – (\w{3}, \w{3} \d+)$/)!
      const [lo, hi] = clear ? [offset(clear[1]), offset(clear[2])] : [offset(best[1]), offset(best[2])]
      expect(lo <= 7 && hi >= 7, text).toBe(false)
    }
  })
})
