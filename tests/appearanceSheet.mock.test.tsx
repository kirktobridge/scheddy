// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'
import { renderMock } from './helpers/mockApp'
import { getSettings } from '../src/store/settings'

// B-99: the quick Appearance panel beside the calendar.
const grid = () => document.querySelector<HTMLElement>('[data-free-finish]')!
const sheet = () => document.querySelector<HTMLElement>('[data-appearance-sheet]')

async function openPanel() {
  const user = userEvent.setup()
  renderMock(<App />)
  await screen.findByText(/Top picks/)
  await user.click(screen.getByRole('button', { name: 'Appearance' }))
  await waitFor(() => expect(sheet()).toBeTruthy())
  return { user, panel: within(sheet()!) }
}

describe('quick Appearance panel (B-99)', () => {
  it('a paintbrush next to refresh opens it, without dimming; the gear still goes to Settings', async () => {
    const { user, panel } = await openPanel()
    expect(panel.getByRole('heading', { name: 'Appearance' })).toBeTruthy()
    expect(document.querySelector('[data-slot="sheet-overlay"]')).toBeNull()
    // The calendar stays on the page behind it.
    expect(grid()).toBeTruthy()
    // Milky is the default; Daylight is the third choice (B-100).
    expect(panel.getByRole('button', { name: /Milky/ }).getAttribute('aria-pressed')).toBe('true')
    expect(panel.getByRole('button', { name: /^Daylight/ }).getAttribute('aria-pressed')).toBe('false')
    expect(panel.getAllByRole('button', { name: /^(None|Sky|Mint|Gold|Rose|Violet)$/ })).toHaveLength(6)

    await user.click(panel.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(sheet()).toBeNull())
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    await screen.findAllByRole('heading', { name: 'Settings' })
  })

  it('Glass with Sky shows on the calendar at once and is saved', async () => {
    const { user, panel } = await openPanel()
    await user.click(panel.getByRole('button', { name: /Glass/ }))
    expect(grid().dataset.freeFinish).toBe('glass')
    expect(grid().style.getPropertyValue('--milky-bg-light')).toContain('135deg')
    await user.click(panel.getByRole('button', { name: 'Sky' }))
    expect(grid().style.getPropertyValue('--milky-bg-light')).toContain('#4a9be0')
    expect(panel.getByRole('button', { name: 'Sky' }).getAttribute('aria-pressed')).toBe('true')
    // Saved: what a reload reads back.
    const stored = JSON.parse(localStorage.getItem('scheddy.settings')!)
    expect(stored).toMatchObject({ freeFinish: 'glass', freeTint: '#4a9be0' })
  })

  it('the tint colours free time and "You" in the day card, not the buttons', async () => {
    const { user, panel } = await openPanel()
    const accentBefore = getSettings().tokens['accent.primary']
    await user.click(panel.getByRole('button', { name: 'Mint' }))
    expect(grid().style.getPropertyValue('--milky-bg-light')).toContain('#2fae86')
    expect(getSettings().tokens['accent.primary']).toBe(accentBefore)
    expect(document.documentElement.style.getPropertyValue('--color-emerald-600')).not.toContain('2fae86')
    await user.click(document.querySelector<HTMLElement>('[data-date="2026-12-19"]')!)
    await waitFor(() => expect(document.querySelector('[data-you-free]')).toBeTruthy())
    for (const el of document.querySelectorAll<HTMLElement>('[data-you-free]')) {
      expect(el.style.backgroundColor).toBe('rgb(47, 174, 134)')
    }
    // None goes back to the default look.
    await user.click(panel.getByRole('button', { name: 'None' }))
    expect(getSettings().freeTint).toBe('')
  })

  it('a custom colour becomes the tint', async () => {
    const { user, panel } = await openPanel()
    await user.click(panel.getByRole('button', { name: 'Custom color' }))
    const input = (await screen.findByLabelText('Custom color: hex')) as HTMLInputElement
    const { fireEvent } = await import('@testing-library/react')
    fireEvent.change(input, { target: { value: '#123456' } })
    expect(getSettings().freeTint).toBe('#123456')
  })

  it('"All settings" opens Settings → Appearance, with the same choices', async () => {
    const { user, panel } = await openPanel()
    await user.click(panel.getByRole('button', { name: /Glass/ }))
    await user.click(panel.getByRole('button', { name: 'All settings' }))
    await waitFor(() => expect(location.hash).toContain('appearance'))
    await waitFor(() => expect(sheet()).toBeNull())
    // jsdom renders both the (frozen) mobile and the desktop Settings panels; take the desktop one.
    const section = (await screen.findAllByRole('heading', { name: 'Free time' })).at(-1)!.closest('section')!
    const s = within(section)
    expect(s.getByRole('button', { name: /Glass/ }).getAttribute('aria-pressed')).toBe('true')
    await user.click(s.getByRole('button', { name: 'Rose' }))
    expect(getSettings().freeTint).toBe('#dd5f88')
  })
})
