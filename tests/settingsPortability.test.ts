import { describe, expect, it } from 'vitest'
import { newMonthlyRecords, parseHistoryImport, type MonthlyRecord } from '../src/lib/snapshots'
import { BANK_HOLIDAYS_ID } from '../src/lib/builtinCalendars'
import {
  DEFAULT_SETTINGS,
  SETTINGS_VERSION,
  leaveRules,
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
  metricRules: [{ id: 'gym', name: 'Gym', keyword: 'gym', icon: 'dumbbell', matchDescription: true }],
  budgets: [
    { id: 'b1', name: 'Evenings', window: 'evening', min: 2, per: 'week' },
    { id: 'b2', name: 'Weekend', window: 'clear-weekend', min: 1, per: 'month' },
  ],
}

const parse = (json: string, current: Settings = DEFAULT_SETTINGS) => parseSettingsImport(json, current)

describe('settings export/import (B-04)', () => {
  it('round-trips: export → import gives back the same settings', () => {
    const result = parse(serializeSettings(custom))
    expect(result).toEqual({ ok: true, settings: custom, history: [] })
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

  it('round-trips budgets through export/import (B-15)', () => {
    const result = parse(serializeSettings(custom))
    expect(result.ok && result.settings.budgets).toEqual(custom.budgets)
  })

  it('migrates a v1 payload (no budgets) to the current version with an empty list', () => {
    const v1 = JSON.stringify({ settingsVersion: 1, theme: 'light', holdEventTitle: 'Busy' })
    const result = parse(v1)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settings.budgets).toEqual([])
    expect(result.settings.holdEventTitle).toBe('Busy')
    expect(result.settings.settingsVersion).toBe(SETTINGS_VERSION)
  })

  describe('v2 → v3: dateCadenceDays folds into the date rule (B-20 stage 2)', () => {
    const rules = [
      { id: 'trips', name: 'Trips', keyword: 'trip', icon: '✈️', matchDescription: false },
      { id: 'dn', name: 'Date nights', keyword: 'date', icon: '❤️', matchDescription: false },
    ]
    const migrate = (extra: Record<string, unknown>) => {
      const result = parse(
        JSON.stringify({ settingsVersion: 2, relationshipMode: true, metricRules: rules, dateRuleId: 'dn', ...extra }),
      )
      if (!result.ok) throw new Error(result.error)
      return result.settings
    }

    it('gives the date rule an every-N-days cadence and drops the old key', () => {
      const s = migrate({ dateCadenceDays: 21 })
      expect(s.metricRules.find((r) => r.id === 'dn')?.cadence).toEqual({ every: 21, unit: 'days' })
      expect(s.metricRules.find((r) => r.id === 'trips')?.cadence).toBeUndefined()
      expect('dateCadenceDays' in s).toBe(false)
      expect(s.settingsVersion).toBe(SETTINGS_VERSION)
    })

    it('treats a missing key as the old default of 14 days', () => {
      expect(migrate({}).metricRules.find((r) => r.id === 'dn')?.cadence).toEqual({ every: 14, unit: 'days' })
    })

    it('leaves the rule without a rhythm when the nudge was off (0)', () => {
      expect(migrate({ dateCadenceDays: 0 }).metricRules.find((r) => r.id === 'dn')?.cadence).toBeUndefined()
    })

    it('keeps a rhythm the date rule already has', () => {
      const s = parse(
        JSON.stringify({
          settingsVersion: 2,
          dateRuleId: 'dn',
          dateCadenceDays: 21,
          metricRules: [{ ...rules[1], cadence: { every: 1, unit: 'weeks', count: 2 } }],
        }),
      )
      expect(s.ok && s.settings.metricRules[0].cadence).toEqual({ every: 1, unit: 'weeks', count: 2 })
    })

    it('falls back to a date-looking rule when dateRuleId is stale', () => {
      const s = migrate({ dateRuleId: 'gone', dateCadenceDays: 10 })
      expect(s.metricRules.find((r) => r.id === 'dn')?.cadence).toEqual({ every: 10, unit: 'days' })
    })

    it('never gives a non-date first rule a rhythm when nothing looks like a date', () => {
      const s = migrate({ dateRuleId: 'gone', metricRules: [rules[0], { ...rules[0], id: 'gym', name: 'Gym', keyword: 'gym' }] })
      expect(s.metricRules.every((r) => r.cadence === undefined)).toBe(true)
    })

    it('adds no rhythm when relationship mode was off (the nudge never showed)', () => {
      const s = migrate({ relationshipMode: false })
      expect(s.metricRules.every((r) => r.cadence === undefined)).toBe(true)
    })

    const migrateDefaults = (extra: Record<string, unknown>) => {
      const result = parse(JSON.stringify({ settingsVersion: 2, ...extra }))
      if (!result.ok) throw new Error(result.error)
      return result.settings.metricRules.find((r) => r.id === 'date-nights')?.cadence
    }

    it('default rules: keep the 14-day rhythm only when the nudge was showing', () => {
      expect(migrateDefaults({ relationshipMode: true })).toEqual({ every: 14, unit: 'days' })
      expect(migrateDefaults({ relationshipMode: true, dateCadenceDays: 0 })).toBeUndefined()
      expect(migrateDefaults({ relationshipMode: false })).toBeUndefined()
      expect(migrateDefaults({})).toBeUndefined()
    })

    it('default rules: a custom number carries over', () => {
      expect(migrateDefaults({ relationshipMode: true, dateCadenceDays: 21 })).toEqual({ every: 21, unit: 'days' })
    })
  })

  describe('v3 → v4: time off in hours (B-49)', () => {
    const v3 = {
      settingsVersion: 3, leaveBalance: 10, leaveBalanceDate: '2026-12-01', leaveCarriedOver: 2.5,
      leaveAccrualAmount: 1.25, leaveCarryLimit: '5', leaveCarryExpiry: '03-31',
    }
    const migrate = (raw: Record<string, unknown>) => {
      const result = parse(JSON.stringify(raw))
      if (!result.ok) throw new Error(result.error)
      return result.settings
    }

    it('turns days into hours at 8 a day, once', () => {
      const s = migrate(v3)
      expect(s).toMatchObject({ leaveBalance: 80, leaveCarriedOver: 20, leaveAccrualAmount: 10, leaveCarryLimit: '40', leaveHoursPerDay: 8 })
      expect(s.settingsVersion).toBe(SETTINGS_VERSION)
      // Already v4: left alone.
      expect(migrate(JSON.parse(serializeSettings(s))).leaveBalance).toBe(80)
    })

    it('makes the MM-DD expiry a date this year', () => {
      expect(migrate(v3).leaveCarryExpiry).toBe('2026-03-31')
    })

    it('keeps blank or missing time off fields as they are', () => {
      const s = migrate({ settingsVersion: 3, theme: 'light', leaveCarryLimit: '', leaveCarryExpiry: '' })
      expect(s).toMatchObject({ leaveBalance: 0, leaveCarryLimit: '', leaveCarryExpiry: '' })
      expect(migrate({ settingsVersion: 3, theme: 'light' }).leaveBalance).toBe(0)
    })
  })

  it('drops malformed budgets but keeps good ones', () => {
    const result = parse(
      JSON.stringify({
        settingsVersion: 2,
        budgets: [
          { id: 'ok', name: 'Evenings', window: 'evening', min: 2.7, per: 'week' },
          { id: 'bad-per', name: 'x', window: 'evening', min: 1, per: 'year' },
          { id: 'zero', name: 'x', window: 'evening', min: 0, per: 'week' },
          { name: 'no id', window: 'evening', min: 1, per: 'week' },
          'junk',
        ],
      }),
    )
    expect(result.ok && result.settings.budgets).toEqual([
      { id: 'ok', name: 'Evenings', window: 'evening', min: 2, per: 'week' },
    ])
  })
})

const rec = (month: string, evenings = 3): MonthlyRecord => ({
  v: 1, month, perMetric: { evenings }, labels: { evenings: 'Evenings' }, computedAt: 1, source: 'close',
})

describe('history in the export (B-28)', () => {
  it('round-trips monthly records and omits the section when empty', () => {
    const s = custom
    const withH = JSON.parse(serializeSettings(s, [rec('2026-01')]))
    expect(parseHistoryImport(withH)).toEqual([rec('2026-01')])
    expect(JSON.parse(serializeSettings(s, [])).history).toBeUndefined()
    const r = parseSettingsImport(serializeSettings(s), s)
    expect(r.ok && r.history).toEqual([])
  })
  it('skips malformed entries', () => {
    expect(parseHistoryImport({ history: { monthly: [rec('2026-02'), { v: 1, month: 'x' }, null, { ...rec('2026-03'), perMetric: { a: 'b' } }] } })).toEqual([rec('2026-02')])
  })
  it('skips impossible month numbers, which would crash date math later', () => {
    const monthly = ['2025-00', '2025-13', '2025-12'].map((m) => rec(m))
    expect(parseHistoryImport({ history: { monthly } }).map((r) => r.month)).toEqual(['2025-12'])
  })
  it('existing record wins on conflict', () => {
    expect(newMonthlyRecords([rec('2026-01', 9)], [rec('2026-01'), rec('2026-02')]).map((r) => r.month)).toEqual(['2026-02'])
  })
})

describe('leave settings (B-41)', () => {
  it('round-trip through export/import and clamp home days to 0–5', () => {
    const s = { ...DEFAULT_SETTINGS, homeDaysPerWeek: 2, homeDaysBackToBack: false, dayOffCalendarIds: ['hol'] }
    const back = parse(serializeSettings(s))
    expect(back.ok && [back.settings.homeDaysPerWeek, back.settings.homeDaysBackToBack, back.settings.dayOffCalendarIds]).toEqual([2, false, ['hol']])
    const wild = parse(JSON.stringify({ homeDaysPerWeek: 9.5 }))
    expect(wild.ok && wild.settings.homeDaysPerWeek).toBe(5)
  })
})

describe('work location (B-60)', () => {
  it('old settings without it load as hybrid with home days, onsite without', () => {
    expect(parse(JSON.stringify({ settingsVersion: 5, homeDaysPerWeek: 2 }))).toMatchObject({ settings: { workLocation: 'hybrid' } })
    expect(parse(JSON.stringify({ settingsVersion: 5, homeDaysPerWeek: 0 }))).toMatchObject({ settings: { workLocation: 'onsite' } })
    expect(parse(JSON.stringify({ homeDaysPerWeek: 3, workLocation: 'moon' }))).toMatchObject({ settings: { workLocation: 'hybrid' } })
  })
  it('new users start onsite', () => {
    expect(DEFAULT_SETTINGS.workLocation).toBe('onsite')
  })
  it('round-trips through export/import, keeping hidden home-day values', () => {
    const s = { ...DEFAULT_SETTINGS, workLocation: 'remote' as const, homeDaysPerWeek: 2, homeDaysBackToBack: false }
    expect(parse(serializeSettings(s))).toMatchObject({ settings: { workLocation: 'remote', homeDaysPerWeek: 2, homeDaysBackToBack: false } })
  })
  it('gives the engine home days only on hybrid', () => {
    const base = { homeDaysPerWeek: 2, homeDaysBackToBack: false }
    expect(leaveRules({ ...base, workLocation: 'hybrid' })).toEqual(base)
    expect(leaveRules({ ...base, workLocation: 'onsite' }).homeDaysPerWeek).toBe(0)
    expect(leaveRules({ ...base, workLocation: 'remote' }).homeDaysPerWeek).toBe(0)
  })
})

describe('Day off calendars (B-50 migration)', () => {
  const v4 = (extra: Record<string, unknown>) => parse(JSON.stringify({ settingsVersion: 4, ...extra }))

  it('bank holidays checkbox on → the built-in calendar is Day off, and the checkbox is gone', () => {
    const r = v4({ holidayCalendarIds: ['hol'], bankHolidaysOff: true })
    expect(r.ok && r.settings.dayOffCalendarIds).toEqual([BANK_HOLIDAYS_ID])
    expect(r.ok && r.settings.holidayCalendarIds).toEqual(['hol'])
    expect(r.ok && 'bankHolidaysOff' in r.settings).toBe(false)
  })

  it('checkbox off → each holiday calendar is also Day off', () => {
    const r = v4({ holidayCalendarIds: ['hol', 'hol2'], bankHolidaysOff: false })
    expect(r.ok && r.settings.dayOffCalendarIds).toEqual(['hol', 'hol2'])
  })

  it('no holiday calendars and checkbox off → nothing is Day off', () => {
    const r = v4({})
    expect(r.ok && r.settings.dayOffCalendarIds).toEqual([])
  })

  it('new installs start with the built-in calendar as Day off, not Holiday notes', () => {
    expect(DEFAULT_SETTINGS.dayOffCalendarIds).toEqual([BANK_HOLIDAYS_ID])
    expect(DEFAULT_SETTINGS.holidayCalendarIds).toEqual([])
  })
})
