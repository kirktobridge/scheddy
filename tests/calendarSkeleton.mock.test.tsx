// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { format } from 'date-fns'
import FreePage from '../src/pages/FreePage'
import CalendarSkeleton from '../src/components/CalendarSkeleton'
import { renderMock } from './helpers/mockApp'

function mockDesktop(matches: boolean) {
  window.matchMedia = (query: string) =>
    ({
      matches,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList
}

afterEach(() => {
  // @ts-expect-error reset between tests
  delete window.matchMedia
})

describe('B-11 calendar skeleton', () => {
  it('shows the skeleton on cold load, then swaps in the real canvas', async () => {
    renderMock(<FreePage />)
    // First paint: no cached events yet, so the skeleton holds the canvas's place.
    const skeleton = screen.getByRole('status', { name: 'Loading calendars' })
    expect(skeleton.textContent).toContain(format(new Date(), 'MMMM yyyy'))
    expect(screen.queryByText('Loading…')).toBeNull()

    expect(await screen.findByText(/Top picks/)).toBeTruthy()
    expect(screen.queryByRole('status', { name: 'Loading calendars' })).toBeNull()
  })

  it('draws one row of cells per week of the month', () => {
    // March 2026 starts on a Sunday and spans 5 weeks; August 2026 spans 6.
    const { unmount } = render(<CalendarSkeleton month={new Date(2026, 2, 1)} />)
    const cells = (el: HTMLElement) => el.querySelectorAll('.animate-pulse.rounded-lg').length
    expect(cells(screen.getByRole('status'))).toBe(35)
    unmount()
    render(<CalendarSkeleton month={new Date(2026, 7, 1)} />)
    expect(cells(screen.getByRole('status'))).toBe(42)
  })

  it('the frozen mobile layout keeps the plain spinner', () => {
    mockDesktop(false)
    renderMock(<FreePage />)
    expect(screen.getAllByText('Loading…').length).toBeGreaterThan(0)
    expect(screen.queryByRole('status', { name: 'Loading calendars' })).toBeNull()
  })
})
