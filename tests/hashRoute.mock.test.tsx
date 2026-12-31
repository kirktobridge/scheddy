// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'
import { renderMock } from './helpers/mockApp'

/** Start each test at the bare page, with no hash. */
beforeEach(() => {
  window.history.replaceState(null, '', '/')
})

const panel = () => screen.queryByRole('region', { name: 'Travel Planner' })

async function waitForCanvas() {
  await waitFor(() => expect(document.querySelector('[data-day-column]')).toBeTruthy(), { timeout: 3000 })
}

/** Change the hash as a pasted link or the back button would, and let hashchange land. */
async function setHash(hash: string) {
  await act(async () => {
    window.location.hash = hash
    await new Promise((r) => setTimeout(r, 0))
  })
}

describe('B-03 URL state (mock mode)', () => {
  it('an old Getaway link opens the Travel Planner with 3 days and Together (B-130)', async () => {
    window.location.hash = '#/?trip=3&both=1'
    renderMock(<App />)
    await waitForCanvas()
    await waitFor(() => expect(panel()).toBeTruthy())
    expect(within(panel()!).getByText('3 days')).toBeTruthy()
    expect(within(panel()!).getByRole('tab', { name: 'Together' }).getAttribute('aria-selected')).toBe('true')
  })

  it.each(['#/?preset=weekend', '#/?month=2027-01', '#/?from=2026-12-20&to=2026-12-27&windows=evening&both=1'])(
    'an old free-time link (%s) shows the plain calendar (B-130)',
    async (hash) => {
      window.location.hash = hash
      renderMock(<App />)
      await waitForCanvas()
      expect(panel()).toBeNull()
      expect(screen.getByRole('button', { name: 'Travel Planner' })).toBeTruthy()
    },
  )

  it('opens Settings from #/settings', async () => {
    window.location.hash = '#/settings'
    renderMock(<App />)
    expect((await screen.findAllByRole('heading', { name: 'Settings' })).length).toBeGreaterThan(0)
  })

  it('falls back to the bare canvas for an unknown or invalid hash', async () => {
    window.location.hash = '#/nowhere?trip=99'
    renderMock(<App />)
    await waitForCanvas()
    expect(panel()).toBeNull()
  })

  it('writes planner changes to the hash without adding history entries', async () => {
    const user = userEvent.setup()
    renderMock(<App />)
    await waitForCanvas()
    const before = window.history.length

    await user.click(screen.getByRole('button', { name: 'Travel Planner' }))
    await waitFor(() => expect(window.location.hash).toBe('#/?trip=3'))
    await user.click(within(panel()!).getByRole('tab', { name: 'Together' }))
    await waitFor(() => expect(window.location.hash).toBe('#/?trip=3&both=1'))
    await user.click(screen.getByRole('button', { name: 'Close Travel Planner' }))
    await waitFor(() => expect(window.location.hash).toBe('#/'))

    expect(window.history.length).toBe(before)
  })

  it('returns from Settings to the same planner', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/?trip=4'
    renderMock(<App />)
    await waitForCanvas()

    await user.click(screen.getByRole('button', { name: 'Settings' }))
    await waitFor(() => expect(window.location.hash).toBe('#/settings'))
    await screen.findAllByRole('heading', { name: 'Settings' })

    await user.click(screen.getByRole('button', { name: 'Back to the calendar' }))
    await waitForCanvas()
    expect(window.location.hash).toBe('#/?trip=4')
    await waitFor(() => expect(panel()).toBeTruthy())
    expect(within(panel()!).getByText('4 days')).toBeTruthy()
  })

  it('follows a hash change while the canvas is open', async () => {
    renderMock(<App />)
    await waitForCanvas()
    expect(panel()).toBeNull()

    await setHash('#/?trip=5')
    await waitFor(() => expect(panel()).toBeTruthy())
    expect(within(panel()!).getByText('5 days')).toBeTruthy()

    await setHash('#/')
    await waitFor(() => expect(panel()).toBeNull())
  })
})
