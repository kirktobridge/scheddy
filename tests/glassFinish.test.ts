import { describe, expect, it } from 'vitest'
import {
  FREE_TINTS,
  contrastRatio,
  freeBackground,
  freeHoursColor,
  freeShadow,
  freeTextBackdrops,
  glassBackground,
  milkyBackground,
  hoursTextColor,
} from '../src/lib/freeFill'
import { hexToRgb } from '../src/lib/colorMix'
import { DEFAULT_SETTINGS, parseSettingsImport, serializeSettings, SETTINGS_VERSION } from '../src/store/settings'

// B-99: the Glass finish, the tint choices, and the saved finish.
const themes = ['light', 'dark'] as const
const tints = ['', '#ffff00', '#3b82f6', '#000000', '#ffffff', '#ec4899', '#10b981', '#fde047', ...FREE_TINTS.map((t) => t.color)]

describe('Glass free-time finish (B-99)', () => {
  it('keeps the free-hours number at 4.5:1 on every stop of every Glass tint, in both themes', () => {
    for (const theme of themes) {
      for (const tint of tints) {
        const text = hexToRgb(freeHoursColor('glass', tint, theme))
        for (const bg of freeTextBackdrops('glass', tint, theme)) {
          expect(contrastRatio(text, bg), `${theme} ${tint || 'none'}`).toBeGreaterThanOrEqual(4.5)
        }
      }
    }
  })

  it('tint #ffff00 in the light theme: "14h" is readable on Glass', () => {
    const text = hexToRgb(freeHoursColor('glass', '#ffff00', 'light'))
    for (const bg of freeTextBackdrops('glass', '#ffff00', 'light')) expect(contrastRatio(text, bg)).toBeGreaterThanOrEqual(4.5)
  })

  it('tones down only a tint that would leave the number unreadable (black on light)', () => {
    expect(glassBackground('#000000', 'light')).not.toContain('#000000 62%')
    for (const t of FREE_TINTS.filter((x) => x.color)) {
      expect(glassBackground(t.color, 'light')).toContain(`${t.color} 62%`)
    }
    // Dark: the mockup's 72% Mint leaves no readable number, so it is toned a step (90%).
    expect(glassBackground('#2fae86', 'dark')).toContain('#2fae86 65%')
    expect(glassBackground('#4a9be0', 'dark')).toContain('#4a9be0 72%')
  })

  it('uses the mockup values: a diagonal gradient and a crisp edge', () => {
    expect(glassBackground('#4a9be0', 'light')).toBe(
      'linear-gradient(135deg, color-mix(in srgb, #4a9be0 22%, transparent), color-mix(in srgb, #4a9be0 62%, transparent) 60%, color-mix(in srgb, #4a9be0 34%, transparent))',
    )
    expect(glassBackground('', 'dark')).toBe('linear-gradient(135deg, rgba(255,255,255,0.34), rgba(255,255,255,0.07) 60%, rgba(255,255,255,0.17))')
    expect(freeShadow('glass', 'light')).toContain('rgba(0,0,0,.18)')
  })

  it('Milky through the finish-aware helpers is exactly the B-98 look', () => {
    for (const theme of themes) {
      for (const tint of tints) {
        expect(freeBackground('milky', tint, theme)).toBe(milkyBackground(tint, theme))
        expect(freeHoursColor('milky', tint, theme)).toBe(hoursTextColor(tint, theme))
      }
    }
  })

  it('offers None, Sky, Mint, Gold, Rose and Violet', () => {
    expect(FREE_TINTS.map((t) => t.label)).toEqual(['None', 'Sky', 'Mint', 'Gold', 'Rose', 'Violet'])
  })
})

describe('saved finish (B-99)', () => {
  it('defaults to Milky', () => {
    expect(DEFAULT_SETTINGS.freeFinish).toBe('milky')
  })

  it('Glass with Sky survives an export and import', () => {
    const file = serializeSettings({ ...DEFAULT_SETTINGS, freeFinish: 'glass', freeTint: '#4a9be0' })
    expect(JSON.parse(file)).toMatchObject({ freeFinish: 'glass', freeTint: '#4a9be0' })
    const r = parseSettingsImport(file, DEFAULT_SETTINGS)
    expect(r.ok && r.settings.freeFinish).toBe('glass')
    expect(r.ok && r.settings.freeTint).toBe('#4a9be0')
  })

  it('a file from before this item imports as Milky with its other settings unchanged', () => {
    const r = parseSettingsImport(JSON.stringify({ settingsVersion: SETTINGS_VERSION, theme: 'dark', freeTint: '#2fae86' }), DEFAULT_SETTINGS)
    expect(r.ok && r.settings.freeFinish).toBe('milky')
    expect(r.ok && r.settings.freeTint).toBe('#2fae86')
    expect(r.ok && r.settings.theme).toBe('dark')
  })

  it('an unknown finish (e.g. Daylight before B-100) falls back to Milky', () => {
    const r = parseSettingsImport(JSON.stringify({ settingsVersion: SETTINGS_VERSION, freeFinish: 'daylight' }), DEFAULT_SETTINGS)
    expect(r.ok && r.settings.freeFinish).toBe('milky')
  })
})
