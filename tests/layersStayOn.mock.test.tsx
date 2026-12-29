// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'

// B-112: metric layers (Unbooked evenings, tracked metrics, …) stay on across ‹ ›.
function evenings(): Element[] {
  return [...document.querySelectorAll('[data-shade="evenings"]')]
}
/** Months (yyyy-MM) of the days carrying the Unbooked evenings shading (B-114). */
function eveningMonths(): Set<string> {
  return new Set(
    evenings().map((icon) => icon.closest<HTMLElement>('[data-date]')?.dataset.date?.slice(0, 7) ?? ''),
  )
}

describe('layers stay on when you change months (B-112)', () => {
  it('Unbooked evenings stays pressed and marks the new month’s days, both ways', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await screen.findByText(/Top picks/)
    await user.click(screen.getByRole('tab', { name: 'Layers' }))
    const row = () => screen.getByRole('button', { name: /Unbooked evenings/ })

    await user.click(row())
    expect(row().getAttribute('aria-pressed')).toBe('true')
    await waitFor(() => expect(eveningMonths().has('2026-12')).toBe(true))

    await user.click(screen.getByTitle('Next month'))
    await waitFor(() => expect(eveningMonths().has('2027-01')).toBe(true))
    expect(row().getAttribute('aria-pressed')).toBe('true')

    await user.click(screen.getByTitle('Previous month'))
    await waitFor(() => expect(eveningMonths().has('2026-12')).toBe(true))
    expect(row().getAttribute('aria-pressed')).toBe('true')

    // Only a click turns it off.
    await user.click(row())
    expect(row().getAttribute('aria-pressed')).toBe('false')
    await waitFor(() => expect(evenings()).toHaveLength(0))
  })

  it('a tracked metric layer (Gym) stays pressed after changing month', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await screen.findByText(/Top picks/)
    await user.click(screen.getByRole('tab', { name: 'Layers' }))
    const row = () => screen.getByRole('button', { name: /^Gym/ })
    await user.click(row())
    expect(row().getAttribute('aria-pressed')).toBe('true')
    await user.click(screen.getByTitle('Next month'))
    expect(row().getAttribute('aria-pressed')).toBe('true')
    await user.click(screen.getByTitle('Previous month'))
    expect(row().getAttribute('aria-pressed')).toBe('true')
  })
})
