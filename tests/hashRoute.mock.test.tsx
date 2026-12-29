// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'
import { renderMock } from './helpers/mockApp'

/** Start each test at the bare page, with no hash. */
beforeEach(() => {
  window.history.replaceState(null, '', '/')
})

const pressed = (name: string | RegExp) => screen.getByRole('button', { name }).getAttribute('aria-pressed')

async function waitForCanvas() {
  await waitFor(() => expect(screen.getAllByText('When are we free?').length).toBeGreaterThan(0), { timeout: 3000 })
}

/** Change the hash as a pasted link or the back button would, and let hashchange land. */
async function setHash(hash: string) {
  await act(async () => {
    window.location.hash = hash
    await new Promise((r) => setTimeout(r, 0))
  })
}

describe('B-03 URL state (mock mode)', () => {
  it('opens a linked preset query', async () => {
    window.location.hash = '#/?preset=weekend'
    renderMock(<App />)
    await waitForCanvas()
    expect(pressed('This weekend')).toBe('true')
    expect(screen.getByRole('button', { name: 'Clear query' })).toBeTruthy()
  })

  it('opens a linked custom range, window filter and "Both of us"', async () => {
    window.location.hash = '#/?from=2026-12-20&to=2026-12-27&windows=evening&both=1'
    renderMock(<App />)
    await waitForCanvas()
    // B-103: "Pick dates" replaced "Custom…"; it reads the linked range.
    expect(pressed('Pick dates')).toBe('true')
    expect(screen.getByRole('button', { name: 'Pick dates' }).textContent).toBe('Dec 20–27')
    expect(pressed('evening')).toBe('true')
    expect(pressed('morning')).toBe('false')
    expect(pressed(/Both of us/)).toBe('true')
  })

  it('opens Settings from #/settings', async () => {
    window.location.hash = '#/settings'
    renderMock(<App />)
    expect((await screen.findAllByRole('heading', { name: 'Settings' })).length).toBeGreaterThan(0)
  })

  it('falls back to the bare canvas for an unknown or invalid hash', async () => {
    window.location.hash = '#/nowhere?preset=someday'
    renderMock(<App />)
    await waitForCanvas()
    expect(screen.queryByRole('button', { name: 'Clear query' })).toBeNull()
  })

  it('writes query changes to the hash without adding history entries', async () => {
    const user = userEvent.setup()
    renderMock(<App />)
    await waitForCanvas()
    const before = window.history.length

    await user.click(screen.getByRole('button', { name: 'Next week' }))
    await waitFor(() => expect(window.location.hash).toBe('#/?preset=nextweek'))
    await user.click(screen.getByRole('button', { name: /Both of us/ }))
    await waitFor(() => expect(window.location.hash).toBe('#/?preset=nextweek&both=1'))
    await user.click(screen.getByRole('button', { name: 'Clear query' }))
    await waitFor(() => expect(window.location.hash).toBe('#/?both=1'))

    expect(window.history.length).toBe(before)
  })

  it('returns from Settings to the same canvas query', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/?preset=today'
    renderMock(<App />)
    await waitForCanvas()

    await user.click(screen.getByRole('button', { name: 'Settings' }))
    await waitFor(() => expect(window.location.hash).toBe('#/settings'))
    await screen.findAllByRole('heading', { name: 'Settings' })

    await user.click(screen.getByRole('button', { name: 'Back to the calendar' }))
    await waitForCanvas()
    expect(window.location.hash).toBe('#/?preset=today')
    expect(pressed('Today')).toBe('true')
  })

  it('follows a hash change while the canvas is open', async () => {
    renderMock(<App />)
    await waitForCanvas()
    expect(screen.queryByRole('button', { name: 'Clear query' })).toBeNull()

    await setHash('#/?month=2027-01')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Clear query' })).toBeTruthy())
    expect(pressed('Pick dates')).toBe('true')
    expect(screen.getByRole('button', { name: 'Pick dates' }).textContent).toBe('January')

    await setHash('#/')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Clear query' })).toBeNull())
  })
})
