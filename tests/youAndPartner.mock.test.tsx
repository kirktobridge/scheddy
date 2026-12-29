// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'
import { mockSettings } from '../src/api/mock'
import { DEFAULT_SETTINGS, parseSettingsImport, SETTINGS_VERSION } from '../src/store/settings'

// B-118 / Plan 35: You & Partner title, "Planned dates", one colour for the section's icons.
// A non-default marker colour, so the checks prove the icons follow the setting
// rather than the old hard-coded pink (#ec4899).
const PINK = /rgb\(18, 171, 52\)|#12ab34/i
const withMarker = { tokens: { 'relationship.dateMarker': '#12ab34' } }

describe('You & Partner section (B-118)', () => {
  it('titles both tabs "You & <partner>" and lists Planned dates with a filled heart', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />, withMarker)
    await screen.findByText(/Top picks/)
    const partner = mockSettings().partnerName || 'Partner'
    const titles = () => [...document.querySelectorAll('[data-together] h3')].map((h) => h.textContent)
    expect(titles()).toContain(`You & ${partner}`)
    await user.click(screen.getByRole('tab', { name: 'Layers' }))
    expect(titles()).toContain(`You & ${partner}`)
    expect(titles().join()).not.toMatch(/You and/)

    const section = screen.getByRole('heading', { name: 'Layers' }).parentElement!.querySelector<HTMLElement>('[data-together]')!
    const planned = within(section).getByRole('button', { name: /^Planned dates/ })
    const heart = planned.querySelector<SVGElement>('[data-layer-icon="rule:date-nights"]')!
    expect(heart.querySelector('path')!.getAttribute('fill')).toBe('currentColor')
    expect(heart.getAttribute('style')).toMatch(PINK)
    // Date options keep the outline heart; every icon in the section is the same pink.
    for (const key of ['dates', 'overlap', 'partner-off', 'rule:date-nights']) {
      const icon = section.querySelector(`[data-layer-icon="${key}"]`)
      expect(icon, key).toBeTruthy()
      expect(icon!.getAttribute('style'), key).toMatch(PINK)
    }
    expect(section.querySelector('[data-layer-icon="dates"] path')!.getAttribute('fill')).not.toBe('currentColor')
  })

  const showLayers = async (rows: string[], overrides: Partial<typeof DEFAULT_SETTINGS> = {}) => {
    const user = userEvent.setup()
    const { container } = renderMock(<FreePage />, { ...withMarker, ...overrides })
    await screen.findByText(/Top picks/)
    await user.click(screen.getByRole('tab', { name: 'Layers' }))
    for (const row of rows) {
      const toggle = document.querySelector<HTMLElement>(`[data-layer-row="${row}"]`)!
      if (toggle.getAttribute('aria-pressed') !== 'true') await user.click(toggle)
    }
    const expectPink = async (key: string) => {
      await waitFor(() => expect(container.querySelector(`[data-day-icon="${key}"]`), key).toBeTruthy())
      expect(container.querySelector(`[data-day-icon="${key}"]`)!.getAttribute('style'), key).toMatch(PINK)
    }
    return { container, expectPink }
  }

  it('draws a planned date on its day as a filled heart in the marker colour', async () => {
    // Dec 20: the mock's past "Date night 🍷" (today − 17 = Dec 3) is in the viewed month.
    vi.setSystemTime(new Date('2026-12-20T10:00:00'))
    // Month metrics read the blocking calendars, and the mock keeps its dates on
    // the non-blocking "Us" calendar, so count that one as blocking here.
    const { container, expectPink } = await showLayers(['rule:date-nights'], {
      blockingCalendarIds: ['mock-personal', 'mock-work', 'mock-us'],
    })
    await expectPink('rule:date-nights')
    const planned = container.querySelector('[data-day-icon="rule:date-nights"]')!
    expect(planned.querySelector('path')!.getAttribute('fill')).toBe('currentColor')
  })

  it('draws date-option and off-work markers on days in the marker colour', async () => {
    const { container, expectPink } = await showLayers(['partner-off'])
    await expectPink('dates')
    await expectPink('not-working')
    // Off work is the briefcase with an X, not the coffee cup.
    expect(container.querySelector('[data-day-icon="not-working"]')!.getAttribute('class')).toMatch(/briefcase-x/)
  })
})

describe('"Date nights" → "Planned dates" on load (B-118)', () => {
  const load = (rules: { id: string; name: string }[]) => {
    const r = parseSettingsImport(
      JSON.stringify({
        settingsVersion: SETTINGS_VERSION,
        metricRules: rules.map((r) => ({ ...r, keyword: 'Date', icon: 'heart', matchDescription: false })),
      }),
      DEFAULT_SETTINGS,
    )
    if (!r.ok) throw new Error(r.error)
    return r.settings.metricRules.map((r) => r.name)
  }

  it('renames the untouched default and keeps the id', () => {
    expect(load([{ id: 'date-nights', name: 'Date nights' }])).toEqual(['Planned dates'])
  })

  it('leaves a name the user typed alone', () => {
    expect(load([{ id: 'date-nights', name: 'Our dates' }])).toEqual(['Our dates'])
  })

  it('the built-in default rule is called Planned dates', () => {
    expect(DEFAULT_SETTINGS.metricRules.find((r) => r.id === 'date-nights')!.name).toBe('Planned dates')
  })
})
