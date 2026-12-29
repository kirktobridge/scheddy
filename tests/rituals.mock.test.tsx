// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'
import { pickOption, selectValue } from './helpers/select'
import SettingsPage from '../src/pages/SettingsPage'
import { MOCK_SETTINGS } from '../src/api/mock'
import { getSettings } from '../src/store/settings'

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
    const row = rowOf(await within(r).findByText('gym this week'))
    // B-97: the Gym rule's dumbbell icon sits before the label, not an emoji.
    expect(row.querySelector('[data-metric-icon="dumbbell"]')).toBeTruthy()
    const value = within(row).getByText('1/3')
    // B-74: the short detail, and a wide value that can't wrap or squeeze the label.
    expect(within(row).getByText('1 booked · next Sat 12/19')).toBeTruthy()
    expect(value.className).toContain('whitespace-nowrap')
    expect(value.className).toContain('shrink-0')
    expect(value.className).toContain('text-xl')
    // Planning selects the suggested day: the panel opens its day card.
    await userEvent.click(within(row).getByRole('button', { name: 'Plan' }))
    expect(await screen.findByText('Sat, Dec 19')).toBeTruthy()
  })

  it('Settings → Metrics edits a rule rhythm', async () => {
    const user = userEvent.setup()
    renderMock(<SettingsPage />)
    await user.click(screen.getAllByRole('button', { name: /Metrics/ }).at(-1)!)
    const gym = () => getSettings().metricRules.find((r) => r.id === 'gym')!
    const mode = () => screen.getAllByRole('combobox', { name: 'Gym rhythm' }).at(-1)!
    expect(selectValue(mode())).toBe('perWeek')
    const num = screen.getAllByRole('spinbutton', { name: 'Gym rhythm number' }).at(-1)!
    fireEvent.change(num, { target: { value: '4' } })
    expect(gym().cadence).toEqual({ every: 1, unit: 'weeks', count: 4 })
    await pickOption(user, mode(), 'everyDays')
    expect(gym().cadence).toEqual({ every: 4, unit: 'days' })
    await pickOption(user, mode(), 'none')
    expect(gym().cadence).toBeUndefined()
    expect(screen.queryAllByRole('spinbutton', { name: 'Gym rhythm number' })).toHaveLength(0)
  })

  it('B-73: the rhythm box can be emptied to type a new number, and caps at the max', async () => {
    const user = userEvent.setup()
    renderMock(<SettingsPage />)
    await user.click(screen.getAllByRole('button', { name: /Metrics/ }).at(-1)!)
    const gym = () => getSettings().metricRules.find((r) => r.id === 'gym')!
    const mode = () => screen.getAllByRole('combobox', { name: 'Gym rhythm' }).at(-1)!
    const num = () => screen.getAllByRole('spinbutton', { name: 'Gym rhythm number' }).at(-1) as HTMLInputElement
    expect(num().value).toBe('3')

    // Delete "3", type "5": the box stays empty in between and ends at 5, not 35.
    await user.clear(num())
    expect(num().value).toBe('')
    expect(gym().cadence).toEqual({ every: 1, unit: 'weeks', count: 3 })
    await user.type(num(), '5')
    expect(num().value).toBe('5')
    expect(gym().cadence).toEqual({ every: 1, unit: 'weeks', count: 5 })

    // Emptied and left: goes back to the saved value.
    await user.clear(num())
    await user.tab()
    expect(num().value).toBe('5')
    expect(gym().cadence).toEqual({ every: 1, unit: 'weeks', count: 5 })

    // Too many a week: capped at 10 on blur.
    await user.clear(num())
    await user.type(num(), '35')
    await user.tab()
    expect(num().value).toBe('10')
    expect(gym().cadence).toEqual({ every: 1, unit: 'weeks', count: 10 })

    // Every … weeks caps at 52, every … days at 365.
    await pickOption(user, mode(), 'everyWeeks')
    await user.clear(num())
    await user.type(num(), '99')
    await user.tab()
    expect(gym().cadence).toEqual({ every: 52, unit: 'weeks' })
    await pickOption(user, mode(), 'everyDays')
    await user.clear(num())
    await user.type(num(), '1000')
    await user.tab()
    expect(num().value).toBe('365')
    expect(gym().cadence).toEqual({ every: 365, unit: 'days' })

    // Switching to a smaller max caps the carried-over number too.
    await pickOption(user, mode(), 'perWeek')
    expect(gym().cadence).toEqual({ every: 1, unit: 'weeks', count: 10 })
    expect(num().value).toBe('10')
  })

  it('relationship mode: the date rule (14-day rhythm) has only its date row, no ritual row', async () => {
    renderMock(<FreePage />)
    const r = await rail()
    expect(within(r).getByText(/overdue for a date|to next date/)).toBeTruthy()
    expect(within(r).queryByText(/planned dates/i)).toBeNull()
  })

  it('solo: the date rule’s interval rhythm shows as a plain ritual row', async () => {
    renderMock(<FreePage />, { relationshipMode: false })
    const r = await rail()
    expect(within(r).getByText(/planned dates/i)).toBeTruthy()
    expect(within(r).queryByText(/overdue for a date|to next date|date cadence/)).toBeNull()
  })

  it('solo: a first rule that only stands in as the date rule keeps its ritual row', async () => {
    const callMom = { id: 'mom', name: 'Call mom', keyword: 'mom', icon: '', matchDescription: false, cadence: { every: 3, unit: 'weeks' as const } }
    renderMock(<FreePage />, { relationshipMode: false, dateRuleId: 'gone', metricRules: [callMom] })
    const r = await rail()
    expect(within(r).getByText('call mom is due')).toBeTruthy()
  })

  it('rules without a cadence get no rhythm row', async () => {
    renderMock(<FreePage />, { metricRules: MOCK_SETTINGS.metricRules!.map((r) => ({ ...r, cadence: undefined })) })
    const r = await rail()
    expect(within(r).queryByText(/gym this week/)).toBeNull()
  })
})
