// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import { MOCK_CALENDARS } from '../src/api/mock'
import CalendarsPanel from '../src/pages/settings/CalendarsPanel'
import { getSettings, useSettings, type Settings } from '../src/store/settings'
import { BANK_HOLIDAYS_ID } from '../src/lib/builtinCalendars'

// CalendarsPanel is prop-driven; this wrapper feeds it the live settings store
// so a switch (which calls updateSettings) re-renders with the new state.
function Panel() {
  const [settings, update] = useSettings()
  return <CalendarsPanel signedIn calendars={MOCK_CALENDARS} settings={settings} update={update} />
}

const renderPanel = (overrides: Partial<Settings> = {}) => renderMock(<Panel />, overrides)
const list = () => screen.getByTestId('calendar-list')
const rowOf = (name: string) => within(list()).getByText(name).closest('button')!
const groupOf = (name: string) => rowOf(name).closest('[data-group]')!.getAttribute('data-group')
const sw = (cal: string, role: string) => screen.getByRole('switch', { name: `${cal} — ${role}` })
const on = (el: HTMLElement) => el.getAttribute('aria-checked') === 'true'
const pick = async (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(rowOf(name))

describe('CalendarsPanel — list with details (B-105)', () => {
  it('has no table any more', () => {
    renderPanel({ relationshipMode: true })
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('groups the mock calendars and names their roles', () => {
    renderPanel({ relationshipMode: true, partnerName: 'Robin' })
    expect(groupOf('Personal (mock)')).toBe('yours')
    expect(groupOf('Work (mock)')).toBe('yours')
    expect(groupOf('Holidays (mock)')).toBe('holidays')
    expect(groupOf('US bank holidays')).toBe('holidays')
    expect(within(rowOf('Work (mock)')).getByText('Blocks time, Work, Show events, Sets the horizon')).toBeTruthy()
    expect(within(rowOf('Holidays (mock)')).getByText('Holiday, Day off')).toBeTruthy()
    // Group headings, in the mockup's order.
    const headings = [...list().querySelectorAll('[data-group]')].map((g) => g.getAttribute('data-group'))
    expect(headings.indexOf('yours')).toBeLessThan(headings.indexOf('holidays'))
    expect(screen.getByRole('group', { name: 'Yours' })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Holidays and days off' })).toBeTruthy()
  })

  it('lists every calendar exactly once', () => {
    renderPanel({ relationshipMode: true, jointCalendarIds: ['mock-us'], partnerBlockingCalendarIds: ['mock-partner'] })
    for (const c of MOCK_CALENDARS) expect(within(list()).getAllByText(c.summary)).toHaveLength(1)
  })

  it('partner roles make the "You and [partner]" group, only with relationship mode on', () => {
    const p = { jointCalendarIds: ['mock-us'], partnerBlockingCalendarIds: ['mock-us', 'mock-partner'], partnerName: 'Robin' }
    const { unmount } = renderPanel({ ...p, relationshipMode: true })
    expect(screen.getByRole('group', { name: 'You and Robin' })).toBeTruthy()
    expect(groupOf('Us (mock)')).toBe('partner')
    expect(groupOf('Robin (mock)')).toBe('partner')
    expect(rowOf('Robin (mock)').textContent).toContain('Show events, Robin is busy')
    unmount()

    renderPanel({ ...p, relationshipMode: false })
    expect(screen.queryByRole('group', { name: 'You and Robin' })).toBeNull()
    // Their partner roles don't count: Show events keeps them in Yours.
    expect(groupOf('Us (mock)')).toBe('yours')
    expect(within(rowOf('Robin (mock)')).getByText('Show events')).toBeTruthy()
    expect(screen.queryByRole('switch', { name: /Robin is busy|Joint/ })).toBeNull()
  })

  it('clicking a row shows its switches beside the list', async () => {
    const user = userEvent.setup()
    renderPanel({ relationshipMode: true, partnerName: 'Robin' })
    // The first row is picked at first.
    expect(rowOf('Personal (mock)').getAttribute('aria-pressed')).toBe('true')
    await pick(user, 'Work (mock)')
    expect(rowOf('Work (mock)').getAttribute('aria-pressed')).toBe('true')
    expect(rowOf('Personal (mock)').getAttribute('aria-pressed')).toBe('false')
    const roles = screen.getByRole('group', { name: 'Work (mock) roles' })
    const names = within(roles).getAllByRole('switch').map((s) => s.getAttribute('aria-label'))
    expect(names).toEqual(
      [
        'Blocks time',
        'Work',
        'Holiday',
        'Day off',
        'Show events',
        'Sets the horizon',
        'All-day events block',
        'Robin is busy',
        "Robin's work",
        'Joint',
      ].map((r) => `Work (mock) — ${r}`),
    )
    expect(on(sw('Work (mock)', 'Work'))).toBe(true)
    expect(on(sw('Work (mock)', 'Holiday'))).toBe(false)
  })

  it('every switch has an explainer', async () => {
    renderPanel()
    expect(screen.getByRole('button', { name: 'About Blocks time' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'About Sets the horizon' })).toBeTruthy()
  })

  describe('search', () => {
    it('is always there; "hol" finds Holidays and US bank holidays', async () => {
      const user = userEvent.setup()
      renderPanel()
      await user.type(screen.getByRole('textbox', { name: 'Search calendars' }), 'hol')
      const names = [...list().querySelectorAll('[data-calendar-row]')].map(
        (b) => b.querySelector('.font-medium')!.textContent,
      )
      expect(names).toEqual(['Holidays (mock)', 'US bank holidays'])
      // The details follow the first match.
      expect(screen.getByRole('group', { name: 'Holidays (mock) roles' })).toBeTruthy()
    })

    it('shows a match in the closed "Not used" group', async () => {
      const user = userEvent.setup()
      renderPanel({ relationshipMode: false, dayEventCalendarIds: ['mock-personal'] })
      expect(screen.getByRole('button', { name: /Not used/ }).getAttribute('aria-expanded')).toBe('false')
      expect(within(list()).queryByText('Robin (mock)')).toBeNull()
      await user.type(screen.getByRole('textbox', { name: 'Search calendars' }), 'robin')
      expect(rowOf('Robin (mock)')).toBeTruthy()
      expect(groupOf('Robin (mock)')).toBe('unused')
    })

    it('says so when nothing matches', async () => {
      const user = userEvent.setup()
      renderPanel()
      await user.type(screen.getByRole('textbox', { name: 'Search calendars' }), 'zzz')
      expect(screen.getByText('No calendars match "zzz".')).toBeTruthy()
      expect(screen.queryByRole('switch', { name: /—/ })).toBeNull()
    })
  })

  it('"Not used" starts closed and opens on click', async () => {
    const user = userEvent.setup()
    renderPanel({ relationshipMode: false, dayEventCalendarIds: ['mock-personal'] })
    const unused = screen.getByRole('button', { name: /Not used/ })
    expect(unused.getAttribute('aria-expanded')).toBe('false')
    expect(within(list()).queryByText('Robin (mock)')).toBeNull()
    await user.click(unused)
    expect(unused.getAttribute('aria-expanded')).toBe('true')
    expect(rowOf('Robin (mock)')).toBeTruthy()
  })

  it('turning a role on moves the row to another group and keeps it selected', async () => {
    const user = userEvent.setup()
    renderPanel({ relationshipMode: false })
    await pick(user, 'Holidays (mock)')
    expect(groupOf('Holidays (mock)')).toBe('holidays')
    await user.click(sw('Holidays (mock)', 'Blocks time'))
    expect(groupOf('Holidays (mock)')).toBe('yours')
    expect(rowOf('Holidays (mock)').getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('group', { name: 'Holidays (mock) roles' })).toBeTruthy()
  })

  it('Work without Blocks time is greyed out; clearing Blocks time clears Work', async () => {
    const user = userEvent.setup()
    renderPanel()
    await pick(user, 'Holidays (mock)')
    expect((sw('Holidays (mock)', 'Work') as HTMLButtonElement).disabled).toBe(true)
    await user.click(sw('Holidays (mock)', 'Blocks time'))
    await user.click(sw('Holidays (mock)', 'Work'))
    expect(on(sw('Holidays (mock)', 'Work'))).toBe(true)
    await user.click(sw('Holidays (mock)', 'Blocks time'))
    expect(on(sw('Holidays (mock)', 'Work'))).toBe(false)
    expect((sw('Holidays (mock)', 'Work') as HTMLButtonElement).disabled).toBe(true)
  })

  it('marking Joint implies Partner is busy', async () => {
    const user = userEvent.setup()
    renderPanel({ relationshipMode: true, partnerName: 'Robin' })
    await pick(user, 'Holidays (mock)')
    expect(on(sw('Holidays (mock)', 'Robin is busy'))).toBe(false)
    await user.click(sw('Holidays (mock)', 'Joint'))
    expect(on(sw('Holidays (mock)', 'Robin is busy'))).toBe(true)
  })

  it('the built-in US bank holidays shows only Holiday and Day off (B-50)', async () => {
    const user = userEvent.setup()
    renderPanel({ relationshipMode: true, dayOffCalendarIds: [] })
    // With no roles it sits in the closed "Not used" group like any calendar.
    await user.click(screen.getByRole('button', { name: /Not used/ }))
    expect(groupOf('US bank holidays')).toBe('unused')
    await pick(user, 'US bank holidays')
    const roles = screen.getByRole('group', { name: 'US bank holidays roles' })
    expect(within(roles).getAllByRole('switch').map((s) => s.getAttribute('aria-label'))).toEqual([
      'US bank holidays — Holiday',
      'US bank holidays — Day off',
    ])
    await user.click(sw('US bank holidays', 'Day off'))
    expect(getSettings().dayOffCalendarIds).toEqual([BANK_HOLIDAYS_ID])
    expect(groupOf('US bank holidays')).toBe('holidays')
    expect(on(sw('US bank holidays', 'Day off'))).toBe(true)
    // Never offered as somewhere to write holds.
    expect(within(screen.getByRole('combobox')).queryByText('US bank holidays')).toBeNull()
  })

  it('shows the built-in calendar even with no Google calendars', () => {
    renderMock(<CalendarsPanel signedIn calendars={[]} settings={getSettings()} update={() => {}} />)
    expect(on(sw('US bank holidays', 'Day off'))).toBe(true)
  })

  it('keeps the Holds panel', () => {
    renderPanel()
    expect(screen.getByText('Add holds to')).toBeTruthy()
    expect(screen.getByText('Hold title')).toBeTruthy()
  })
})
