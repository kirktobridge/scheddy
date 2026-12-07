// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'
import { useEvents } from '../src/hooks/useEvents'
import { enableMockMode, renderMock } from './helpers/mockApp'

// The welcome card's variant keys off "has ever signed in"; mock mode never
// stores a token, so drive it directly.
const auth = vi.hoisted(() => ({ everSignedIn: false }))
vi.mock('../src/auth/google', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/auth/google')>()),
  hasEverSignedIn: () => auth.everSignedIn,
}))

beforeEach(() => {
  auth.everSignedIn = false
})

describe('B-12 first-run onboarding', () => {
  it('shows a welcome card instead of an error and the canvas, and opens Settings', async () => {
    const user = userEvent.setup()
    renderMock(<App />, { blockingCalendarIds: [] })

    expect(await screen.findByRole('heading', { name: 'Welcome to scheddy' })).toBeTruthy()
    expect(screen.getByText('Sign in with Google')).toBeTruthy()
    // Not an error: the old banner text is gone, and no calendar paints as all-free.
    expect(screen.queryByText(/Pick your calendars in Settings first/)).toBeNull()
    expect(screen.queryByText(/Top picks/)).toBeNull()
    // Nothing is loading, so the corner refresh doesn't glow.
    expect(screen.getByRole('button', { name: 'Reload calendars' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Open Settings' }))
    await screen.findAllByRole('heading', { name: 'Settings' })
  })

  it('shows the "almost there" variant once signed in', async () => {
    auth.everSignedIn = true
    renderMock(<App />, { blockingCalendarIds: [] })

    expect(await screen.findByRole('heading', { name: 'Almost there' })).toBeTruthy()
    expect(screen.getByText('(done)', { exact: false })).toBeTruthy()
  })

  it('leaves the canvas alone once calendars are picked', async () => {
    renderMock(<App />)
    await screen.findByText(/Top picks/)
    expect(screen.queryByRole('heading', { name: /Welcome to scheddy|Almost there/ })).toBeNull()
  })
})

describe('useEvents needsSetup', () => {
  const start = new Date('2026-12-01T00:00:00').getTime()
  const end = new Date('2026-12-08T00:00:00').getTime()

  it('flags an empty blocking selection as setup, not an error', () => {
    enableMockMode({ blockingCalendarIds: [] })
    const { result } = renderHook(() => useEvents(start, end))
    expect(result.current.needsSetup).toBe(true)
    expect(result.current.error).toBeNull()
  })

  it('an explicitly empty list (e.g. joint calendar off) stays idle, not setup', async () => {
    enableMockMode()
    const { result } = renderHook(() => useEvents(start, end, []))
    await waitFor(() => expect(result.current.events).toEqual([]))
    expect(result.current.needsSetup).toBe(false)
    expect(result.current.error).toBeNull()
  })
})
