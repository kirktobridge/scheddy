// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'
import { MOCK_SETTINGS } from '../src/api/mock'

// Mock data is relative to today; pin Thu 2026-12-17 (week Sun 12/13 – Sat 12/19).
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-17T10:00:00'))
})
afterEach(() => vi.useRealTimers())

async function rail() {
  await screen.findByText(/Top picks/)
  return screen.getByRole('heading', { name: 'Defense' }).parentElement as HTMLElement
}
const rowOf = (el: HTMLElement) => el.closest('.rounded-xl') as HTMLElement

describe('B-20 rituals on the defense rail (mock mode)', () => {
  it('a "3 times a week" rule shows its count, the session booked ahead and a suggested day', async () => {
    renderMock(<FreePage />)
    const r = await rail()
    // The mock Gym rule is 3× a week; "Morning gym" is booked tomorrow (Fri 12/18).
    const row = rowOf(await within(r).findByText('🏋️ gym this week'))
    expect(within(row).getByText('1 of 3')).toBeTruthy()
    expect(within(row).getByText('1 booked ahead · next free: Sat 12/19')).toBeTruthy()
    // Planning selects the suggested day: the panel opens its day card.
    await userEvent.click(within(row).getByRole('button', { name: 'Plan' }))
    expect(await screen.findByText('Sat, Dec 19')).toBeTruthy()
  })

  it('rules without a cadence get no rhythm row', async () => {
    renderMock(<FreePage />, { metricRules: MOCK_SETTINGS.metricRules!.map((r) => ({ ...r, cadence: undefined })) })
    const r = await rail()
    expect(within(r).queryByText(/gym this week/)).toBeNull()
  })
})
