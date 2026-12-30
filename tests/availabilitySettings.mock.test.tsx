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
  'Need another part, like lunch?',
  'Day starts at',
  'At least',
  'At most',
  'A part must be at least',
  'All-day events block time',
  // B-106: Work and PTO takes the picture's shorter labels; the boxes keep their full names.
  'Location',
  'Home days a week',
  'Home days can be back to back',
  'Balance',
  'Hours in a workday',
  'From last year',
  'You earn',
  'Pay date',
  'Most you can carry',
  'Expires every year on',
  'Words',
]

describe('Availability settings — names and explainers', () => {
  it('uses the new section names', () => {
    renderPanel()
    // B-106: Availability takes the picture's panel names.
    for (const title of ['Parts of the day', 'What counts as free', 'How far ahead to look', 'Where you work', 'Carrying over', 'PTO balance', 'How it builds up', 'Finding PTO on your calendar']) {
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
    expect(text).toMatch(/Finding PTO on your calendar/)
  })

  it('explains the balance is as of the start of today (B-71)', () => {
    renderPanel()
    const label = screen.getByText('Balance', { selector: '[aria-describedby]' })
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
    const tip = document.getElementById(screen.getByText('Expires every year on', { selector: '[aria-describedby]' }).getAttribute('aria-describedby')!)!
    expect(tip.textContent).toMatch(/repeats every year/)
  })

  it('shows the expiry as month and day after "Expires every year on", and updates it on a new pick (B-68, B-106)', () => {
    renderPanel({ leaveCarryExpiry: '2026-03-31' })
    const text = () => screen.getByTestId('carry-expiry-text').textContent
    expect(text()).toBe('Mar 31')
    expect(document.body.textContent).not.toMatch(/2026-03-31|03\/31\/2026/)
    fireEvent.change(screen.getByLabelText('Carryover expiration date'), { target: { value: '2027-04-15' } })
    expect(text()).toBe('Apr 15')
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

  it('has three segments with words, Onsite / Hybrid / Remote, as in the picture (B-106)', () => {
    renderPanel({ workLocation: 'hybrid' })
    const group = screen.getByRole('group', { name: 'Where you work' })
    const buttons = Array.from(group.querySelectorAll('button'))
    expect(buttons.map((b) => b.textContent)).toEqual(['Onsite', 'Hybrid', 'Remote'])
    expect(btn('Hybrid').getAttribute('aria-pressed')).toBe('true')
    expect(btn('Onsite').getAttribute('aria-pressed')).toBe('false')
  })

  it('shows the home-day settings only on Hybrid, keeping their values across switches', async () => {
    const user = userEvent.setup()
    const homeDays = () => screen.queryByRole('group', { name: 'Home days per week' })
    renderPanel({ workLocation: 'hybrid', homeDaysPerWeek: 2, homeDaysBackToBack: false })
    expect(homeDays()).toBeTruthy()
    expect(screen.getByRole('switch', { name: 'Home days can be back to back' })).toBeTruthy()

    for (const other of ['Onsite', 'Remote']) {
      await user.click(btn(other))
      expect(stored().workLocation).toBe(other.toLowerCase())
      expect(homeDays()).toBeNull()
      expect(screen.queryByRole('switch', { name: 'Home days can be back to back' })).toBeNull()
    }

    await user.click(btn('Hybrid'))
    expect(screen.getByTestId('home-days').textContent).toBe('2')
    expect(screen.getByRole('switch', { name: 'Home days can be back to back' }).getAttribute('aria-checked')).toBe('false')
    expect(stored()).toMatchObject({ workLocation: 'hybrid', homeDaysPerWeek: 2, homeDaysBackToBack: false })
  })

  it('steps home days between 1 and 5 with − and + (B-106)', async () => {
    const user = userEvent.setup()
    renderPanel({ workLocation: 'hybrid', homeDaysPerWeek: 1 })
    const fewer = btn('Fewer home days') as HTMLButtonElement
    const more = btn('More home days') as HTMLButtonElement
    expect(fewer.disabled).toBe(true)
    for (let n = 2; n <= 5; n++) {
      await user.click(more)
      expect(stored().homeDaysPerWeek).toBe(n)
      expect(screen.getByTestId('home-days').textContent).toBe(String(n))
    }
    expect(more.disabled).toBe(true)
    await user.click(fewer)
    expect(stored().homeDaysPerWeek).toBe(4)
  })

  it('hides "back to back" when home days per week is None (B-68)', () => {
    renderPanel({ workLocation: 'hybrid', homeDaysPerWeek: 0 })
    expect(screen.getByTestId('home-days').textContent).toBe('None')
    expect(screen.queryByRole('switch', { name: 'Home days can be back to back' })).toBeNull()
  })

  it('picks the accrual period with Month / Two weeks; Two weeks shows the pay date (B-106)', async () => {
    const user = userEvent.setup()
    renderPanel({ leaveAccrualPeriod: 'month' })
    const group = screen.getByRole('group', { name: 'Accrual period' })
    expect([...group.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Month', 'Two weeks'])
    expect(screen.queryByLabelText('Pay date')).toBeNull()
    await user.click(btn('Two weeks'))
    expect(stored().leaveAccrualPeriod).toBe('biweekly')
    expect(screen.getByLabelText('Pay date')).toBeTruthy()
    await user.click(btn('Month'))
    expect(stored().leaveAccrualPeriod).toBe('month')
  })

  it('switching to Hybrid with no home days sets one', async () => {
    const user = userEvent.setup()
    renderPanel({ workLocation: 'onsite', homeDaysPerWeek: 0 })
    await user.click(btn('Hybrid'))
    expect(stored()).toMatchObject({ workLocation: 'hybrid', homeDaysPerWeek: 1 })
  })

  it('explains what each one means for PTO', () => {
    renderPanel()
    const label = screen.getByText('Location', { selector: '[aria-describedby]' })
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
    // B-106: "8:00 am", as in the picture; the stored value is unchanged.
    expect(hours[0]).toBe('12:00 am')
    expect(hours[8]).toBe('8:00 am')
    expect(hours[12]).toBe('12:00 pm')
    expect(hours[23]).toBe('11:00 pm')
    await pickOption(user, select('Day starts at'), '6')
    expect(stored().dayStart).toBe('06:00')

    expect(await opts('A part must be at least')).toHaveLength(21)
    expect(value('A part must be at least')).toBe('75')
    await pickOption(user, select('A part must be at least'), '50')
    expect(stored().freeThreshold).toBe(0.5)
    // B-60 / B-106: home days are a 1–5 stepper now (tested with the work location).
  })

  it('keeps the minimum horizon below the maximum', async () => {
    const user = userEvent.setup()
    const opts = (name: string) => optionTexts(user, select(name))
    renderPanel({ minHorizonDays: 45, maxHorizonDays: 90 })
    expect(await opts('At least')).toEqual(['7 days', '14 days', '21 days', '30 days', '45 days', '60 days'])
    expect(await opts('At most')).toEqual(['60 days', '90 days', '120 days', '180 days', '270 days', '365 days'])

    await pickOption(user, select('At most'), '60')
    expect(stored().maxHorizonDays).toBe(60)
    expect(await opts('At least')).not.toContain('60 days')

    await pickOption(user, select('At least'), '7')
    expect(stored().minHorizonDays).toBe(7)
    expect((await opts('At most'))[0]).toBe('14 days')
  })

  it('shows a saved value that is not in the list as its own option', async () => {
    const user = userEvent.setup()
    renderPanel({ minHorizonDays: 50, maxHorizonDays: 100, freeThreshold: 0.73 })
    expect(value('At least')).toBe('50')
    expect(selectText(select('At least'))).toBe('50 days')
    expect(await optionTexts(user, select('At least'))).toContain('50 days')
    expect(value('At most')).toBe('100')
    expect(value('A part must be at least')).toBe('73')
  })

  it('shows a saved free threshold of 65% as 65%, not the nearest option (B-106)', () => {
    renderPanel({ freeThreshold: 0.65 })
    expect(value('A part must be at least')).toBe('65')
    expect(selectText(select('A part must be at least'))).toBe('65%')
  })

  it('splits into Availability (three panels) and Work and PTO (two panels), 24rem columns, up to three (B-104, B-106, B-123)', () => {
    renderPanel()
    const avail = screen.getByTestId('availability-panels')
    const work = screen.getByTestId('work-panels')
    for (const grid of [avail, work]) {
      expect(grid.className).toContain('@min-[49.25rem]:grid-cols-[repeat(2,minmax(0,24rem))]')
      expect(grid.className).toContain('@min-[74.5rem]:grid-cols-[repeat(3,minmax(0,24rem))]')
      expect(grid.className).toContain('items-start')
    }
    // B-123: the right-hand stack dissolves into its own columns once three fit.
    expect(avail.children[1].className).toContain('@min-[74.5rem]:contents')
    const titles = (g: HTMLElement) => [...g.querySelectorAll('section h2')].map((h) => h.textContent)
    // B-106: Parts of the day on the left; the other two stacked on the right.
    // "How far ahead to look" carries its hover explainer's text too.
    const a = titles(avail)
    expect(a).toHaveLength(3)
    expect(a[0]).toBe('Parts of the day')
    expect(a[1]).toBe('What counts as free')
    expect(a[2]).toMatch(/^How far ahead to look/)
    expect(avail.children).toHaveLength(2)
    // B-106: Where you work and Carrying over left; balance, build-up and words right.
    expect(titles(work)).toEqual(['Where you work', 'Carrying over', 'PTO balance', 'How it builds up', 'Finding PTO on your calendar'])
    expect(work.children).toHaveLength(2)
  })
})

// B-106: the Parts of the day panel.
describe('Availability settings — parts of the day (B-106)', () => {
  const stored = () => JSON.parse(localStorage.getItem('scheddy.settings') ?? '{}') as Partial<Settings>

  it('draws the parts side by side with the first start and last end under them', () => {
    renderPanel({
      windows: { morning: { start: '08:00', end: '12:00' }, afternoon: { start: '12:00', end: '17:00' }, evening: { start: '17:00', end: '22:00' } },
    })
    const strip = document.querySelector('[data-parts-strip]')!
    expect(strip.getAttribute('aria-hidden')).toBe('true')
    const parts = [...strip.firstElementChild!.children] as HTMLElement[]
    expect(parts.map((p) => p.textContent)).toEqual(['morning', 'afternoon', 'evening'])
    expect(parts.map((p) => p.style.flexGrow)).toEqual(['240', '300', '300'])
    expect(strip.lastElementChild!.textContent).toBe('8am10pm')
  })

  it('adds a part by name through "Add part", and a part can still be removed', async () => {
    const user = userEvent.setup()
    renderPanel()
    await user.click(screen.getByRole('button', { name: 'Add part' }))
    await user.type(screen.getByRole('textbox', { name: 'New part name' }), 'lunch{Enter}')
    expect(stored().windows?.lunch).toEqual({ start: '09:00', end: '10:00' })
    expect(screen.getByRole('button', { name: 'Add part' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Remove lunch' }))
    expect(stored().windows?.lunch).toBeUndefined()
  })
})
