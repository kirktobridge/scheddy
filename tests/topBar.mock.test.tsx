// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'
import { renderMock } from './helpers/mockApp'

beforeEach(() => {
  window.history.replaceState(null, '', '/')
})
afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  localStorage.clear()
})

const pressed = (name: string | RegExp) => screen.getByRole('button', { name }).getAttribute('aria-pressed')

async function waitForCanvas() {
  await waitFor(() => expect(screen.getAllByText('When are we free?').length).toBeGreaterThan(0), { timeout: 3000 })
}

describe('B-103 top bar', () => {
  it('shows the name, refresh, light/dark, paintbrush and gear on the calendar', async () => {
    renderMock(<App />)
    await waitForCanvas()
    const bar = document.querySelector('[data-corner-controls]') as HTMLElement
    const b = within(bar)
    expect(b.getByText('Scheddy')).toBeTruthy()
    expect(b.getByText('DEMO')).toBeTruthy()
    expect(b.getByRole('button', { name: 'Reload calendars' })).toBeTruthy()
    expect(b.getByRole('button', { name: 'Light theme' })).toBeTruthy()
    expect(b.getByRole('button', { name: 'Appearance' })).toBeTruthy()
    expect(b.getByRole('button', { name: 'Settings' })).toBeTruthy()
  })

  it('the gear opens Settings in one click; there the bar reads "‹ Calendar"', async () => {
    const user = userEvent.setup()
    renderMock(<App />)
    await waitForCanvas()
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    await waitFor(() => expect(window.location.hash).toBe('#/settings'))
    const bar = document.querySelector('[data-corner-controls]') as HTMLElement
    const back = within(bar).getByRole('button', { name: 'Back to the calendar' })
    expect(back.textContent).toBe('Calendar')
    expect(within(bar).getByText('Changes save as you make them')).toBeTruthy()
    expect(within(bar).queryByText('Scheddy')).toBeNull()
    await user.click(back)
    await waitForCanvas()
  })

  it('light/dark switches the theme', async () => {
    const user = userEvent.setup()
    renderMock(<App />)
    await waitForCanvas()
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Light theme' }))
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Dark theme' }))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })
})

describe('B-103 date filters', () => {
  it('reads Today, Tomorrow, This weekend, Next week, Pick dates, Getaway, Both of us', async () => {
    renderMock(<App />)
    await waitForCanvas()
    for (const name of ['Today', 'Tomorrow', 'This weekend', 'Next week', 'Pick dates', 'Getaway', /Both of us/]) {
      expect(screen.getByRole('button', { name })).toBeTruthy()
    }
    expect(screen.queryByRole('combobox', { name: 'Month' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Custom…' })).toBeNull()
  })

  it('clicking the filter that is on turns it off', async () => {
    const user = userEvent.setup()
    renderMock(<App />)
    await waitForCanvas()
    await user.click(screen.getByRole('button', { name: 'Tomorrow' }))
    await waitFor(() => expect(window.location.hash).toBe('#/?preset=tomorrow'))
    // Time-of-day filters still appear while a date filter is on.
    expect(screen.getByRole('button', { name: 'evening' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Tomorrow' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Clear query' })).toBeNull())
    expect(pressed('Tomorrow')).toBe('false')
    expect(screen.queryByRole('button', { name: 'evening' })).toBeNull()
  })

  // Its own test (own render): the Getaway search is the slow part, and
  // sharing a 5s budget with the preset clicks timed out on CI.
  it('clicking Getaway while it is on turns it off', async () => {
    const user = userEvent.setup()
    renderMock(<App />)
    await waitForCanvas()
    await user.click(screen.getByRole('button', { name: 'Getaway' }))
    expect(pressed('Getaway')).toBe('true')
    await user.click(screen.getByRole('button', { name: 'Getaway' }))
    expect(pressed('Getaway')).toBe('false')
    expect(screen.queryByRole('button', { name: 'Clear query' })).toBeNull()
  })

  it('Pick dates: Jan 5 to Jan 9 searches that range', async () => {
    const user = userEvent.setup()
    renderMock(<App />)
    await waitForCanvas()
    await user.click(screen.getByRole('button', { name: 'Pick dates' }))
    const pop = await screen.findByRole('dialog')
    await user.click(within(pop).getByRole('button', { name: /next month/i }))
    await user.click(within(pop).getByRole('button', { name: /January 5th, 2027/ }))
    expect(within(pop).getByText(/now pick the last day/)).toBeTruthy()
    await user.click(within(pop).getByRole('button', { name: /January 9th, 2027/ }))
    await waitFor(() => expect(window.location.hash).toBe('#/?from=2027-01-05&to=2027-01-09'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(pressed('Pick dates')).toBe('true')
    expect(screen.getByRole('button', { name: 'Pick dates' }).textContent).toBe('Jan 5–9')
    expect(screen.getByRole('button', { name: 'evening' })).toBeTruthy()
  })

  it('Pick dates: picking the last day first still searches the range', async () => {
    const user = userEvent.setup()
    renderMock(<App />)
    await waitForCanvas()
    await user.click(screen.getByRole('button', { name: 'Pick dates' }))
    const pop = await screen.findByRole('dialog')
    await user.click(within(pop).getByRole('button', { name: /December 23rd, 2026/ }))
    await user.click(within(pop).getByRole('button', { name: /December 19th, 2026/ }))
    await waitFor(() => expect(window.location.hash).toBe('#/?from=2026-12-19&to=2026-12-23'))
  })

  it('Pick dates: "January" searches the whole month', async () => {
    const user = userEvent.setup()
    renderMock(<App />)
    await waitForCanvas()
    await user.click(screen.getByRole('button', { name: 'Pick dates' }))
    const pop = await screen.findByRole('dialog')
    await user.click(within(pop).getByRole('button', { name: 'January' }))
    await waitFor(() => expect(window.location.hash).toBe('#/?month=2027-01'))
    expect(screen.getByRole('button', { name: 'Pick dates' }).textContent).toBe('January')
    // Clear (or Escape) turns it off, like every other filter.
    await user.click(screen.getByRole('button', { name: 'Clear query' }))
    await waitFor(() => expect(pressed('Pick dates')).toBe('false'))
    expect(screen.getByRole('button', { name: 'Pick dates' }).textContent).toBe('Pick dates')
  })
})
