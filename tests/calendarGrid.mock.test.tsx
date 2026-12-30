// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import { MOCK_CALENDARS } from '../src/api/mock'
import CalendarGrid from '../src/pages/settings/CalendarGrid'
import { getSettings, useSettings, type Settings } from '../src/store/settings'
import { BANK_HOLIDAYS_ID } from '../src/lib/builtinCalendars'

// B-122: the grid on its own, fed the live settings store.
function Grid() {
  const [settings, update] = useSettings()
  return <CalendarGrid calendars={MOCK_CALENDARS} settings={settings} update={update} />
}

const box = (label: string) => screen.getByRole('group', { name: label })
const list = () => screen.getByTestId('unused-list')
const cardIn = (label: string, id: string) => box(label).querySelector<HTMLElement>(`[data-card="${id}"]`)
const row = (id: string) => list().querySelector<HTMLElement>(`[data-calendar-row="${id}"]`)

const render = (overrides: Partial<Settings> = {}) => renderMock(<Grid />, overrides)

describe('CalendarGrid (B-122)', () => {
  it('reads each calendar\'s boxes from its switches', () => {
    render({ relationshipMode: true, partnerName: 'Robin' })
    const s = getSettings()
    // Whatever the mock's switches are, the grid matches calendarBoxes.
    expect(cardIn('Days off', BANK_HOLIDAYS_ID)).toBeTruthy()
    for (const id of s.blockingCalendarIds.filter((x) => !s.jointCalendarIds.includes(x))) {
      const label = s.workCalendarIds.includes(id) ? 'You, at work' : 'You, other plans'
      expect(cardIn(label, id)).toBeTruthy()
    }
  })

  it('has no partner or Both rows with relationship mode off', () => {
    render({ relationshipMode: false })
    expect(screen.queryByRole('group', { name: 'Both' })).toBeNull()
    expect(screen.getByRole('group', { name: 'You, at work' })).toBeTruthy()
  })

  it('click a list row, then a box → it goes there and leaves the list', async () => {
    const user = userEvent.setup()
    render({
      relationshipMode: true,
      partnerName: 'Robin',
      blockingCalendarIds: [],
      workCalendarIds: [],
      jointCalendarIds: [],
      partnerBlockingCalendarIds: [],
      partnerWorkCalendarIds: [],
      dayEventCalendarIds: [],
      horizonCalendarIds: [],
    })
    await user.click(row('mock-work')!)
    expect(box('You, at work').getAttribute('data-lit')).toBe('true')
    await user.click(box('You, at work'))
    expect(cardIn('You, at work', 'mock-work')).toBeTruthy()
    expect(row('mock-work')).toBeNull()
    const s = getSettings()
    expect(s.blockingCalendarIds).toContain('mock-work')
    expect(s.workCalendarIds).toContain('mock-work')
    expect(s.dayEventCalendarIds).toContain('mock-work')
  })

  it('Escape puts it back and nothing changes', async () => {
    const user = userEvent.setup()
    render({ blockingCalendarIds: [], workCalendarIds: [], dayEventCalendarIds: [] })
    const before = getSettings()
    await user.click(row('mock-personal')!)
    await user.keyboard('{Escape}')
    expect(box('You, other plans').getAttribute('data-lit')).toBeNull()
    await user.click(box('You, other plans'))
    expect(getSettings().blockingCalendarIds).toEqual(before.blockingCalendarIds)
  })

  it('moves a card between boxes: other plans → at work', async () => {
    const user = userEvent.setup()
    render({ blockingCalendarIds: ['mock-personal'], workCalendarIds: [], jointCalendarIds: [] })
    await user.click(cardIn('You, other plans', 'mock-personal')!)
    await user.click(box('You, at work'))
    expect(cardIn('You, at work', 'mock-personal')).toBeTruthy()
    expect(cardIn('You, other plans', 'mock-personal')).toBeNull()
  })

  it('a card dropped on the list leaves that box only', async () => {
    const user = userEvent.setup()
    render({
      blockingCalendarIds: ['mock-holidays'],
      workCalendarIds: ['mock-holidays'],
      holidayCalendarIds: ['mock-holidays'],
      dayOffCalendarIds: ['mock-holidays'],
    })
    await user.click(cardIn('Days off', 'mock-holidays')!)
    await user.click(list())
    expect(cardIn('Days off', 'mock-holidays')).toBeNull()
    expect(cardIn('You, at work', 'mock-holidays')).toBeTruthy()
  })

  it('US bank holidays only lights up Days off', async () => {
    const user = userEvent.setup()
    render({ relationshipMode: true })
    await user.click(cardIn('Days off', BANK_HOLIDAYS_ID)!)
    const lit = [...document.querySelectorAll('[data-lit]')].map((el) => el.getAttribute('data-box'))
    expect(lit).toEqual([])
    expect(within(box('You, at work')).queryByText('Drop here')).toBeNull()
  })
})
