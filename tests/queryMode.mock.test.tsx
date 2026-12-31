// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { format } from 'date-fns'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'

// B-130: the bar above the calendar and its free-time search are gone; the
// Travel Planner opens from a button above the day card, in the left column.

const cardTitle = () => screen.getByText(/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat), \w{3} \d+$/)
const panel = () => screen.queryByRole('region', { name: 'Plan Vacation' })
const cell = (d: string) => document.querySelector<HTMLElement>(`[data-date="${d}"]`)

async function ready() {
  await screen.findByText(/Top picks/)
  await waitFor(() => expect(screen.getByText(/Your next moves/)).toBeTruthy(), { timeout: 3000 })
}

describe('Travel Planner replaces the filter bar (B-130)', () => {
  it('the bar above the calendar is gone', async () => {
    renderMock(<FreePage />)
    await ready()
    for (const name of ['Today', 'Tomorrow', 'This weekend', 'Next week', 'This month', 'Pick dates', 'Getaway', /Both of us/]) {
      expect(screen.queryByRole('button', { name })).toBeNull()
    }
    expect(document.querySelector('[data-filter-row]')).toBeNull()
    expect(screen.queryByRole('group', { name: 'Time of day' })).toBeNull()
  })

  it('the closed button sits above the day card', async () => {
    renderMock(<FreePage />)
    await ready()
    const button = screen.getByRole('button', { name: 'Plan Vacation' })
    expect(button.compareDocumentPosition(cardTitle()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(panel()).toBeNull()
  })

  // B-134: a solid button in the Travel windows colour, centered capitals.
  it.each([
    [undefined, 'rgb(110, 231, 183)', 'dark'],
    ['#1e3a8a', 'rgb(30, 58, 138)', 'white'],
    ['#fdba74', 'rgb(253, 186, 116)', 'dark'],
  ])('the button fills with the Travel windows colour %s, with readable text', async (custom, fill, ink) => {
    renderMock(<FreePage />, custom ? { tokens: { 'getaway.window': custom } } : {})
    await ready()
    const button = screen.getByRole('button', { name: 'Plan Vacation' })
    expect(button.style.backgroundColor).toBe(fill)
    const text = button.style.color
    if (ink === 'white') expect(text).toMatch(/rgb\(255, 255, 255\)|#fff/i)
    else expect(text).not.toMatch(/rgb\(255, 255, 255\)|#fff/i)
    expect(button.className).toContain('uppercase')
    expect(button.className).toContain('justify-center')
    expect(button.textContent).toBe('Plan Vacation')
    // No arrow: only the suitcase.
    expect(button.querySelectorAll('svg')).toHaveLength(1)
  })

  it('opening replaces the day card and Your next moves; the close button brings them back', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await ready()
    await user.click(screen.getByRole('button', { name: 'Plan Vacation' }))
    expect(panel()).toBeTruthy()
    expect(screen.queryByText(/Your next moves/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Plan Vacation' })).toBeNull()
    // The rows of questions.
    const p = panel()!
    expect(within(p).getByText('Duration')).toBeTruthy()
    expect(within(p).getByText('When')).toBeTruthy()
    expect(within(p).getByText('Ignore short events')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Close Plan Vacation' }))
    await waitFor(() => expect(screen.getByText(/Your next moves/)).toBeTruthy())
    expect(panel()).toBeNull()
    expect(screen.getByRole('button', { name: 'Plan Vacation' })).toBeTruthy()
  })

  it('Escape closes the panel', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await ready()
    await user.click(screen.getByRole('button', { name: 'Plan Vacation' }))
    expect(panel()).toBeTruthy()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(panel()).toBeNull())
    expect(screen.getByText(/Your next moves/)).toBeTruthy()
  })

  it('clicking a calendar day keeps the panel; closing it shows that day', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await ready()
    await user.click(screen.getByRole('button', { name: 'Plan Vacation' }))
    const today = format(new Date(), 'yyyy-MM-dd')
    await user.click(cell(today)!)
    expect(panel()).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Close Plan Vacation' }))
    await waitFor(() => expect(cardTitle().textContent).toBe(format(new Date(), 'EEE, MMM d')))
  })

  it('in relationship mode the Who row switches between Solo and Together', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await ready()
    await user.click(screen.getByRole('button', { name: 'Plan Vacation' }))
    const together = within(panel()!).getByRole('tab', { name: 'Together' })
    expect(within(panel()!).getByRole('tab', { name: 'Solo' }).getAttribute('aria-selected')).toBe('true')
    await user.click(together)
    await waitFor(() => expect(together.getAttribute('aria-selected')).toBe('true'))
  })

  it('no partner set up → no Who row', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />, { relationshipMode: false })
    await screen.findByText(/Top picks/)
    await user.click(await screen.findByRole('button', { name: 'Plan Vacation' }))
    expect(panel()).toBeTruthy()
    expect(within(panel()!).queryByText('Who')).toBeNull()
    expect(within(panel()!).queryByRole('tab', { name: 'Together' })).toBeNull()
  })

  it.each(['#/?preset=weekend', '#/?month=2027-01', '#/?from=2027-01-05&to=2027-01-09'])(
    'an old free-time link (%s) shows the normal calendar',
    async (hash) => {
      window.history.replaceState(null, '', '/' + hash)
      renderMock(<FreePage queryParams={hash.slice(3)} onQueryParamsChange={() => {}} />)
      await ready()
      expect(panel()).toBeNull()
      expect(screen.getByRole('button', { name: 'Plan Vacation' })).toBeTruthy()
    },
  )
})
