// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'

async function waitForCanvas() {
  await waitFor(() => expect(screen.getByText(/Your next moves/)).toBeTruthy(), { timeout: 3000 })
}
const basket = () => screen.queryByRole('region', { name: 'Share times' })
const shareText = () => screen.getByTestId('share-text').textContent ?? ''

describe('B-18 "times that work" composer (mock mode, desktop)', () => {
  it('"Share these" seeds the basket from the idle picks and composes an "I\'m free" message', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await waitForCanvas()
    expect(basket()).toBeNull()

    await user.click(screen.getByRole('button', { name: /Share these/ }))

    expect(basket()).toBeTruthy()
    expect(shareText()).toMatch(/^I'm free .+\.$/)
    // Each slot is a removable chip; removing one shrinks the basket.
    const chips = within(basket()!).getAllByRole('button', { name: /^Remove / })
    expect(chips.length).toBeGreaterThan(0)
    await user.click(chips[0])
    expect(within(basket()!).queryAllByRole('button', { name: /^Remove / })).toHaveLength(chips.length - 1)

    // Clear empties and hides it.
    await user.click(within(basket()!).getByRole('button', { name: 'Clear' }))
    expect(basket()).toBeNull()
  })

  it('day card toggles add and remove single slots', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await waitForCanvas()

    // Open a top pick's day card.
    const rail = screen.getByText(/Your next moves/).closest('div') as HTMLElement
    await user.click(within(rail).getAllByText(/h free$/)[0].closest('button')!)
    // B-102: the card sits above next moves, so its slot toggles come first.
    const toggle = await waitFor(() => screen.getAllByRole('button', { name: /^Share (?!these)/ })[0])
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    await user.click(toggle)
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect(shareText()).toMatch(/^I'm free .+ \(.+\)\.$/)

    await user.click(toggle)
    expect(basket()).toBeNull()
  })

  it('"Both of us" query results compose a "We\'re free" message', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await waitForCanvas()

    await user.click(screen.getByRole('button', { name: /Both of us/ }))
    // "Next week" always sits inside the mock horizon (fixtures are relative to today).
    await user.click(screen.getByRole('button', { name: 'Next week' }))
    await screen.findByText('When are we both free?')

    await user.click(screen.getByRole('button', { name: 'Share all' }))
    expect(shareText()).toMatch(/^We're free /)
  })

  it('Copy puts the composed message on the clipboard', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await waitForCanvas()
    // userEvent.setup() installs its own clipboard stub; spy on it after setup.
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')

    await user.click(screen.getByRole('button', { name: /Share these/ }))
    await user.click(within(basket()!).getByRole('button', { name: 'Copy' }))

    expect(writeText).toHaveBeenCalledWith(shareText())
    expect(await within(basket()!).findByRole('button', { name: 'Copied' })).toBeTruthy()
  })
})
