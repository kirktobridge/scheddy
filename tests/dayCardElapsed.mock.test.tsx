// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'

// B-135: on today's card the hours already gone stay readable (muted, not covered
// with the card's own colour) and a now line crosses both lanes.

describe('B-135 today card: elapsed hours stay readable', () => {
  it('Thu Dec 31 at 4pm: both lanes get a now marker and a light wash, not the ash-900 cover', async () => {
    vi.setSystemTime(new Date('2026-12-31T16:00:00'))
    const user = userEvent.setup()
    renderMock(<FreePage />, { relationshipMode: true, partnerName: 'Robin' })
    await screen.findByText(/Top picks/)

    await user.click(document.querySelector<HTMLElement>('[data-date="2026-12-31"]')!)
    await waitFor(() => expect(screen.getByText('Thu, Dec 31')).toBeTruthy())
    await waitFor(() => expect(document.querySelectorAll('[data-now-marker]').length).toBe(2))

    const markers = [...document.querySelectorAll<HTMLElement>('[data-now-marker]')]
    const left = markers[0].style.left
    expect(parseFloat(left)).toBeGreaterThan(0)
    expect(parseFloat(left)).toBeLessThan(100)
    // Lined up across both lanes.
    expect(markers[1].style.left).toBe(left)

    const washes = [...document.querySelectorAll<HTMLElement>('[data-elapsed]')]
    expect(washes).toHaveLength(2)
    for (const w of washes) {
      expect(w.className).not.toContain('ash-900')
      expect(w.className).not.toContain('ash-100/70')
      expect(w.style.width).toBe(left)
    }
    // The free stretches under the wash are still drawn (not clipped at now).
    const youFree = [...document.querySelectorAll<HTMLElement>('[data-you-free]')]
    expect(youFree.some((f) => parseFloat(f.style.left) < parseFloat(left))).toBe(true)
  })

  it('a future day has no now marker or wash', async () => {
    vi.setSystemTime(new Date('2026-12-31T16:00:00'))
    const user = userEvent.setup()
    renderMock(<FreePage />, { relationshipMode: true, partnerName: 'Robin' })
    await screen.findByText(/Top picks/)
    await user.click(document.querySelector<HTMLElement>('[data-date="2027-01-01"]')!)
    await waitFor(() => expect(screen.getByText('Fri, Jan 1')).toBeTruthy())
    expect(document.querySelectorAll('[data-now-marker]').length).toBe(0)
    expect(document.querySelectorAll('[data-elapsed]').length).toBe(0)
  })
})
