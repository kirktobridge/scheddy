// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'

// B-129: the left day-card column is 20rem (was 24rem).

describe('B-129 narrow left column', () => {
  it('the day column is w-80, not w-96', async () => {
    renderMock(<FreePage />)
    await screen.findByText(/Top picks/)
    const col = document.querySelector<HTMLElement>('[data-day-column]')!
    expect(col.className).toContain('w-80')
    expect(col.className).not.toContain('w-96')
  })

  // B-130: the filter row is gone; the Travel Planner opens in this column instead.
  it('the Travel Planner opens inside the day column', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await screen.findByText(/Top picks/)
    const col = document.querySelector<HTMLElement>('[data-day-column]')!
    await user.click(within(col).getByRole('button', { name: 'Travel Planner' }))
    await waitFor(() => expect(within(col).getByRole('region', { name: 'Travel Planner' })).toBeTruthy())
  })
})
