// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import { optionTexts, pickOption } from './helpers/select'
import MetricsPanel from '../src/pages/settings/MetricsPanel'
import { useSettings } from '../src/store/settings'

// B-53 / Plan 23: plain labels with hover explainers on each keyword rule.
let latest: ReturnType<typeof useSettings>[0]
function Panel() {
  const [settings, update] = useSettings()
  latest = settings
  return <MetricsPanel settings={settings} update={update} blockingCalendars={null} />
}

const gym = () => latest.metricRules.find((r) => r.id === 'gym')!

describe('Metrics rule labels', () => {
  it('shows the three plain labels with a help cursor and a hidden explainer', () => {
    renderMock(<Panel />)
    for (const name of ['Always busy', 'All-day events', 'Rhythm']) {
      const labels = screen.getAllByText(name, { selector: '[aria-describedby]' })
      expect(labels.length).toBe(latest.metricRules.length)
      for (const label of labels) {
        expect(label.className).toContain('cursor-help')
        const tip = document.getElementById(label.getAttribute('aria-describedby')!)!
        expect(tip.getAttribute('role')).toBe('tooltip')
        expect(tip.hidden).toBe(true)
        expect(tip.textContent!.length).toBeGreaterThan(20)
      }
    }
  })

  it('drops the old long labels and option names', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />)
    const text = document.body.textContent!
    for (const old of ['Matching events block time', 'All-day matches', 'Rhythm:', 'Use global setting', 'Always block time', 'Never block time']) {
      expect(text).not.toContain(old)
    }
    const select = screen.getByRole('combobox', { name: 'Gym: All-day events' })
    expect(await optionTexts(user, select)).toEqual(['Use my all-day setting', 'Busy', 'Free'])
  })

  it('opens each explainer on hover and on focus', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />)
    const cases: [string, RegExp][] = [
      ['Always busy', /even ones Google shows as Free/],
      ['All-day events', /make that day busy or leave it free/],
      ['Rhythm', /like 3 times a week/],
    ]
    for (const [name, text] of cases) {
      const label = screen.getAllByText(name, { selector: '[aria-describedby]' })[0]
      const tip = () => document.getElementById(label.getAttribute('aria-describedby')!)!
      await user.hover(label)
      expect(tip().hidden).toBe(false)
      expect(tip().textContent).toMatch(text)
      await user.unhover(label)
      expect(tip().hidden).toBe(true)
      fireEvent.focus(label)
      expect(tip().hidden).toBe(false)
      fireEvent.blur(label)
      expect(tip().hidden).toBe(true)
    }
  })

  it('still sets blocking and allDay on the rule', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />)
    const box = screen.getByRole('switch', { name: 'Gym: Always busy' })
    expect(box.getAttribute('aria-checked')).toBe('false')
    await user.click(box)
    expect(gym().blocking).toBe(true)

    const select = screen.getByRole('combobox', { name: 'Gym: All-day events' })
    await pickOption(user, select, 'block')
    expect(gym().allDay).toBe('block')
    await pickOption(user, select, 'free')
    expect(gym().allDay).toBe('free')
    await pickOption(user, select, 'inherit')
    expect(gym().allDay).toBeUndefined()
  })
})

describe('Metrics page in the new look (B-106)', () => {
  it('gives each rule a card with its rhythm in words, then Top picks', () => {
    renderMock(<Panel />)
    const cards = [...document.querySelectorAll('[data-settings-card]')]
    expect(cards).toHaveLength(latest.metricRules.length + 1)
    expect(cards.at(-1)!.querySelector('h2')!.textContent).toBe('Top picks')
    const gymCard = document.querySelector('[data-metric-rule="gym"]')!
    expect(gymCard.textContent).toContain('3 times a week')
    for (const row of ['Name', 'Icon', 'Keywords', 'Search descriptions too', 'Calendars', 'Rhythm', 'Always busy', 'All-day events']) {
      expect(gymCard.textContent, row).toContain(row)
    }
  })

  it('Top picks steppers change the saved values within their ranges', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />, { freeSlotCount: 10, isolationWindowDays: 0, favorWeekends: false })
    const btn = (g: string, b: 'Fewer' | 'More') =>
      screen.getByRole('group', { name: g }).querySelector(`button[aria-label="${b}"]`) as HTMLButtonElement
    expect(btn('Days to star', 'More').disabled).toBe(true)
    await user.click(btn('Days to star', 'Fewer'))
    expect(latest.freeSlotCount).toBe(9)
    expect(btn('Spacing, in days', 'Fewer').disabled).toBe(true)
    await user.click(btn('Spacing, in days', 'More'))
    expect(latest.isolationWindowDays).toBe(1)
    await user.click(screen.getByRole('switch', { name: 'Favor weekends' }))
    expect(latest.favorWeekends).toBe(true)
  })
})
