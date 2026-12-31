// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'

// B-129: the left day-card column is 20rem (was 24rem), and the calendar's filter row
// is kept tight: no Clear of its own (the results panel has one), presets padded px-1.5.
// The one-line layout itself is checked in a real browser (scripts/screenshots.cjs).

describe('B-129 narrow left column, tight filter row', () => {
  it('the day column is w-80, not w-96', async () => {
    renderMock(<FreePage />)
    await screen.findByText(/Top picks/)
    const col = document.querySelector<HTMLElement>('[data-day-column]')!
    expect(col.className).toContain('w-80')
    expect(col.className).not.toContain('w-96')
  })

  it('an active query clears from the results panel, not from the filter row', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await screen.findByText(/Top picks/)
    await user.click(screen.getByRole('button', { name: 'This weekend' }))
    const row = document.querySelector<HTMLElement>('[data-filter-row]')!
    expect(within(row).queryByRole('button', { name: /clear/i })).toBeNull()
    expect(row.className).toContain('flex-wrap')
    await user.click(await screen.findByRole('button', { name: 'Clear query' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Clear query' })).toBeNull())
  })
})
