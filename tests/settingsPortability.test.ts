import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SETTINGS,
  SETTINGS_VERSION,
  parseSettingsImport,
  serializeSettings,
  type Settings,
} from '../src/store/settings'

const custom: Settings = {
  ...DEFAULT_SETTINGS,
  clientId: 'typed-by-hand.apps.googleusercontent.com',
  blockingCalendarIds: ['me@example.com', 'work@example.com'],
  workCalendarIds: ['work@example.com'],
  theme: 'light',
  windows: { evening: { start: '18:00', end: '22:00' } } as Settings['windows'],
  freeThreshold: 0.5,
  relationshipMode: true,
  partnerName: 'Sam',
  tokens: { accent: '#ff0000' },
  metricRules: [{ id: 'gym', name: 'Gym', keyword: 'gym', icon: '🏋️', matchDescription: true }],
}

const parse = (json: string, current: Settings = DEFAULT_SETTINGS) => parseSettingsImport(json, current)

describe('settings export/import (B-04)', () => {
  it('round-trips: export → import gives back the same settings', () => {
    const result = parse(serializeSettings(custom))
    expect(result).toEqual({ ok: true, settings: custom })
  })

  it('stamps the export with the current version', () => {
    expect(JSON.parse(serializeSettings(custom)).settingsVersion).toBe(SETTINGS_VERSION)
  })

  it('keeps a hand-entered clientId but omits an empty one', () => {
    expect(JSON.parse(serializeSettings(custom)).clientId).toBe(custom.clientId)
    expect(JSON.parse(serializeSettings({ ...custom, clientId: '' }))).not.toHaveProperty('clientId')
  })

  it('a file without a clientId keeps the current device’s one', () => {
    const current = { ...DEFAULT_SETTINGS, clientId: 'this-device' }
    const result = parse(serializeSettings({ ...custom, clientId: '' }), current)
    expect(result.ok && result.settings.clientId).toBe('this-device')
  })

  it('exports only settings keys (no token or other storage)', () => {
    for (const key of Object.keys(JSON.parse(serializeSettings(custom)))) {
      expect(DEFAULT_SETTINGS).toHaveProperty(key)
    }
  })

  it('migrates a legacy unversioned payload (colors → tokens)', () => {
    const legacy = JSON.stringify({ theme: 'light', colors: { accent: '#00ff00', bg: '#111' }, tokens: { bg: '#222' } })
    const result = parse(legacy)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settings.tokens).toEqual({ accent: '#00ff00', bg: '#222' })
    expect(result.settings).not.toHaveProperty('colors')
    expect(result.settings.settingsVersion).toBe(SETTINGS_VERSION)
    expect(result.settings.theme).toBe('light')
  })

  it('is lenient: drops unknown keys, defaults missing and wrong-typed ones', () => {
    const result = parse(JSON.stringify({ theme: 'light', bogus: 1, freeThreshold: 'high', windows: ['x'] }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settings).not.toHaveProperty('bogus')
    expect(result.settings.freeThreshold).toBe(DEFAULT_SETTINGS.freeThreshold)
    expect(result.settings.windows).toEqual(DEFAULT_SETTINGS.windows)
    expect(result.settings.dateEventTitle).toBe(DEFAULT_SETTINGS.dateEventTitle)
  })

  it.each([
    ['malformed JSON', '{ not json'],
    ['an array', '[1, 2]'],
    ['a string', '"hello"'],
    ['null', 'null'],
    ['an unrelated object', '{"foo": 1, "bar": 2}'],
  ])('rejects %s', (_label, json) => {
    const result = parse(json)
    expect(result.ok).toBe(false)
  })

  it('rejects a file from a newer version of the app', () => {
    const result = parse(JSON.stringify({ ...custom, settingsVersion: SETTINGS_VERSION + 1 }))
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/newer version/) })
  })
})
