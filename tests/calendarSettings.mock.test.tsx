// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import { MOCK_CALENDARS } from '../src/api/mock'
import CalendarsPanel, {
  GROUP_HEADING,
  ROW_HOVER,
  ROW_PLAIN,
  ROW_SHADED,
} from '../src/pages/settings/CalendarsPanel'
import { getSettings, useSettings, type Settings } from '../src/store/settings'
import { BANK_HOLIDAYS_ID } from '../src/lib/builtinCalendars'

// CalendarsPanel is prop-driven; this wrapper feeds it the live settings store
// so a cell toggle (which calls updateSettings) re-renders with the new state.
function Panel() {
  const [settings, update] = useSettings()
  return <CalendarsPanel signedIn calendars={MOCK_CALENDARS} settings={settings} update={update} />
}

const renderPanel = (overrides: Partial<Settings> = {}) => renderMock(<Panel />, overrides)
const cell = (cal: string, col: string) => screen.getByLabelText(`${cal} — ${col}`)

describe('CalendarsPanel — grouped settings table', () => {
  it('renders all "You" column headers', () => {
    renderPanel()
    for (const label of ['Blocks time', 'Work', 'Holiday', 'Show events', 'All-day']) {
      expect(screen.getByRole('columnheader', { name: label })).toBeTruthy()
    }
  })

  it('shows relationship columns only when relationship mode is on', () => {
    const { unmount } = renderPanel({ relationshipMode: false })
    expect(screen.queryByRole('columnheader', { name: 'Partner busy' })).toBeNull()
    expect(screen.queryByRole('columnheader', { name: 'Joint' })).toBeNull()
    unmount()

    renderPanel({ relationshipMode: true })
    for (const label of ['Partner busy', 'Partner work', 'Joint']) {
      expect(screen.getByRole('columnheader', { name: label })).toBeTruthy()
    }
  })

  it('lists every calendar in exactly one row (no duplication in relationship mode)', () => {
    renderPanel({ relationshipMode: true })
    // Scoped to the role table — the Holds section's calendar picker lists names too.
    const table = screen.getByRole('table')
    for (const c of MOCK_CALENDARS) {
      expect(within(table).getAllByText(c.summary)).toHaveLength(1)
    }
  })

  it('clearing Blocks time strips the Work flag on the same row', async () => {
    const user = userEvent.setup()
    renderPanel()

    // mock-holidays starts with no personal roles.
    await user.click(cell('Holidays (mock)', 'Blocks time'))
    await user.click(cell('Holidays (mock)', 'Work'))
    expect(cell('Holidays (mock)', 'Work').getAttribute('aria-pressed')).toBe('true')

    await user.click(cell('Holidays (mock)', 'Blocks time'))
    expect(cell('Holidays (mock)', 'Work').getAttribute('aria-pressed')).toBe('false')
    expect((cell('Holidays (mock)', 'Work') as HTMLButtonElement).disabled).toBe(true)
  })

  it('marking Joint implies Partner busy', async () => {
    const user = userEvent.setup()
    renderPanel({ relationshipMode: true })

    expect(cell('Holidays (mock)', 'Partner busy').getAttribute('aria-pressed')).toBe('false')
    await user.click(cell('Holidays (mock)', 'Joint'))
    expect(cell('Holidays (mock)', 'Partner busy').getAttribute('aria-pressed')).toBe('true')
  })

  it('has a built-in US bank holidays row whose Day off toggles; busy-time columns are disabled (B-50)', async () => {
    const user = userEvent.setup()
    renderPanel({ relationshipMode: true, dayOffCalendarIds: [] })
    expect(screen.getByRole('columnheader', { name: 'Day off' })).toBeTruthy()
    // With no roles it sits in the (collapsed) Unused group like any calendar.
    await user.click(screen.getByRole('button', { name: /Unused/ }))
    const dayOff = cell('US bank holidays', 'Day off')
    expect(dayOff.getAttribute('aria-pressed')).toBe('false')
    await user.click(dayOff)
    expect(cell('US bank holidays', 'Day off').getAttribute('aria-pressed')).toBe('true')
    expect(getSettings().dayOffCalendarIds).toEqual([BANK_HOLIDAYS_ID])
    // Holiday notes may be ticked too; everything else is disabled on its row.
    expect((cell('US bank holidays', 'Holiday') as HTMLButtonElement).disabled).toBe(false)
    for (const col of ['Blocks time', 'Work', 'Show events', 'Horizon', 'All-day', 'Partner busy', 'Partner work', 'Joint']) {
      expect((cell('US bank holidays', col) as HTMLButtonElement).disabled, col).toBe(true)
    }
    // Never offered as somewhere to write holds.
    expect(within(screen.getByRole('combobox')).queryByText('US bank holidays')).toBeNull()
  })

  it('shows the built-in row even with no Google calendars', () => {
    renderMock(<CalendarsPanel signedIn calendars={[]} settings={getSettings()} update={() => {}} />)
    expect(cell('US bank holidays', 'Day off').getAttribute('aria-pressed')).toBe('true')
  })

  describe('banded rows (B-79)', () => {
    const four = {
      blockingCalendarIds: ['mock-personal', 'mock-work', 'mock-holidays', 'mock-us'],
      partnerBlockingCalendarIds: ['mock-partner'],
      relationshipMode: true,
    }
    const rowOf = (name: string) => within(screen.getByRole('table')).getByText(name).closest('tr')!
    const shaded = (name: string) => rowOf(name).hasAttribute('data-shaded')

    it('shades every other row, starting over in each group', () => {
      renderPanel(four)
      expect(shaded('Personal (mock)')).toBe(false)
      expect(shaded('Work (mock)')).toBe(true)
      expect(shaded('Holidays (mock)')).toBe(false)
      expect(shaded('Us (mock)')).toBe(true)
      // Blocking held 4 rows; the first row of "Other roles" is still plain.
      const otherHeading = screen.getByRole('button', { name: /Other roles/ }).closest('tr')!
      const firstOther = otherHeading.nextElementSibling as HTMLElement
      expect(firstOther.hasAttribute('data-shaded')).toBe(false)
      expect(firstOther.className).toContain(ROW_PLAIN)
      expect(rowOf('Work (mock)').className).toContain(ROW_SHADED)
    })

    it('shading follows the rows the search leaves', async () => {
      const user = userEvent.setup()
      renderPanel(four)
      // "l" keeps Personal and Holidays (the 1st and 3rd).
      await user.type(screen.getByPlaceholderText('Search calendars…'), 'l')
      expect(within(screen.getByRole('table')).queryByText('Work (mock)')).toBeNull()
      expect(shaded('Personal (mock)')).toBe(false)
      expect(shaded('Holidays (mock)')).toBe(true)
    })

    it('every calendar row highlights all the way across; headings do not', () => {
      renderPanel(four)
      for (const name of ['Personal (mock)', 'Work (mock)']) {
        const row = rowOf(name)
        expect(row.className).toContain(ROW_HOVER)
        // The sticky name cell takes its row's colour (incl. the hover) and stays solid.
        expect(row.querySelector('th')!.className).toContain('bg-inherit')
      }
      const heading = screen.getByRole('button', { name: /Blocking/ }).closest('tr')!
      expect(heading.className).toBe(GROUP_HEADING)
      expect(heading.className).not.toContain('hover:')
    })

    it('uses greys that differ from what is behind them, in both themes', () => {
      // Light: plain white < shaded slate-50 < hover slate-100 < heading slate-200.
      expect(ROW_PLAIN).toContain('bg-white')
      expect(ROW_SHADED).toContain('bg-slate-50')
      expect(ROW_HOVER).toContain('hover:bg-slate-100')
      expect(GROUP_HEADING).toContain('bg-slate-200')
      // Dark: the card is slate-800. Shaded, hover and heading all differ from it,
      // and from each other; every background is solid (no "/" opacity).
      const darkBg = (cls: string) => cls.match(/dark:(?:hover:)?bg-(\S+)/)![1]
      const darks = [ROW_SHADED, ROW_HOVER, GROUP_HEADING].map(darkBg)
      expect(new Set(darks).size).toBe(3)
      expect(darks).not.toContain('slate-800')
      for (const c of [ROW_PLAIN, ROW_SHADED, ROW_HOVER, GROUP_HEADING]) expect(c).not.toMatch(/bg-[^\s]*\/\d/)
      // Row lines and the partner divider no longer match the slate-800 card.
      renderPanel(four)
      const row = rowOf('Work (mock)')
      expect(row.className).toContain('dark:border-slate-700')
      expect(row.querySelector('td.border-l')!.className).toContain('dark:border-slate-600')
    })
  })

  it('starts the Unused group collapsed and expands on click', async () => {
    const user = userEvent.setup()
    // Strip every role so the non-primary calendars fall into "Unused".
    renderPanel({
      blockingCalendarIds: ['mock-personal'],
      workCalendarIds: [],
      holidayCalendarIds: [],
      dayEventCalendarIds: [],
      partnerBlockingCalendarIds: [],
      partnerWorkCalendarIds: [],
      jointCalendarIds: [],
      relationshipMode: false,
    })

    const unused = screen.getByRole('button', { name: /Unused/ })
    expect(unused.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText('Robin (mock)')).toBeNull()

    await user.click(unused)
    expect(unused.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText('Robin (mock)')).toBeTruthy()
  })
})
