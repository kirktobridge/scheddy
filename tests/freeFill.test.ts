import { describe, expect, it } from 'vitest'
import { contrastRatio, hoursTextColor, milkyBackground, milkyBottomColor } from '../src/lib/freeFill'
import { hexToRgb } from '../src/lib/colorMix'
import { DEFAULT_SETTINGS, parseSettingsImport } from '../src/store/settings'

// B-98: the Milky finish and its free-hours number.
describe('Milky free-time finish (B-98)', () => {
  const themes = ['light', 'dark'] as const
  const tints = ['', '#ffff00', '#3b82f6', '#000000', '#ffffff', '#ec4899', '#10b981', '#fde047']

  it('keeps the free-hours number at 4.5:1 or better on every tint, in both themes', () => {
    for (const theme of themes) {
      for (const tint of tints) {
        const ratio = contrastRatio(hexToRgb(hoursTextColor(tint, theme)), milkyBottomColor(tint, theme))
        expect(ratio, `${theme} ${tint || 'none'}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('tint #ffff00 in the light theme: "14h" is dark and readable', () => {
    expect(hoursTextColor('#ffff00', 'light')).toBe('#0a0a0a')
  })

  it('no tint is grey Milky; a tint colours the block', () => {
    expect(milkyBackground('', 'light')).toBe('linear-gradient(180deg, #f8f8f8, #ebebeb)')
    expect(milkyBackground('', 'dark')).toBe('linear-gradient(180deg, rgba(255,255,255,.39), rgba(255,255,255,.26))')
    expect(milkyBackground('#3b82f6', 'light')).toContain('#3b82f6')
  })

  // B-117: the default grey is about 50% lighter; the number keeps the theme text colour.
  it('untinted grey is lighter and the hours number keeps the theme text colour', () => {
    expect(milkyBottomColor('', 'light')).toEqual([0xeb, 0xeb, 0xeb])
    expect(milkyBottomColor('', 'dark').map(Math.round)).toEqual([94, 94, 94])
    for (const theme of themes) {
      expect(hoursTextColor('', theme)).toBe(theme === 'light' ? '#0a0a0a' : '#fafafa')
      const ratio = contrastRatio(hexToRgb(hoursTextColor('', theme)), milkyBottomColor('', theme))
      expect(ratio, theme).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('free-time tint setting (B-98)', () => {
  const v6 = (tokens: Record<string, string>) => JSON.stringify({ settingsVersion: 6, theme: 'dark', tokens })

  it('a custom accent saved before this item becomes the free-time tint; the accent stays', () => {
    const r = parseSettingsImport(v6({ 'accent.primary': '#3b82f6' }), DEFAULT_SETTINGS)
    expect(r.ok && r.settings.freeTint).toBe('#3b82f6')
    expect(r.ok && r.settings.tokens['accent.primary']).toBe('#3b82f6')
  })

  it('no custom accent → no tint (grey Milky)', () => {
    const r = parseSettingsImport(v6({}), DEFAULT_SETTINGS)
    expect(r.ok && r.settings.freeTint).toBe('')
  })

  it('changing the accent later leaves the tint alone', () => {
    const r = parseSettingsImport(
      JSON.stringify({ settingsVersion: 7, tokens: { 'accent.primary': '#ff0000' }, freeTint: '#3b82f6' }),
      DEFAULT_SETTINGS,
    )
    expect(r.ok && r.settings.freeTint).toBe('#3b82f6')
  })

  it('a current file with no tint stays without one, and junk is dropped', () => {
    const none = parseSettingsImport(JSON.stringify({ settingsVersion: 7, tokens: { 'accent.primary': '#ff0000' } }), DEFAULT_SETTINGS)
    expect(none.ok && none.settings.freeTint).toBe('')
    const junk = parseSettingsImport(JSON.stringify({ settingsVersion: 7, freeTint: 'red' }), DEFAULT_SETTINGS)
    expect(junk.ok && junk.settings.freeTint).toBe('')
  })
})
