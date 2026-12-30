// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import { optionTexts } from './helpers/select'
import FreePage from '../src/pages/FreePage'
import MetricsPanel from '../src/pages/settings/MetricsPanel'
import RelationshipPanel from '../src/pages/settings/RelationshipPanel'
import { useSettings } from '../src/store/settings'

// B-97: metrics carry a line icon from a small set instead of an emoji.
let latest: ReturnType<typeof useSettings>[0]
function Panel() {
  const [settings, update] = useSettings()
  latest = settings
  return <MetricsPanel settings={settings} update={update} blockingCalendars={null} />
}

function RelPanel() {
  const [settings, update] = useSettings()
  return <RelationshipPanel settings={settings} update={update} calendars={null} />
}

const EMOJI =/\p{Extended_Pictographic}/u

describe('metric icon picker (B-97)', () => {
  it('replaces the emoji text box with a button showing the rule’s icon', () => {
    renderMock(<Panel />)
    expect(screen.queryByRole('textbox', { name: 'Icon' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Icon: Travel' }).querySelector('[data-metric-icon="plane"]')).toBeTruthy()
    // B-118: the date rule always draws the filled heart, so it has no picker.
    expect(screen.queryByRole('button', { name: 'Icon: Heart' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Icon: Fitness' })).toBeTruthy()
  })

  it('picking an icon saves it on that rule only', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />)
    await user.click(screen.getByRole('button', { name: 'Icon: Fitness' }))
    const grid = await screen.findByRole('group', { name: 'Icons' })
    expect(within(grid).getAllByRole('button').length).toBeGreaterThanOrEqual(18)
    expect(within(grid).getByRole('button', { name: 'Fitness' }).getAttribute('aria-pressed')).toBe('true')
    await user.click(within(grid).getByRole('button', { name: 'Coffee' }))
    expect(latest.metricRules.find((r) => r.id === 'gym')!.icon).toBe('coffee')
    expect(latest.metricRules.find((r) => r.id === 'trips')!.icon).toBe('plane')
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Icons' })).toBeNull())
    expect(screen.getByRole('button', { name: 'Icon: Coffee' })).toBeTruthy()
  })

  it('a new metric starts with the plain tag icon', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />)
    await user.click(screen.getByRole('button', { name: /Add metric/i }))
    expect(latest.metricRules.at(-1)!.icon).toBe('tag')
  })

  it('the "Date" events select shows the rule name without an emoji', async () => {
    const user = userEvent.setup()
    // B-104: the picker lives on You and [partner].
    renderMock(<RelPanel />, { relationshipMode: true })
    const select = screen.getByRole('combobox', { name: '"Date" events come from' })
    expect(select.textContent).toBe('Planned dates')
    expect(await optionTexts(user, select)).toEqual(['None', 'Trips', 'Planned dates', 'Gym'])
  })
})

describe('metric icons on the calendar page (B-97)', () => {
  it('Layers and Defense show line icons, not emoji, for each metric', async () => {
    renderMock(<FreePage />)
    await userEvent.setup().click(await screen.findByRole('tab', { name: 'Layers' }))
    const layers = screen.getByRole('heading', { name: 'Layers' }).parentElement!
    for (const [name, icon] of [
      ['Trips', 'plane'],
      ['Gym', 'dumbbell'],
    ]) {
      const row = await within(layers).findByRole('button', { name: new RegExp(`^${name}`) })
      expect(row.querySelector(`[data-metric-icon="${icon}"]`), name).toBeTruthy()
      expect(row.textContent).not.toMatch(EMOJI)
    }
    // B-118: the date rule draws the filled heart instead of its saved icon.
    const dates = await within(layers).findByRole('button', { name: /^Planned dates/ })
    expect(dates.querySelector('[data-layer-icon="rule:date-nights"]')).toBeTruthy()
    expect(dates.textContent).not.toMatch(EMOJI)
    const defense = document.querySelector('section[aria-label="Defense"]')!
    expect(defense.querySelector('[data-metric-icon="dumbbell"]')).toBeTruthy()
  })
})
