// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'
import { renderMock } from './helpers/mockApp'
import { getSettings } from '../src/store/settings'
import { DEFAULT_DAYLIGHT } from '../src/lib/freeFill'
import { hexToHsv } from '../src/lib/colorMix'

// B-116: a colour wheel in a popover replaces the native colour input.
const grid = () => document.querySelector<HTMLElement>('[data-free-finish]')!
const sheet = () => document.querySelector<HTMLElement>('[data-appearance-sheet]')
const wheel = () => document.querySelector<HTMLElement>('[data-color-wheel]')

async function openDaylight() {
  const user = userEvent.setup()
  renderMock(<App />, { freeFinish: 'daylight' })
  await screen.findByText(/Top picks/)
  await user.click(screen.getByRole('button', { name: 'Appearance' }))
  await waitFor(() => expect(sheet()).toBeTruthy())
  return { user, panel: within(sheet()!) }
}

describe('Colour wheel (B-116)', () => {
  it('Evening opens a wheel; typing a hex changes the stop and the gradient; Reset restores', async () => {
    const { user, panel } = await openDaylight()
    expect(sheet()!.querySelector('input[type="color"]')).toBeNull()
    await user.click(panel.getByRole('button', { name: 'Evening color' }))
    await waitFor(() => expect(wheel()).toBeTruthy())
    const w = within(wheel()!)
    expect(w.getByRole('slider', { name: 'Evening color: hue and saturation' })).toBeTruthy()
    expect(w.getByRole('slider', { name: 'Evening color: brightness' })).toBeTruthy()
    const hex = w.getByLabelText('Evening color: hex') as HTMLInputElement
    expect(hex.value).toBe(DEFAULT_DAYLIGHT.dark[3])

    // Without '#', upper case: saved as lowercase #rrggbb, live.
    fireEvent.change(hex, { target: { value: 'AA3366' } })
    expect(getSettings().daylightStops.dark[3]).toBe('#aa3366')
    expect(grid().style.getPropertyValue('--milky-bg-dark')).toContain('#aa3366')
    expect(panel.getByText('#aa3366')).toBeTruthy()

    // Anything invalid is ignored, and reverts when the field loses focus.
    fireEvent.change(hex, { target: { value: '#12' } })
    expect(getSettings().daylightStops.dark[3]).toBe('#aa3366')
    fireEvent.blur(hex)
    expect(hex.value).toBe('#aa3366')

    // Esc closes and keeps the colour.
    await user.keyboard('{Escape}')
    await waitFor(() => expect(wheel()).toBeNull())
    expect(getSettings().daylightStops.dark[3]).toBe('#aa3366')

    await user.click(panel.getByRole('button', { name: 'Reset' }))
    expect(getSettings().daylightStops.dark).toEqual(DEFAULT_DAYLIGHT.dark)
  })

  it('opening and closing without touching it leaves the saved colour alone', async () => {
    const { user, panel } = await openDaylight()
    const before = getSettings().daylightStops
    await user.click(panel.getByRole('button', { name: 'Morning color' }))
    await waitFor(() => expect(wheel()).toBeTruthy())
    await user.keyboard('{Escape}')
    await waitFor(() => expect(wheel()).toBeNull())
    expect(getSettings().daylightStops).toEqual(before)
  })

  it('arrow keys move hue/saturation on the wheel and brightness on the slider', async () => {
    const { user, panel } = await openDaylight()
    await user.click(panel.getByRole('button', { name: 'Midday color' }))
    await waitFor(() => expect(wheel()).toBeTruthy())
    const w = within(wheel()!)
    const start = hexToHsv(getSettings().daylightStops.dark[1])

    w.getByRole('slider', { name: /hue and saturation/ }).focus()
    await user.keyboard('{ArrowRight}')
    const turned = hexToHsv(getSettings().daylightStops.dark[1])
    expect(turned.h).toBeCloseTo((start.h + 5) % 360, 0)
    await user.keyboard('{ArrowDown}')
    expect(hexToHsv(getSettings().daylightStops.dark[1]).s).toBeCloseTo(start.s - 0.05, 1)

    const bright = w.getByRole('slider', { name: /brightness/ })
    bright.focus()
    await user.keyboard('{End}')
    expect(hexToHsv(getSettings().daylightStops.dark[1]).v).toBe(1)
    expect(bright.getAttribute('aria-valuenow')).toBe('100')
    await user.keyboard('{ArrowLeft}')
    expect(bright.getAttribute('aria-valuenow')).toBe('95')
  })

  it('the tint\'s Custom color uses the wheel too', async () => {
    const user = userEvent.setup()
    renderMock(<App />)
    await screen.findByText(/Top picks/)
    await user.click(screen.getByRole('button', { name: 'Appearance' }))
    await waitFor(() => expect(sheet()).toBeTruthy())
    await user.click(within(sheet()!).getByRole('button', { name: 'Custom color' }))
    await waitFor(() => expect(wheel()).toBeTruthy())
    fireEvent.change(within(wheel()!).getByLabelText('Custom color: hex'), { target: { value: '#2468ac' } })
    expect(getSettings().freeTint).toBe('#2468ac')
    expect(grid().style.getPropertyValue('--milky-bg-dark')).toContain('#2468ac')
  })
})
