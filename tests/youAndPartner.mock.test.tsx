// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'
import { mockSettings } from '../src/api/mock'
import { DEFAULT_SETTINGS, parseSettingsImport, SETTINGS_VERSION } from '../src/store/settings'

// B-118 / Plan 35: You & Partner title, "Planned dates", one colour for the section's icons.
const PINK = /rgb\(236, 72, 153\)|#ec4899/i

describe('You & Partner section (B-118)', () => {
  it('titles both tabs "You & <partner>" and lists Planned dates with a filled heart', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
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

  it('draws date-rule and off-work markers on days in the marker colour', async () => {
    const user = userEvent.setup()
    const { container } = renderMock(<FreePage />)
    await screen.findByText(/Top picks/)
    await user.click(screen.getByRole('tab', { name: 'Layers' }))
    for (const row of ['partner-off', 'rule:date-nights']) {
      const toggle = document.querySelector<HTMLElement>(`[data-layer-row="${row}"]`)!
      if (toggle.getAttribute('aria-pressed') !== 'true') await user.click(toggle)
    }
    const expectPink = async (key: string) => {
      await waitFor(() => expect(container.querySelector(`[data-day-icon="${key}"]`), key).toBeTruthy())
      expect(container.querySelector(`[data-day-icon="${key}"]`)!.getAttribute('style'), key).toMatch(PINK)
    }
    await expectPink('dates')
    await expectPink('not-working')
    // The mock has no planned date in the viewed month, so the date-rule day
    // marker isn't covered here; its Layers icon (same FilledHeart + colour) is above.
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
