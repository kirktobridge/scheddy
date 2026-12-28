// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import AvailabilityPanel from '../src/pages/settings/AvailabilityPanel'
import { useSettings, type Settings } from '../src/store/settings'

// B-47 / Plan 18: renamed Availability labels, each with a hover/focus explainer.
function Panel() {
  const [settings, update] = useSettings()
  return <AvailabilityPanel settings={settings} update={update} />
}

const renderPanel = (overrides: Partial<Settings> = {}) => renderMock(<Panel />, overrides)

const LABELS = [
  'Day segmentation',
  'Day starts at',
  'Planning horizon',
  'Minimum horizon',
  'Maximum horizon',
  'How open must a window be?',
  'All-day events block time',
  'Home days per week',
  'Home days can be back to back',
  'Balance today (hours)',
  'Hours in a workday',
  'Hours carried over from last year',
  'Accrual',
  'Pay date',
  'Hours that carry into a new year',
  'Carryover expiration date',
  'Words that mark PTO',
]

describe('Availability settings — names and explainers', () => {
  it('uses the new section names', () => {
    renderPanel()
    for (const title of ['Day segmentation', 'Availability window', 'Work location', 'PTO']) {
      expect(screen.getByRole('heading', { name: title })).toBeTruthy()
    }
    // B-50: the bank-holidays checkbox moved to a built-in calendar on the Calendars page.
    for (const old of ['Time windows', 'Leave balance', 'Time off', 'Words that mark time off', 'Show availability from', 'Carried-over days expire on', 'US bank holidays are days off']) {
      expect(screen.queryByText(old)).toBeNull()
    }
  })

  it('says PTO, never "time off" or "leave" as a noun, labels and explainers alike (B-59)', () => {
    renderPanel({ leaveAccrualPeriod: 'biweekly' })
    const text = document.body.textContent!
    expect(text).not.toMatch(/time off/i)
    // "Leave blank" and "leave you short" are the verb, which stays.
    expect(text.replace(/leave (blank|you short)/gi, '')).not.toMatch(/\bleave\b/i)
    expect(text).toMatch(/Words that mark PTO/)
  })

  it('gives every setting label a help cursor and an explainer that is hidden until hover', async () => {
    renderPanel({ leaveAccrualPeriod: 'biweekly' })
    for (const name of LABELS) {
      const label = screen.getByText(name, { selector: '[aria-describedby]' })
      expect(label.className).toContain('cursor-help')
      expect(label.getAttribute('tabindex')).toBe('0')
      const tip = document.getElementById(label.getAttribute('aria-describedby')!)!
      expect(tip.getAttribute('role')).toBe('tooltip')
      expect(tip.hidden).toBe(true)
      expect(tip.textContent!.length).toBeGreaterThan(20)
    }
  })

  it('shows the explainer on hover and on keyboard focus', async () => {
    const user = userEvent.setup()
    renderPanel()
    const label = screen.getByText('Day starts at', { selector: '[aria-describedby]' })
    const tip = () => document.getElementById(label.getAttribute('aria-describedby')!)!
    await user.hover(label)
    expect(tip().hidden).toBe(false)
    expect(tip().textContent).toMatch(/earliest hour/)
    await user.unhover(label)
    expect(tip().hidden).toBe(true)

    fireEvent.focus(label)
    expect(tip().hidden).toBe(false)
    fireEvent.blur(label)
    expect(tip().hidden).toBe(true)
  })

  it('moves the old section paragraphs into the explainers', () => {
    renderPanel()
    const tips = Array.from(document.querySelectorAll('[role="tooltip"]')).map((t) => t.textContent).join(' ')
    expect(tips).toMatch(/bill reminders and birthdays/)
    expect(tips).toMatch(/Mark horizon calendars in the Calendars tab/)
    expect(tips).toMatch(/built-in US bank holidays/)
    expect(tips).toMatch(/stay in this browser/)
    // The long grey paragraphs are gone from the panel body.
    expect(screen.queryByText(/bill reminders and birthdays/, { selector: 'p' })).toBeNull()
  })

  it('keeps controls named by their setting and wired to the same keys', async () => {
    const user = userEvent.setup()
    renderPanel({ blockAllDayEvents: false, leaveAccrualPeriod: 'biweekly' })
    const box = screen.getByRole('checkbox', { name: 'All-day events block time' }) as HTMLInputElement
    await user.click(box)
    expect(box.checked).toBe(true)

    expect(screen.getByLabelText('Pay date')).toBeTruthy()
    expect(screen.getByRole('combobox', { name: 'Day starts at' })).toBeTruthy()
  })
})

// B-49 / Plan 19: time off in hours; carry-over expiry is a date picker.
describe('Availability settings — time off in hours', () => {
  const stored = () => JSON.parse(localStorage.getItem('scheddy.settings') ?? '{}') as Partial<Settings>

  it('picks the carryover expiration on a calendar, like Pay date', () => {
    renderPanel({ leaveCarryExpiry: '2026-03-31' })
    const expiry = screen.getByLabelText('Carryover expiration date') as HTMLInputElement
    expect(expiry.type).toBe('date')
    expect(expiry.value).toBe('2026-03-31')
    fireEvent.change(expiry, { target: { value: '2027-04-15' } })
    expect(stored().leaveCarryExpiry).toBe('2027-04-15')
    const tip = document.getElementById(screen.getByText('Carryover expiration date', { selector: '[aria-describedby]' }).getAttribute('aria-describedby')!)!
    expect(tip.textContent).toMatch(/repeats every year/)
  })

  it('stores hours in a workday, defaulting to 8', async () => {
    const user = userEvent.setup()
    renderPanel()
    const input = screen.getByRole('textbox', { name: 'Hours in a workday' }) as HTMLInputElement
    expect(input.value).toBe('8')
    await user.clear(input)
    await user.type(input, '6')
    expect(stored().leaveHoursPerDay).toBe(6)
    expect(screen.getByRole('spinbutton', { name: 'Hours accrued each period' })).toBeTruthy()
  })
})

// B-48 / Plan 18: dropdowns replace sliders; panels share one width.
describe('Availability settings — dropdowns and layout', () => {
  const stored = () => JSON.parse(localStorage.getItem('scheddy.settings') ?? '{}') as Partial<Settings>
  const select = (name: string) => screen.getByRole('combobox', { name }) as HTMLSelectElement
  const optionTexts = (name: string) => Array.from(select(name).options).map((o) => o.textContent)

  it('has no sliders left', () => {
    renderPanel()
    expect(screen.queryAllByRole('slider')).toHaveLength(0)
  })

  it('offers the planned values and stores the same values the sliders did', async () => {
    const user = userEvent.setup()
    renderPanel({ dayStart: '08:00', minHorizonDays: 45, maxHorizonDays: 90, freeThreshold: 0.75, homeDaysPerWeek: 0 })

    expect(select('Day starts at').options).toHaveLength(24)
    expect(optionTexts('Day starts at')[0]).toBe('00:00')
    expect(optionTexts('Day starts at')[23]).toBe('23:00')
    await user.selectOptions(select('Day starts at'), '6')
    expect(stored().dayStart).toBe('06:00')

    expect(optionTexts('How open must a window be?')).toHaveLength(21)
    expect(select('How open must a window be?').value).toBe('75')
    await user.selectOptions(select('How open must a window be?'), '50')
    expect(stored().freeThreshold).toBe(0.5)

    expect(optionTexts('Home days per week')).toEqual(['None', '1 day', '2 days', '3 days', '4 days', '5 days'])
    await user.selectOptions(select('Home days per week'), '2')
    expect(stored().homeDaysPerWeek).toBe(2)
  })

  it('keeps the minimum horizon below the maximum', async () => {
    const user = userEvent.setup()
    renderPanel({ minHorizonDays: 45, maxHorizonDays: 90 })
    expect(optionTexts('Minimum horizon')).toEqual(['7 days', '14 days', '21 days', '30 days', '45 days', '60 days'])
    expect(optionTexts('Maximum horizon')).toEqual(['60 days', '90 days', '120 days', '180 days', '270 days', '365 days'])

    await user.selectOptions(select('Maximum horizon'), '60')
    expect(stored().maxHorizonDays).toBe(60)
    expect(optionTexts('Minimum horizon')).not.toContain('60 days')

    await user.selectOptions(select('Minimum horizon'), '7')
    expect(stored().minHorizonDays).toBe(7)
    expect(optionTexts('Maximum horizon')[0]).toBe('14 days')
  })

  it('shows a saved value that is not in the list as its own option', () => {
    renderPanel({ minHorizonDays: 50, maxHorizonDays: 100, freeThreshold: 0.73 })
    expect(select('Minimum horizon').value).toBe('50')
    expect(optionTexts('Minimum horizon')).toContain('50 days')
    expect(select('Maximum horizon').value).toBe('100')
    expect(select('How open must a window be?').value).toBe('73')
  })

  it('lays the panels out in equal fixed-width columns that stretch to one height', () => {
    renderPanel()
    const grid = screen.getByTestId('availability-panels')
    expect(grid.className).toContain('grid-cols-[repeat(auto-fill,minmax(min(100%,27rem),27rem))]')
    expect(grid.className).not.toContain('items-start')
    expect(grid.querySelectorAll(':scope > section')).toHaveLength(4)
  })
})
