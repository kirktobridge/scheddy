// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import { MOCK_CALENDARS } from '../src/api/mock'
import CalendarsPanel from '../src/pages/settings/CalendarsPanel'
import { getSettings, useSettings, type Settings } from '../src/store/settings'
import { BANK_HOLIDAYS_ID } from '../src/lib/builtinCalendars'

// CalendarsPanel is prop-driven; this wrapper feeds it the live settings store.
function Panel() {
  const [settings, update] = useSettings()
  return <CalendarsPanel signedIn calendars={MOCK_CALENDARS} settings={settings} update={update} />
}

const renderPanel = (overrides: Partial<Settings> = {}) => renderMock(<Panel />, overrides)
const box = (label: string) => screen.getByRole('group', { name: label })

// B-122: the page is the "Time-Blocking Calendars" grid; its behaviour is in calendarGrid.mock.test.tsx.
describe('CalendarsPanel — the grid (B-122)', () => {
  it('shows the grid with Holds under it, not the old list', () => {
    renderPanel({ relationshipMode: true, partnerName: 'Robin' })
    expect(screen.getByTestId('calendar-grid')).toBeTruthy()
    expect(screen.getByText('Time-Blocking Calendars')).toBeTruthy()
    expect(screen.getByText('Holiday Calendars')).toBeTruthy()
    expect(screen.getByTestId('holds-strip')).toBeTruthy()
    expect(screen.queryByTestId('calendar-list')).toBeNull()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('places a calendar from the page by click', async () => {
    const user = userEvent.setup()
    renderPanel({ blockingCalendarIds: ['mock-personal'], workCalendarIds: [] })
    const work = document.querySelector<HTMLElement>('[data-calendar-row="mock-work"]')!
    await user.click(work)
    await user.click(box('You, Working Hours'))
    expect(getSettings().workCalendarIds).toEqual(['mock-work'])
    expect(getSettings().blockingCalendarIds).toContain('mock-work')
  })

  it('shows the built-in calendar even with no Google calendars', () => {
    renderMock(<CalendarsPanel signedIn calendars={[]} settings={getSettings()} update={() => {}} />)
    expect(box('Holiday Calendars').querySelector(`[data-card="${BANK_HOLIDAYS_ID}"]`)).toBeTruthy()
  })

  it('asks to sign in first, and says when calendars are loading', () => {
    const { unmount } = renderMock(
      <CalendarsPanel signedIn={false} calendars={null} settings={getSettings()} update={() => {}} />,
    )
    expect(screen.getByText(/Sign in on the Account page/)).toBeTruthy()
    unmount()
    renderMock(<CalendarsPanel signedIn calendars={null} settings={getSettings()} update={() => {}} />)
    expect(screen.getByText('Loading calendars…')).toBeTruthy()
  })
})
