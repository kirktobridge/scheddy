// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import { optionTexts, pickOption, selectText, selectValue } from './helpers/select'
import AvailabilityPanel, { WorkPanel } from '../src/pages/settings/AvailabilityPanel'
import { useSettings, type Settings } from '../src/store/settings'

// B-47 / Plan 18: renamed Availability labels, each with a hover/focus explainer.
function Panel() {
  const [settings, update] = useSettings()
  // B-104: Work location and PTO moved to their own page; these tests cover both.
  return (
    <>
      <AvailabilityPanel settings={settings} update={update} />
      <WorkPanel settings={settings} update={update} />
    </>
  )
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
  'Where you work',
  'Home days per week',
  'Home days can be back to back',
  'PTO balance (hours)',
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

  it('explains the balance is as of the start of today (B-71)', () => {
    renderPanel()
    const label = screen.getByText('PTO balance (hours)', { selector: '[aria-describedby]' })
    const tip = document.getElementById(label.getAttribute('aria-describedby')!)!
    expect(tip.textContent).toMatch(/as of the start of today/)
    expect(tip.textContent).toMatch(/PTO you take today or later comes out of it/)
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

  it('opens the explainer on click and by keyboard, not only on hover (B-96)', async () => {
    const user = userEvent.setup()
    renderPanel()
    const label = screen.getByText('Day starts at', { selector: '[aria-describedby]' })
    const tip = () => document.getElementById(label.getAttribute('aria-describedby')!)!
    // Click pins it open, even once the mouse leaves; a second click closes it.
    await user.click(label)
    await user.unhover(label)
    expect(tip().hidden).toBe(false)
    expect(label.getAttribute('aria-expanded')).toBe('true')
    await user.click(label)
    expect(tip().hidden).toBe(true)
    // Keyboard: Enter toggles, Escape closes.
    label.blur()
    await user.unhover(label)
    act(() => label.focus())
    await user.keyboard('{Enter}')
    expect(tip().hidden).toBe(false)
    await user.keyboard('{Escape}')
    expect(tip().hidden).toBe(true)
    await user.keyboard(' ')
    expect(tip().hidden).toBe(false)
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

  it('uses shadcn Switch and Input, no native checkboxes or bare inputs (B-96)', () => {
    const { container } = renderPanel({ workLocation: 'hybrid', homeDaysPerWeek: 2, leaveAccrualPeriod: 'biweekly' })
    expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(0)
    expect(container.querySelectorAll('[data-slot="switch"]').length).toBeGreaterThan(0)
    const boxes = Array.from(container.querySelectorAll('input'))
    expect(boxes.length).toBeGreaterThan(5)
    for (const box of boxes) expect(box.getAttribute('data-slot')).toBe('input')
  })

  it('keeps controls named by their setting and wired to the same keys', async () => {
    const user = userEvent.setup()
    renderPanel({ blockAllDayEvents: false, leaveAccrualPeriod: 'biweekly' })
    // B-96: a setting checkbox is now a Switch.
    const box = screen.getByRole('switch', { name: 'All-day events block time' })
    await user.click(box)
    expect(box.getAttribute('aria-checked')).toBe('true')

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

  it('shows the expiry as month and day, "every year", and updates it on a new pick (B-68)', () => {
    renderPanel({ leaveCarryExpiry: '2026-03-31' })
    const text = () => screen.getByTestId('carry-expiry-text').textContent
    expect(text()).toBe('Mar 31, every year')
    expect(document.body.textContent).not.toMatch(/2026-03-31|03\/31\/2026/)
    fireEvent.change(screen.getByLabelText('Carryover expiration date'), { target: { value: '2027-04-15' } })
    expect(text()).toBe('Apr 15, every year')
    fireEvent.change(screen.getByLabelText('Carryover expiration date'), { target: { value: '' } })
    expect(stored().leaveCarryExpiry).toBe('')
    expect(text()).toBe('Not set')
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

// B-68 / Plan 28: the balance's "As of" date.
describe('Availability settings — balance as of', () => {
  const asOf = () => screen.queryByTestId('balance-as-of')?.textContent ?? null

  it('names the balance "PTO balance" and shows a short "As of" date this year', () => {
    renderPanel({ leaveBalance: 40, leaveBalanceDate: '2026-12-01' })
    expect(screen.getByRole('textbox', { name: 'PTO balance (hours)' })).toBeTruthy()
    expect(asOf()).toBe('As of Dec 1')
  })

  it('adds the year when the balance date is from another year', () => {
    renderPanel({ leaveBalance: 40, leaveBalanceDate: '2025-12-27' })
    expect(asOf()).toBe('As of Dec 27, 2025')
  })

  it('moves to today when the balance is typed, and hides with tracking off', async () => {
    const user = userEvent.setup()
    renderPanel({ leaveBalance: 40, leaveBalanceDate: '2025-12-27' })
    const box = screen.getByRole('textbox', { name: 'PTO balance (hours)' })
    await user.clear(box)
    expect(asOf()).toBeNull()
    await user.type(box, '12')
    expect(asOf()).toBe('As of Dec 17')
  })
})

// B-69 / Plan 28: a balance typed in a new year clears last year's carry-over.
describe('Availability settings — new-year balance clears carry-over', () => {
  const stored = () => JSON.parse(localStorage.getItem('scheddy.settings') ?? '{}') as Partial<Settings>
  const NOTE = /Carried-over hours cleared for the new year/

  it('clears carried-over hours when the old balance is from last year, even after blanking the box', async () => {
    const user = userEvent.setup()
    renderPanel({ leaveBalance: 120, leaveBalanceDate: '2025-12-27', leaveCarriedOver: 16 })
    const balance = screen.getByRole('textbox', { name: 'PTO balance (hours)' })
    const carried = () => screen.getByRole('textbox', { name: 'Hours carried over from last year' }) as HTMLInputElement
    expect(carried().value).toBe('16')
    expect(screen.queryByText(NOTE)).toBeNull()
    await user.clear(balance)
    await user.type(balance, '40')
    const s = stored()
    expect(s.leaveBalance).toBe(40)
    expect(s.leaveBalanceDate).toBe('2026-12-17')
    expect(s.leaveCarriedOver).toBe(0)
    expect(carried().value).toBe('0')
    expect(screen.getByRole('status').textContent).toMatch(NOTE)
  })

  it('leaves carried-over hours alone when the balance is edited within the same year', async () => {
    const user = userEvent.setup()
    renderPanel({ leaveBalance: 120, leaveBalanceDate: '2026-03-01', leaveCarriedOver: 16 })
    const balance = screen.getByRole('textbox', { name: 'PTO balance (hours)' })
    await user.clear(balance)
    await user.type(balance, '40')
    expect(stored().leaveBalance).toBe(40)
    expect(stored().leaveCarriedOver).toBe(16)
    expect(screen.queryByText(NOTE)).toBeNull()
  })

  it('shows no note when there were no carried-over hours to clear', async () => {
    const user = userEvent.setup()
    renderPanel({ leaveBalance: 120, leaveBalanceDate: '2025-12-27', leaveCarriedOver: 0 })
    await user.type(screen.getByRole('textbox', { name: 'PTO balance (hours)' }), '5')
    expect(stored().leaveBalance).toBe(1205)
    expect(screen.queryByText(NOTE)).toBeNull()
  })
})

// B-60 / Plan 26: remote / hybrid / onsite icon toggle.
describe('Availability settings — work location toggle', () => {
  const stored = () => JSON.parse(localStorage.getItem('scheddy.settings') ?? '{}') as Partial<Settings>
  const btn = (name: string) => screen.getByRole('button', { name })

  it('has three icon buttons, onsite / hybrid / remote, with no words on them', () => {
    renderPanel({ workLocation: 'hybrid' })
    const group = screen.getByRole('group', { name: 'Where you work' })
    const buttons = Array.from(group.querySelectorAll('button'))
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Onsite', 'Hybrid', 'Remote'])
    expect(buttons.map((b) => b.title)).toEqual(['Onsite', 'Hybrid', 'Remote'])
    for (const b of buttons) {
      expect(b.textContent).toBe('')
      expect(b.querySelector('svg')).toBeTruthy()
    }
    expect(btn('Hybrid').getAttribute('aria-pressed')).toBe('true')
    expect(btn('Onsite').getAttribute('aria-pressed')).toBe('false')
  })

  it('shows the home-day settings only on Hybrid, keeping their values across switches', async () => {
    const user = userEvent.setup()
    renderPanel({ workLocation: 'hybrid', homeDaysPerWeek: 2, homeDaysBackToBack: false })
    expect(screen.getByRole('combobox', { name: 'Home days per week' })).toBeTruthy()
    expect(screen.getByRole('switch', { name: 'Home days can be back to back' })).toBeTruthy()

    for (const other of ['Onsite', 'Remote']) {
      await user.click(btn(other))
      expect(stored().workLocation).toBe(other.toLowerCase())
      expect(screen.queryByRole('combobox', { name: 'Home days per week' })).toBeNull()
      expect(screen.queryByRole('switch', { name: 'Home days can be back to back' })).toBeNull()
    }

    await user.click(btn('Hybrid'))
    expect(selectValue(screen.getByRole('combobox', { name: 'Home days per week' }))).toBe('2')
    expect(screen.getByRole('switch', { name: 'Home days can be back to back' }).getAttribute('aria-checked')).toBe('false')
    expect(stored()).toMatchObject({ workLocation: 'hybrid', homeDaysPerWeek: 2, homeDaysBackToBack: false })
  })

  it('hides "back to back" when home days per week is None (B-68)', () => {
    renderPanel({ workLocation: 'hybrid', homeDaysPerWeek: 0 })
    expect(selectText(screen.getByRole('combobox', { name: 'Home days per week' }))).toBe('None')
    expect(screen.queryByRole('switch', { name: 'Home days can be back to back' })).toBeNull()
  })

  it('switching to Hybrid with no home days sets one', async () => {
    const user = userEvent.setup()
    renderPanel({ workLocation: 'onsite', homeDaysPerWeek: 0 })
    await user.click(btn('Hybrid'))
    expect(stored()).toMatchObject({ workLocation: 'hybrid', homeDaysPerWeek: 1 })
  })

  it('explains what each one means for PTO', () => {
    renderPanel()
    const label = screen.getByText('Where you work', { selector: '[aria-describedby]' })
    const tip = document.getElementById(label.getAttribute('aria-describedby')!)!
    expect(tip.textContent).toMatch(/Onsite and Remote count every weekday away as a PTO day/)
    expect(tip.textContent).toMatch(/Hybrid doesn't count your home days/)
  })
})

// B-48 / Plan 18: dropdowns replace sliders; panels share one width.
describe('Availability settings — dropdowns and layout', () => {
  const stored = () => JSON.parse(localStorage.getItem('scheddy.settings') ?? '{}') as Partial<Settings>
  const select = (name: string) => screen.getByRole('combobox', { name })
  const value = (name: string) => selectValue(select(name))

  it('has no sliders left', () => {
    renderPanel()
    expect(screen.queryAllByRole('slider')).toHaveLength(0)
  })

  it('offers the planned values and stores the same values the sliders did', async () => {
    const user = userEvent.setup()
    const opts = (name: string) => optionTexts(user, select(name))
    renderPanel({ dayStart: '08:00', minHorizonDays: 45, maxHorizonDays: 90, freeThreshold: 0.75, workLocation: 'hybrid', homeDaysPerWeek: 1 })

    const hours = await opts('Day starts at')
    expect(hours).toHaveLength(24)
    expect(hours[0]).toBe('00:00')
    expect(hours[23]).toBe('23:00')
    await pickOption(user, select('Day starts at'), '6')
    expect(stored().dayStart).toBe('06:00')

    expect(await opts('How open must a window be?')).toHaveLength(21)
    expect(value('How open must a window be?')).toBe('75')
    await pickOption(user, select('How open must a window be?'), '50')
    expect(stored().freeThreshold).toBe(0.5)

    // B-60: 0 home days is what Onsite means, so Hybrid offers 1–5.
    expect(await opts('Home days per week')).toEqual(['1 day', '2 days', '3 days', '4 days', '5 days'])
    await pickOption(user, select('Home days per week'), '2')
    expect(stored().homeDaysPerWeek).toBe(2)
  })

  it('keeps the minimum horizon below the maximum', async () => {
    const user = userEvent.setup()
    const opts = (name: string) => optionTexts(user, select(name))
    renderPanel({ minHorizonDays: 45, maxHorizonDays: 90 })
    expect(await opts('Minimum horizon')).toEqual(['7 days', '14 days', '21 days', '30 days', '45 days', '60 days'])
    expect(await opts('Maximum horizon')).toEqual(['60 days', '90 days', '120 days', '180 days', '270 days', '365 days'])

    await pickOption(user, select('Maximum horizon'), '60')
    expect(stored().maxHorizonDays).toBe(60)
    expect(await opts('Minimum horizon')).not.toContain('60 days')

    await pickOption(user, select('Minimum horizon'), '7')
    expect(stored().minHorizonDays).toBe(7)
    expect((await opts('Maximum horizon'))[0]).toBe('14 days')
  })

  it('shows a saved value that is not in the list as its own option', async () => {
    const user = userEvent.setup()
    renderPanel({ minHorizonDays: 50, maxHorizonDays: 100, freeThreshold: 0.73 })
    expect(value('Minimum horizon')).toBe('50')
    expect(selectText(select('Minimum horizon'))).toBe('50 days')
    expect(await optionTexts(user, select('Minimum horizon'))).toContain('50 days')
    expect(value('Maximum horizon')).toBe('100')
    expect(value('How open must a window be?')).toBe('73')
  })

  it('splits into Availability (two panels) and Work and PTO (two panels), ~380px columns, at most two (B-104)', () => {
    renderPanel()
    const avail = screen.getByTestId('availability-panels')
    const work = screen.getByTestId('work-panels')
    for (const grid of [avail, work]) {
      expect(grid.className).toContain('xl:grid-cols-[repeat(2,minmax(0,24rem))]')
      expect(grid.className).toContain('items-start')
    }
    const titles = (g: HTMLElement) => [...g.querySelectorAll(':scope > section h2')].map((h) => h.textContent)
    // The Day segmentation heading carries its hover explainer's text too.
    const a = titles(avail)
    expect(a).toHaveLength(2)
    expect(a[0]).toMatch(/^Day segmentation/)
    expect(a[1]).toBe('Availability window')
    expect(titles(work)).toEqual(['Work location', 'PTO'])
  })
})
