// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, format, startOfDay } from 'date-fns'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'
import { optionTexts, pickOption, selectText, selectValue } from './helpers/select'
import { shownTrips, tripList } from './helpers/tripList'

const cards = () =>
  within(shownTrips())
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

const sortBox = () => screen.getByRole('combobox', { name: 'Sort trips' })

async function openGetaway(overrides: Parameters<typeof renderMock>[1] = {}) {
  const user = userEvent.setup()
  renderMock(<FreePage />, overrides)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Plan Vacation' })).toBeTruthy(), { timeout: 3000 })
  await user.click(screen.getByRole('button', { name: 'Plan Vacation' }))
  // B-141: the busiest month's list, so there is an order to compare.
  await tripList({ min: 2 })
  return user
}

const nonDecreasing = (xs: number[]) => xs.every((x, i) => i === 0 || xs[i - 1] <= x + 1e-9)

describe('Travel Planner sort (B-92, B-130, mock mode)', () => {
  afterEach(() => {
    cleanup()
    localStorage.clear()
  })

  it('a quiet dropdown above the cards offers Best, Least PTO and Soonest first, Best by default', async () => {
    const user = await openGetaway()
    const box = sortBox()
    expect(selectValue(box)).toBe('best')
    expect(selectText(box)).toBe('Best first')
    expect(await optionTexts(user, box)).toEqual(['Best first', 'Least PTO first', 'Soonest first'])
    // The control sits above the list, beside the count.
    const list = shownTrips()
    expect(box.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(box.parentElement!.textContent).toMatch(/^\d+ trips?/)
  })

  it('each order sorts the cards, short trips last, and is remembered', async () => {
    const user = await openGetaway()
    const ok = () => cardFacts().filter(([, , short]) => !short)
    const shortLast = () => {
      const s = cardFacts().map(([, , short]) => short)
      expect(s).toEqual([...s].sort((a, b) => Number(a) - Number(b)))
    }

    // Best: PTO + days out ÷ 30, lowest first.
    expect(nonDecreasing(ok().map(([d, pto]) => pto + d / 30))).toBe(true)
    shortLast()

    await pickOption(user, sortBox(), 'soonest')
    expect(stored().tripSort).toBe('soonest')
    expect(selectValue(sortBox())).toBe('soonest')
    expect(nonDecreasing(ok().map(([d]) => d))).toBe(true)
    shortLast()

    await pickOption(user, sortBox(), 'leastPto')
    expect(stored().tripSort).toBe('leastPto')
    expect(nonDecreasing(ok().map(([, pto]) => pto))).toBe(true)
    shortLast()
  })

  it('in every order, the calendar windows follow the cards', async () => {
    const user = await openGetaway()
    const orders: string[] = []
    for (const value of ['best', 'leastPto', 'soonest']) {
      await pickOption(user, sortBox(), value)
      const facts = cardFacts()
      orders.push(facts.map(([d]) => d).join(','))
      // Every card's window is drawn on the calendar.
      const today = startOfDay(new Date())
      const days = windowDays()
      for (const [d] of facts) expect(days.has(format(addDays(today, d), 'yyyy-MM-dd'))).toBe(true)
    }
    // B-141: one month's options in the demo all cost the same PTO, so the
    // orders may tie here; tests/tripSort.test.ts covers orders that differ.
    expect(orders).toHaveLength(3)
  })

  it('a saved order is used when the app opens', async () => {
    await openGetaway({ tripSort: 'soonest' })
    expect(selectValue(sortBox())).toBe('soonest')
    expect(nonDecreasing(cardFacts().filter(([, , s]) => !s).map(([d]) => d))).toBe(true)
  })
})
