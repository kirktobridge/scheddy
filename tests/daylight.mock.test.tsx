// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'
import { renderMock } from './helpers/mockApp'
import { getSettings } from '../src/store/settings'
import { DAYLIGHT_PRESETS, DEFAULT_DAYLIGHT } from '../src/lib/freeFill'

// B-100: Daylight in the quick Appearance panel and on the calendar.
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

describe('Daylight finish (B-100)', () => {
  it('draws free time as slices of one sky and frosts busy time', async () => {
    const { user, panel } = await openPanel()
    await user.click(panel.getByRole('button', { name: /^Daylight/ }))
    expect(grid().dataset.freeFinish).toBe('daylight')
    expect(grid().style.getPropertyValue('--milky-bg-dark')).toContain('#e8b23a 5%')
    expect(grid().style.getPropertyValue('--milky-fill-dark')).toContain('16%')
    // A weekday in the demo: work 9–5, so the evening block is the bottom of the sky.
    const cell = document.querySelector<HTMLElement>('[data-date="2026-12-21"]')!
    const fill = cell.querySelector<HTMLElement>('[data-day-fill]')!
    expect(fill.classList.contains('milky-fill')).toBe(true)
    const blocks = [...cell.querySelectorAll<HTMLElement>('[data-free-block]')]
    expect(blocks.length).toBeGreaterThan(1)
    const last = blocks.at(-1)!
    expect(last.style.backgroundPosition).toBe('0px 100%')
    expect(parseFloat(last.style.backgroundSize.split(' ')[1])).toBeGreaterThan(100)
    expect(last.className).not.toContain('rounded')
    // The number still shows, the same as on Milky.
    expect(cell.querySelector('[data-free-hours]')?.textContent).toMatch(/^\d+(\.\d)?h$/)
  })

  it('hides the tint while on; back to Milky brings the earlier tint back', async () => {
    const { user, panel } = await openPanel()
    await user.click(panel.getByRole('button', { name: 'Mint' }))
    await user.click(panel.getByRole('button', { name: /^Daylight/ }))
    expect(panel.queryByRole('group', { name: 'Color tint' })).toBeNull()
    expect(panel.getByRole('group', { name: 'Gradient presets' })).toBeTruthy()
    await user.click(panel.getByRole('button', { name: /^Milky/ }))
    expect(panel.getByRole('button', { name: 'Mint' }).getAttribute('aria-pressed')).toBe('true')
    expect(grid().style.getPropertyValue('--milky-bg-dark')).toContain('#2fae86')
  })

  it('presets, a colour per part of the day, and Reset; each theme keeps its own', async () => {
    const { user, panel } = await openPanel()
    await user.click(panel.getByRole('button', { name: /^Daylight/ }))
    await user.click(panel.getByRole('button', { name: 'Sunset' }))
    expect(getSettings().daylightStops.dark).toEqual(DAYLIGHT_PRESETS[1].stops.dark)
    expect(panel.getByRole('button', { name: 'Sunset' }).getAttribute('aria-pressed')).toBe('true')
    // Morning set to green in dark → light keeps its own morning.
    await user.click(panel.getByRole('button', { name: 'Morning color' }))
    fireEvent.change(await screen.findByLabelText('Morning color: hex'), { target: { value: '#00aa00' } })
    expect(getSettings().daylightStops.dark[0]).toBe('#00aa00')
    expect(getSettings().daylightStops.light).toEqual(DEFAULT_DAYLIGHT.light)
    expect(grid().style.getPropertyValue('--milky-bg-dark')).toContain('#00aa00')
    expect(panel.getAllByRole('button', { name: /^(Morning|Midday|Afternoon|Evening) color$/ })).toHaveLength(4)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(document.querySelector('[data-color-wheel]')).toBeNull())
    await user.click(panel.getByRole('button', { name: 'Reset' }))
    expect(getSettings().daylightStops.dark).toEqual(DEFAULT_DAYLIGHT.dark)
    // Saved: what a reload reads back.
    expect(JSON.parse(localStorage.getItem('scheddy.settings')!)).toMatchObject({ freeFinish: 'daylight' })
  })

  it('the day card shows the same sky along "You"', async () => {
    const user = userEvent.setup()
    renderMock(<App />, { freeFinish: 'daylight', freeTint: '#2fae86' })
    await screen.findByText(/Top picks/)
    await user.click(document.querySelector<HTMLElement>('[data-date="2026-12-19"]')!)
    await waitFor(() => expect(document.querySelector('[data-you-free]')).toBeTruthy())
    for (const el of document.querySelectorAll<HTMLElement>('[data-you-free]')) {
      expect(el.style.getPropertyValue('--sky')).toContain('linear-gradient(90deg')
      expect(el.style.backgroundImage).toBe('var(--sky)')
      expect(el.style.backgroundColor).toBe('')
    }
  })
})
