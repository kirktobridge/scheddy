// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { initMockMode, isMockMode, MOCK_SETTINGS } from '../src/api/mock'
import { DEFAULT_SETTINGS, getSettings, updateSettings } from '../src/store/settings'
import { MARKER_GRAY } from '../src/lib/markerColors'

// B-128: a browser already in demo mode kept weeks-old demo settings, so ?mock=1 looked
// older than the real app. An explicit ?mock=1 now starts the demo afresh, and the
// param leaves the address bar so a reload keeps what the user changed.

/** A browser in demo mode with demo settings saved by an older version. */
function staleDemo() {
  localStorage.setItem('scheddy.mock', '1')
  localStorage.setItem('scheddy.settings.backup', JSON.stringify({ settingsVersion: 1, partnerName: 'Real' }))
  updateSettings({
    ...DEFAULT_SETTINGS,
    ...MOCK_SETTINGS,
    metricColors: { evenings: MARKER_GRAY, weekend: MARKER_GRAY },
    budgets: [],
  })
}

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  localStorage.clear()
  updateSettings(DEFAULT_SETTINGS)
})

describe('B-128 demo mode starts fresh on ?mock=1', () => {
  it('stale demo settings: ?mock=1 brings back the violet Unbooked evenings shade', async () => {
    staleDemo()
    window.history.replaceState(null, '', '/?mock=1')
    initMockMode()
    expect(getSettings().metricColors).toEqual({})
    expect(getSettings().budgets.length).toBeGreaterThan(0)

    const user = userEvent.setup()
    const { container } = render(<FreePage />)
    await screen.findByText(/Top picks/)
    await user.click(screen.getByRole('tab', { name: 'Layers' }))
    await user.click(screen.getByRole('button', { name: /Unbooked evenings/ }))
    await waitFor(() => expect(container.querySelector('[data-shade="evenings"]')).toBeTruthy())
    const shade = container.querySelector<HTMLElement>('[data-shade="evenings"]')!
    expect(shade.getAttribute('style')).toMatch(/rgb\(139, 92, 246\)|#8b5cf6/i)
  })

  it('keeps the real settings backup as it was', () => {
    staleDemo()
    const backup = localStorage.getItem('scheddy.settings.backup')
    window.history.replaceState(null, '', '/?mock=1')
    initMockMode()
    expect(localStorage.getItem('scheddy.settings.backup')).toBe(backup)
  })

  it('takes mock out of the address bar, keeping the path, other params and hash', () => {
    window.history.replaceState(null, '', '/app/?a=1&mock=1&b=2#/settings/appearance')
    initMockMode()
    expect(isMockMode()).toBe(true)
    expect(window.location.pathname).toBe('/app/')
    expect(window.location.search).toBe('?a=1&b=2')
    expect(window.location.hash).toBe('#/settings/appearance')

    window.history.replaceState(null, '', '/?mock=0#/x')
    initMockMode()
    expect(isMockMode()).toBe(false)
    expect(window.location.search).toBe('')
    expect(window.location.hash).toBe('#/x')
  })

  it('a later load without the param keeps a setting changed in the demo', () => {
    window.history.replaceState(null, '', '/?mock=1')
    initMockMode()
    updateSettings({ metricColors: { evenings: '#22c55e' } })
    // Reload: the param is gone from the URL now.
    initMockMode()
    expect(isMockMode()).toBe(true)
    expect(getSettings().metricColors).toEqual({ evenings: '#22c55e' })
  })
})
