// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import MetricsPanel from '../src/pages/settings/MetricsPanel'
import RelationshipPanel from '../src/pages/settings/RelationshipPanel'
import { renderMock } from './helpers/mockApp'
import { optionTexts, pickOption, selectValue } from './helpers/select'
import { useSettings } from '../src/store/settings'

// B-72 / Plan 28: date nights come only from the rule picked in Settings.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-17T10:00:00'))
})
afterEach(() => vi.useRealTimers())

async function rail() {
  await screen.findByText(/Top picks/)
  return screen.getByRole('heading', { name: 'Defense' }).parentElement as HTMLElement
}

const callMom = {
  id: 'mom',
  name: 'Call mom',
  keyword: 'mom',
  icon: '',
  matchDescription: false,
  cadence: { every: 3, unit: 'weeks' as const },
}

describe('B-72 date rule on the Free view', () => {
  it('"Call mom, every 3 weeks" is never an overdue date (no first-rule fallback)', async () => {
    renderMock(<FreePage />, { dateRuleId: 'gone', metricRules: [callMom] })
    const r = await rail()
    expect(within(r).queryByText(/overdue for a date|to next date|date cadence/)).toBeNull()
    // It stays an ordinary ritual row.
    expect(within(r).getByText('call mom is due')).toBeTruthy()
    expect(screen.queryByText('Date options')).toBeNull()
  })

  it('None: no date row, no date candidates; the old date rule is a plain ritual', async () => {
    renderMock(<FreePage />, { dateRuleId: '' })
    const r = await rail()
    expect(within(r).queryByText(/overdue for a date|to next date|date cadence/)).toBeNull()
    expect(within(r).getByText(/planned dates/i)).toBeTruthy()
    expect(screen.queryByText('Date options')).toBeNull()
  })

  it('with the date rule picked, the date row and candidates show', async () => {
    renderMock(<FreePage />)
    const r = await rail()
    expect(within(r).getByText(/overdue for a date|to next date/)).toBeTruthy()
    expect(screen.getByText('Date options')).toBeTruthy()
  })
})

let latest: ReturnType<typeof useSettings>[0]
function Panel() {
  const [settings, update] = useSettings()
  latest = settings
  // B-104: the picker moved to You and [partner]; the "Date nights" tag stays on Metrics.
  return (
    <>
      <MetricsPanel settings={settings} update={update} blockingCalendars={null} />
      <RelationshipPanel settings={settings} update={update} calendars={null} />
    </>
  )
}

describe('B-72 date rule picker in Settings → You and [partner]', () => {
  const picker = () => screen.getByRole('combobox', { name: '"Date" events come from' })

  it('offers None first, sits at the top of Date picking and has an explainer', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />)
    const opts = await optionTexts(user, picker())
    expect(opts[0]).toBe('None')
    expect(opts).toHaveLength(latest.metricRules.length + 1)
    expect(selectValue(picker())).toBe('date-nights')
    // First control in the Date picking section.
    const section = screen.getByText('Date picking').closest('section') ?? screen.getByText('Date picking').parentElement!.parentElement!
    expect(within(section).getAllByRole('combobox')[0]).toBe(picker())
    const label = screen.getByText('"Date" events come from', { selector: '[aria-describedby]' })
    const tip = () => document.getElementById(label.getAttribute('aria-describedby')!)!
    await user.hover(label)
    expect(tip().textContent).toMatch(/Which rule's events count as dates/)
  })

  it('picking None saves an empty rule id and drops the "Date nights" tag', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />)
    const tags = () => document.querySelectorAll('[data-date-rule-tag]')
    expect(tags()).toHaveLength(1)
    // The tag sits on the chosen rule's row.
    expect((tags()[0].closest('[data-settings-card]')!.querySelector('input[placeholder="Metric name"]') as HTMLInputElement).value).toBe('Planned dates')
    expect(tags()[0].textContent).toBe('Planned dates')
    await pickOption(user, picker(), '')
    expect(latest.dateRuleId).toBe('')
    expect(selectValue(picker())).toBe('')
    expect(tags()).toHaveLength(0)
    await pickOption(user, picker(), 'gym')
    expect(latest.dateRuleId).toBe('gym')
    expect((tags()[0].closest('[data-settings-card]')!.querySelector('input[placeholder="Metric name"]') as HTMLInputElement).value).toBe('Gym')
  })
})
