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

async function waitForCanvas() {
  await waitFor(() => expect(screen.getByRole('button', { name: 'Travel Planner' })).toBeTruthy(), { timeout: 3000 })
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

// B-130: the date filters (B-103) were removed with the free-time search; see
// tests/queryMode.mock.test.tsx for the Travel Planner that replaced them.
