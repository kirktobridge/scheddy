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
  'US bank holidays are days off',
  'Balance today (days)',
  'Of which carried over from last year',
  'Accrual',
  'Pay date',
  'Days that carry into a new year',
  'Carryover expiration date',
  'Words that mark time off',
]

describe('Availability settings — names and explainers', () => {
  it('uses the new section names', () => {
    renderPanel()
    for (const title of ['Day segmentation', 'Availability window', 'Work location', 'Time off']) {
      expect(screen.getByRole('heading', { name: title })).toBeTruthy()
    }
    for (const old of ['Time windows', 'Leave balance', 'Show availability from', 'Carried-over days expire on']) {
      expect(screen.queryByText(old)).toBeNull()
    }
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
    expect(tips).toMatch(/Sunday holiday moves to Monday/)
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

    const expiry = screen.getByRole('textbox', { name: 'Carryover expiration date' }) as HTMLInputElement
    await user.clear(expiry)
    await user.type(expiry, '04-15')
    expect(expiry.value).toBe('04-15')
    expect(screen.getByLabelText('Pay date')).toBeTruthy()
    expect(screen.getByRole('slider', { name: 'Day starts at' })).toBeTruthy()
  })
})
