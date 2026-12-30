// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import WhatIfCard from '../src/components/WhatIfCard'
import WelcomeCard from '../src/components/WelcomeCard'
import CalendarSkeleton from '../src/components/CalendarSkeleton'
import { ErrorBanner, Spinner } from '../src/components/Banner'
import { ErrorBoundary } from '../src/components/ErrorBoundary'
import type { WhatIfLine } from '../src/lib/whatIf'
import { renderMock } from './helpers/mockApp'

/** B-109: the remaining views on the new components, tokens and lucide icons. */

const OLD = /\b(slate|emerald)-\d/
/** The element's own markup, minus shared shadcn parts (their old remaps are B-110's). */
function ownHtml(el: Element): string {
  const copy = el.cloneNode(true) as Element
  copy.querySelectorAll('[data-slot="toggle"], [data-slot="button"], [data-slot="select-trigger"]').forEach((n) => n.removeAttribute('class'))
  return copy.innerHTML + (el.getAttribute('class') ?? '')
}

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('Other views in the new look (B-109)', () => {
  it('what-if lines draw a line icon for every kind, never the old characters', () => {
    const chars = ['✓', '✕', '◐', '★', '☆', '▾', '🛡', '⇄', '❤']
    const lines: WhatIfLine[] = chars.map((icon, i) => ({ key: `k${i}`, icon, text: `line ${i}`, tone: 'loss' }))
    render(
      <WhatIfCard
        draft={{ title: '', date: '2026-12-18', start: '18:00', end: '19:00' }}
        onChange={() => {}}
        minDate="2026-12-17"
        maxDate="2027-03-01"
        lines={lines}
        onClear={() => {}}
      />,
    )
    const list = screen.getByRole('list', { name: 'What it costs' })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(chars.length)
    for (const li of items) expect(li.querySelector('svg[data-icon]')).not.toBeNull()
    for (const c of chars) expect(list.textContent).not.toContain(c)
    // Texts don't change.
    expect(list.textContent).toContain('line 6')
    expect(ownHtml(screen.getByRole('region', { name: 'What if' }))).not.toMatch(OLD)
  })

  it('the share list is a Card with Badge chips and icon remove buttons', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await waitFor(() => expect(screen.getByText(/Your next moves/)).toBeTruthy(), { timeout: 3000 })
    await user.click(screen.getByRole('button', { name: /Share these/ }))
    const basket = screen.getByRole('region', { name: 'Share times' })
    expect(basket.getAttribute('data-slot')).toBe('card')
    expect(basket.querySelector('[data-slot="badge"]')).not.toBeNull()
    expect(basket.querySelector('svg[data-icon="remove"]')).not.toBeNull()
    expect(basket.textContent).not.toContain('✕')
    expect(ownHtml(basket)).not.toMatch(OLD)
  })

  it('the welcome card uses tokens and a check icon for done steps', () => {
    render(<WelcomeCard signedIn onOpenSettings={() => {}} />)
    const card = screen.getByRole('region', { name: 'Almost there' })
    expect(card.querySelector('svg[data-icon="step-done"]')).not.toBeNull()
    expect(card.textContent).not.toContain('✓')
    expect(card.textContent).toContain('Sign in with Google (done)')
    expect(ownHtml(card)).not.toMatch(OLD)
  })

  it('banners, the spinner and the crash screen carry icons and keep their words', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    function Boom(): never {
      throw new Error('kaboom')
    }
    const { container } = render(
      <>
        <ErrorBanner message="Couldn't load calendars" />
        <Spinner />
        <ErrorBoundary>
          <Boom />
        </ErrorBoundary>
      </>,
    )
    spy.mockRestore()
    expect(screen.getByText("Couldn't load calendars")).toBeTruthy()
    expect(container.querySelector('svg[data-icon="error"]')).not.toBeNull()
    expect(screen.getByText('Loading…').querySelector('svg[data-icon="loading"]')).not.toBeNull()
    expect(screen.getByText('Something broke.').querySelector('svg[data-icon="crash"]')).not.toBeNull()
    expect(screen.getByText('kaboom')).toBeTruthy()
    expect(ownHtml(container)).not.toMatch(OLD)
  })

  it('the skeleton has the new shape: two cards left, the calendar, one card right', () => {
    render(<CalendarSkeleton month={new Date(2026, 11, 1)} />)
    const status = screen.getByRole('status', { name: 'Loading calendars' })
    const [left, right] = status.querySelectorAll('aside')
    expect(left.querySelectorAll('[data-slot="card"]')).toHaveLength(2)
    expect(right.querySelectorAll('[data-slot="card"]')).toHaveLength(1)
    // Blank bars only: no words that could read as real picks.
    expect(left.textContent).toBe('')
    expect(right.textContent).toBe('')
    expect(ownHtml(status)).not.toMatch(OLD)
  })
})
