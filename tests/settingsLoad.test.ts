// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

// The store reads localStorage once, at import, so each case loads a fresh module.
async function loadWith(blob: unknown) {
  localStorage.setItem('scheddy.settings', JSON.stringify(blob))
  vi.resetModules()
  return import('../src/store/settings')
}

afterEach(() => localStorage.clear())

describe('settings load from an old localStorage blob', () => {
  it('a v1 blob loads with its values kept and budgets defaulted (B-15)', async () => {
    const { getSettings, SETTINGS_VERSION } = await loadWith({
      settingsVersion: 1,
      theme: 'light',
      blockingCalendarIds: ['me@example.com'],
      holdTargetCalendarId: 'me@example.com',
      holdEventTitle: 'Protected',
    })
    const s = getSettings()
    expect(s.theme).toBe('light')
    expect(s.blockingCalendarIds).toEqual(['me@example.com'])
    expect(s.holdEventTitle).toBe('Protected')
    expect(s.budgets).toEqual([])
    expect(s.settingsVersion).toBe(SETTINGS_VERSION)
  })

  it('an unversioned blob still migrates colors → tokens on the way to v2', async () => {
    const { getSettings } = await loadWith({ colors: { accent: '#00ff00' } })
    expect(getSettings().tokens).toEqual({ accent: '#00ff00' })
    expect(getSettings().budgets).toEqual([])
  })

  it('a v2 blob moves dateCadenceDays onto the date rule (B-20 stage 2)', async () => {
    const { getSettings } = await loadWith({
      settingsVersion: 2,
      relationshipMode: true,
      dateRuleId: 'dn',
      dateCadenceDays: 10,
      metricRules: [{ id: 'dn', name: 'Dates', keyword: 'date', icon: '❤️', matchDescription: false }],
    })
    expect(getSettings().metricRules[0].cadence).toEqual({ every: 10, unit: 'days' })
    expect('dateCadenceDays' in getSettings()).toBe(false)
  })
})

describe('leaving mock mode', () => {
  it('restores the real settings whole, so mock budgets don’t leak into an older backup', async () => {
    const real = { settingsVersion: 1, theme: 'light', blockingCalendarIds: ['me@example.com'] }
    localStorage.setItem('scheddy.settings', JSON.stringify(real))
    vi.resetModules()
    const mock = await import('../src/api/mock')
    const store = await import('../src/store/settings')
    window.history.replaceState(null, '', '/?mock=1')
    mock.initMockMode()
    expect(store.getSettings().budgets.length).toBeGreaterThan(0)
    window.history.replaceState(null, '', '/?mock=0')
    mock.initMockMode()
    expect(store.getSettings().budgets).toEqual([])
    expect(store.getSettings().blockingCalendarIds).toEqual(['me@example.com'])
    window.history.replaceState(null, '', '/')
  })
})

describe('staying in mock mode (B-77)', () => {
  it('a saved mock partner name from before B-36 becomes "Robin", with or without ?mock=1', async () => {
    for (const url of ['/?mock=1', '/']) {
      localStorage.setItem('scheddy.mock', '1')
      localStorage.setItem('scheddy.settings', JSON.stringify({ settingsVersion: 1, relationshipMode: true, partnerName: 'Ana' }))
      vi.resetModules()
      const mock = await import('../src/api/mock')
      const store = await import('../src/store/settings')
      window.history.replaceState(null, '', url)
      mock.initMockMode()
      expect(store.getSettings().partnerName).toBe('Robin')
      expect(mock.isMockMode()).toBe(true)
    }
    window.history.replaceState(null, '', '/')
  })

  it('outside mock mode, a plain load leaves the partner name alone', async () => {
    localStorage.setItem('scheddy.settings', JSON.stringify({ settingsVersion: 1, partnerName: 'Ana' }))
    vi.resetModules()
    const mock = await import('../src/api/mock')
    const store = await import('../src/store/settings')
    window.history.replaceState(null, '', '/')
    mock.initMockMode()
    expect(store.getSettings().partnerName).toBe('Ana')
    expect(mock.isMockMode()).toBe(false)
  })
})
