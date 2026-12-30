// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, format, startOfDay } from 'date-fns'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'

const cards = () =>
  within(screen.getByRole('list', { name: 'Getaway options' }))
    .getAllByRole('button')
    .filter((b) => !b.hasAttribute('aria-expanded'))

/** Each card's [days from today to its first day, PTO days, short?]. */
function cardFacts(): [number, number, boolean][] {
  const today = startOfDay(new Date())
  const byLabel = new Map<string, number>()
  for (let n = 0; n < 400; n++) byLabel.set(format(addDays(today, n), 'EEE, MMM d'), n)
  return cards().map((card) => {
    const first = card.querySelector('span > span')!.textContent!.split(' – ')[0].trim()
    const pto = card.textContent!.match(/ (\d+) days? of PTO/)
    return [byLabel.get(first)!, pto ? Number(pto[1]) : 0, /Short by/.test(card.textContent!)]
  })
}

/** Every day covered by a window block on the calendar. */
const windowDays = () =>
  new Set([...document.querySelectorAll<HTMLElement>('[data-window-piece]')].flatMap((p) => p.dataset.windowPiece!.split(' ')))

const stored = () => JSON.parse(localStorage.getItem('scheddy.settings') ?? '{}') as { tripSort?: string }

async function openGetaway(overrides: Parameters<typeof renderMock>[1] = {}) {
  const user = userEvent.setup()
  renderMock(<FreePage />, overrides)
  await waitFor(() => expect(screen.getByText('When are we free?')).toBeTruthy(), { timeout: 3000 })
  await user.click(screen.getByRole('button', { name: /Getaway/ }))
  await screen.findByRole('list', { name: 'Getaway options' })
  return user
}

const nonDecreasing = (xs: number[]) => xs.every((x, i) => i === 0 || xs[i - 1] <= x + 1e-9)

describe('Getaway sort (B-92, mock mode)', () => {
  afterEach(() => {
    cleanup()
    localStorage.clear()
  })

  it('shows Best, Least PTO and Soonest above the cards, Best picked by default', async () => {
    await openGetaway()
    const group = screen.getByRole('group', { name: 'Sort trips' })
    const buttons = within(group).getAllByRole('button')
    expect(buttons.map((b) => b.textContent)).toEqual(['Best', 'Least PTO', 'Soonest'])
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false'])
    // The control sits above the list.
    const list = screen.getByRole('list', { name: 'Getaway options' })
    expect(group.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('each order sorts the cards, short trips last, and is remembered', async () => {
    const user = await openGetaway()
    const group = screen.getByRole('group', { name: 'Sort trips' })
    const ok = () => cardFacts().filter(([, , short]) => !short)
    const shortLast = () => {
      const s = cardFacts().map(([, , short]) => short)
      expect(s).toEqual([...s].sort((a, b) => Number(a) - Number(b)))
    }

    // Best: PTO + days out ÷ 30, lowest first.
    expect(nonDecreasing(ok().map(([d, pto]) => pto + d / 30))).toBe(true)
    shortLast()

    await user.click(within(group).getByRole('button', { name: 'Soonest' }))
    expect(stored().tripSort).toBe('soonest')
    expect(within(group).getByRole('button', { name: 'Soonest' }).getAttribute('aria-pressed')).toBe('true')
    expect(nonDecreasing(ok().map(([d]) => d))).toBe(true)
    shortLast()

    await user.click(within(group).getByRole('button', { name: 'Least PTO' }))
    expect(stored().tripSort).toBe('leastPto')
    expect(nonDecreasing(ok().map(([, pto]) => pto))).toBe(true)
    shortLast()
  })

  it('the orders differ on the demo data, and the calendar windows follow the cards', async () => {
    const user = await openGetaway()
    const group = screen.getByRole('group', { name: 'Sort trips' })
    const orders: string[] = []
    for (const name of ['Best', 'Least PTO', 'Soonest']) {
      await user.click(within(group).getByRole('button', { name }))
      const facts = cardFacts()
      orders.push(facts.map(([d]) => d).join(','))
      // Every card's window is drawn on the calendar.
      const today = startOfDay(new Date())
      const days = windowDays()
      for (const [d] of facts) expect(days.has(format(addDays(today, d), 'yyyy-MM-dd'))).toBe(true)
    }
    expect(new Set(orders).size).toBeGreaterThan(1)
  })

  it('a saved order is used when the app opens', async () => {
    await openGetaway({ tripSort: 'soonest' })
    const group = screen.getByRole('group', { name: 'Sort trips' })
    expect(within(group).getByRole('button', { name: 'Soonest' }).getAttribute('aria-pressed')).toBe('true')
    expect(nonDecreasing(cardFacts().filter(([, , s]) => !s).map(([d]) => d))).toBe(true)
  })
})
