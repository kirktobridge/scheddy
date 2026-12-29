import { describe, expect, it } from 'vitest'
import { METRIC_ICONS, splitLegacyLabel, toMetricIcon } from '../src/lib/metricIcons'
import { DEFAULT_SETTINGS, SETTINGS_VERSION, parseSettingsImport } from '../src/store/settings'
import { matchRule } from '../src/lib/metrics'
import { yearReview } from '../src/lib/trends'
import type { MonthlyRecord } from '../src/lib/snapshots'

describe('saved emoji become the closest icon (B-97)', () => {
  // The plan's examples, unchanged.
  it.each([
    ['✈️', 'plane'],
    ['🏋️', 'dumbbell'],
    ['❤️', 'heart'],
    ['🍷', 'wine'],
  ])('%s → %s', (emoji, icon) => {
    expect(toMetricIcon(emoji)).toBe(icon)
  })

  it('no match gets a plain tag icon: 🦑 or a typed "GYM" → tag', () => {
    expect(toMetricIcon('🦑')).toBe('tag')
    expect(toMetricIcon('GYM')).toBe('tag')
    expect(toMetricIcon('')).toBe('tag')
    expect(toMetricIcon(undefined)).toBe('tag')
  })

  it('ignores variation selectors, skin tones and ZWJ tails', () => {
    expect(toMetricIcon('✈')).toBe('plane')
    expect(toMetricIcon('🏋🏽‍♀️')).toBe('dumbbell')
    expect(toMetricIcon('🚴‍♂️')).toBe('bike')
  })

  it('an icon name passes through unchanged', () => {
    for (const icon of METRIC_ICONS) expect(toMetricIcon(icon)).toBe(icon)
  })

  it('has a small set of about 20 icons, tag included', () => {
    expect(METRIC_ICONS.length).toBeGreaterThanOrEqual(18)
    expect(METRIC_ICONS.length).toBeLessThanOrEqual(26)
    expect(METRIC_ICONS).toContain('tag')
  })
})

describe('v5 → v6 settings migration (B-97)', () => {
  const v5 = (extra: Record<string, unknown>) => {
    const result = parseSettingsImport(JSON.stringify({ settingsVersion: 5, ...extra }), DEFAULT_SETTINGS)
    if (!result.ok) throw new Error(result.error)
    return result.settings
  }
  const rules = [
    { id: 'trips', name: 'Trips', keyword: 'trip', icon: '✈️', matchDescription: false },
    { id: 'gym', name: 'Gym', keyword: 'gym,workout', icon: '🏋️', matchDescription: true, cadence: { every: 1, unit: 'weeks', count: 3 } },
    { id: 'squid', name: 'Squid club', keyword: 'squid', icon: '🦑', matchDescription: false },
    { id: 'typed', name: 'Lifting', keyword: 'lift', icon: 'GYM', matchDescription: false },
  ]

  it('an older exported file with emoji imports, with the same matching', () => {
    const s = v5({ metricRules: rules })
    expect(s.settingsVersion).toBe(SETTINGS_VERSION)
    expect(s.metricRules.map((r) => r.icon)).toEqual(['plane', 'dumbbell', 'tag', 'tag'])
  })

  it('keeps every rule’s name and keywords', () => {
    const s = v5({ metricRules: rules })
    expect(s.metricRules.map(({ icon: _icon, ...r }) => r)).toEqual(rules.map(({ icon: _icon, ...r }) => r))
  })

  it('a saved title of exactly "Date ❤️" becomes "Date"', () => {
    expect(v5({ dateEventTitle: 'Date ❤️' }).dateEventTitle).toBe('Date')
  })

  it('a saved title "Dinner date" stays', () => {
    expect(v5({ dateEventTitle: 'Dinner date' }).dateEventTitle).toBe('Dinner date')
  })

  it('a new date event is titled "Date" by default', () => {
    expect(DEFAULT_SETTINGS.dateEventTitle).toBe('Date')
    expect(DEFAULT_SETTINGS.metricRules[0].icon).toBe('heart')
  })

  it('a current-version file with an emoji icon still draws an icon from the set', () => {
    const result = parseSettingsImport(
      JSON.stringify({ settingsVersion: SETTINGS_VERSION, metricRules: [{ ...rules[0], icon: '🍷' }] }),
      DEFAULT_SETTINGS,
    )
    expect(result.ok && result.settings.metricRules[0].icon).toBe('wine')
  })
})

describe('an event titled "Date" still counts as a date (B-97)', () => {
  it('matches the default date rule’s keyword "date"', () => {
    const rule = DEFAULT_SETTINGS.metricRules[0]
    const event = {
      id: 'e1',
      summary: 'Date',
      start: { dateTime: '2026-12-19T19:00:00-05:00' },
      end: { dateTime: '2026-12-19T22:00:00-05:00' },
    }
    expect(matchRule([event] as Parameters<typeof matchRule>[0], rule)).toHaveLength(1)
  })
})

describe('history labels saved with an emoji (B-97)', () => {
  it('splits "❤️ Date nights" into the heart icon and plain text', () => {
    expect(splitLegacyLabel('❤️ Date nights')).toEqual({ icon: 'heart', text: 'Date nights' })
    expect(splitLegacyLabel('🦑 Squid')).toEqual({ icon: 'tag', text: 'Squid' })
    expect(splitLegacyLabel('Unbooked evenings')).toEqual({ text: 'Unbooked evenings' })
  })

  it('a deleted rule’s year-view row shows its icon, not the emoji', () => {
    const records: MonthlyRecord[] = [
      {
        v: 1,
        month: '2026-11',
        perMetric: { evenings: 4, 'rule:old': 2 },
        labels: { evenings: 'Unbooked evenings', 'rule:old': '🏋️ Gym' },
        computedAt: 0,
        source: 'close',
      },
    ]
    const year = yearReview(records, '2026-11', [{ key: 'evenings', label: 'Unbooked evenings' }])
    const old = year.find((m) => m.key === 'rule:old')
    expect(old?.label).toBe('Gym')
    expect(old?.icon).toBe('dumbbell')
  })
})
