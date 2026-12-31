// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'

// B-129: the left day-card column is 20rem (was 24rem), and the calendar's filter row
// is kept tight (presets px-1.5, smaller gaps) while keeping its Clear. The one-line layout
// itself (from ~1430px up) is checked in a real browser (scripts/screenshots.cjs).

describe('B-129 narrow left column, tight filter row', () => {
  it('the day column is w-80, not w-96', async () => {
    renderMock(<FreePage />)
    await screen.findByText(/Top picks/)
    const col = document.querySelector<HTMLElement>('[data-day-column]')!
    expect(col.className).toContain('w-80')
    expect(col.className).not.toContain('w-96')
  })

  it('the filter row keeps its own Clear, which clears an active query', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await screen.findByText(/Top picks/)
    const row = document.querySelector<HTMLElement>('[data-filter-row]')!
    expect(within(row).queryByRole('button', { name: 'Clear' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'This weekend' }))
    await user.click(await within(row).findByRole('button', { name: 'Clear' }))
    await waitFor(() => expect(within(row).queryByRole('button', { name: 'Clear' })).toBeNull())
    expect(screen.getByRole('button', { name: 'This weekend' }).getAttribute('aria-pressed')).toBe('false')
  })
})
