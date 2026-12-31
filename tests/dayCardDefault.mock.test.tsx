// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { format } from 'date-fns'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'

// B-102: the day card and "Your next moves" are both visible, card on top; with no
// day clicked the card shows the next top pick (else today), outlined on the calendar.

/** The day card's title, e.g. "Sat, Jan 2". */
const cardTitle = () => screen.getByText(/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat), \w{3} \d+$/)
const viewedMonth = () => document.querySelector('span.text-2xl.font-bold')?.textContent
const cell = (d: string) => document.querySelector<HTMLElement>(`[data-date="${d}"]`)
const ringed = () =>
  [...document.querySelectorAll<HTMLElement>('[data-date]')].filter((c) => c.className.includes('ring-brand-500')).map((c) => c.dataset.date)

async function ready() {
  await screen.findByText(/Top picks/)
  await waitFor(() => expect(screen.getByText(/Your next moves/)).toBeTruthy(), { timeout: 3000 })
}

describe('B-102 day card and next moves together (desktop)', () => {
  it('Tue Dec 29: the card shows the next top pick, Sat Jan 2, outlined; the month stays December', async () => {
    vi.setSystemTime(new Date('2026-12-29T10:00:00'))
    renderMock(<FreePage />)
    await ready()

    expect(cardTitle().textContent).toBe('Sat, Jan 2')
    // Card on top, next moves below it, in the same column.
    const title = cardTitle()
    const moves = screen.getByText(/Your next moves/)
    expect(title.compareDocumentPosition(moves) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // Outlined on the calendar; opening the app doesn't move the month.
    expect(viewedMonth()).toBe('December 2026')
    expect(ringed()).toEqual(['2027-01-02'])
  })

  it('no top picks → the card shows today', async () => {
    renderMock(<FreePage />, { freeThreshold: 2 })
    await screen.findByText(/Top picks/)
    await waitFor(() => expect(cardTitle().textContent).toBe(format(new Date(), 'EEE, MMM d')))
    expect(ringed()).toEqual([format(new Date(), 'yyyy-MM-dd')])
  })

  it('clicking a day shows it; Escape goes back to the next top pick', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await ready()
    const pick = cardTitle().textContent
    const today = format(new Date(), 'yyyy-MM-dd')

    await user.click(cell(today)!)
    await waitFor(() => expect(cardTitle().textContent).toBe(format(new Date(), 'EEE, MMM d')))
    expect(ringed()).toEqual([today])
    expect(screen.getByText(/Your next moves/)).toBeTruthy()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(cardTitle().textContent).toBe(pick))
  })

  it('the Travel Planner takes over the column; closing it brings both cards back', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await ready()

    await user.click(screen.getByRole('button', { name: 'Travel Planner' }))
    await waitFor(() => expect(screen.queryByText(/Your next moves/)).toBeNull())
    // B-130: the planner replaces the day card and Your next moves.
    expect(screen.getByRole('button', { name: 'Close Travel Planner' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'What if…' })).toBeNull()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.getByText(/Your next moves/)).toBeTruthy())
    expect(cardTitle()).toBeTruthy()
  })

  it('Plan in the right column closes the Travel Planner and the card shows that day', async () => {
    vi.setSystemTime(new Date('2026-12-17T10:00:00'))
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await ready()
    await user.click(screen.getByRole('button', { name: 'Travel Planner' }))
    await screen.findByRole('region', { name: 'Travel Planner' })
    // A day clicked while the panel is open, so Plan has to move the card off it.
    await user.click(cell('2026-12-22')!)

    // The mock Gym rule suggests Sat 12/19 (see rituals.mock.test.tsx).
    const gym = (await screen.findByText('gym this week')).closest('.rounded-xl') as HTMLElement
    await user.click(within(gym).getByRole('button', { name: 'Plan' }))
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Travel Planner' })).toBeNull())
    expect(cardTitle().textContent).toBe('Sat, Dec 19')
    expect(screen.getByText(/Your next moves/)).toBeTruthy()
  })

  it('Protect in the right column closes the Travel Planner and the card shows that day', async () => {
    vi.setSystemTime(new Date('2026-12-17T10:00:00'))
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await ready()
    await user.click(screen.getByRole('button', { name: 'Travel Planner' }))
    await screen.findByRole('region', { name: 'Travel Planner' })
    // A day clicked while the panel is open, so Protect has to move the card off it.
    await user.click(cell('2026-12-22')!)

    const protect = await screen.findByRole('button', { name: /^Protect / })
    // The button names the day it protects, as M/d or a weekday (read before it turns into Confirm).
    const day = protect.textContent!.replace(/^Protect /, '')
    await user.click(protect)
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Travel Planner' })).toBeNull())
    expect(cardTitle().textContent).not.toBe('Tue, Dec 22')
    expect(cardTitle().textContent).toMatch(/\//.test(day) ? new RegExp(`${format(new Date(`2026/${day}`), 'MMM d')}$`) : new RegExp(`^${day}, `))
  })

  it('the share list sits above both cards', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await ready()
    const rail = screen.getByText(/Your next moves/).closest('div') as HTMLElement
    await user.click(within(rail).getByRole('button', { name: /Share these/ }))

    const basket = await screen.findByRole('region', { name: 'Share times' })
    expect(basket.compareDocumentPosition(cardTitle()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText(/Your next moves/)).toBeTruthy()
  })
})
