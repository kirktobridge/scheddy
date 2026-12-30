import { describe, expect, it } from 'vitest'
import {
  cornerTokens,
  currentCorners,
  currentSpacing,
  currentText,
  snapAppearanceTokens,
} from '../src/lib/appearanceChoices'
import { markerColor } from '../src/lib/markerColors'
import { DEFAULT_SETTINGS, SETTINGS_VERSION, parseSettingsImport } from '../src/store/settings'

// B-107: three choices each for text size, spacing and corners.
const v7 = (extra: Record<string, unknown>) => JSON.stringify({ settingsVersion: 7, ...extra })
const imported = (extra: Record<string, unknown>) => {
  const r = parseSettingsImport(v7(extra), DEFAULT_SETTINGS)
  if (!r.ok) throw new Error(r.error)
  return r.settings
}

describe('size choices (B-107)', () => {
  it('saved values move to the nearest choice (the plan examples)', () => {
    expect(currentText(snapAppearanceTokens({ 'text.base': '1.1rem' }) as Record<string, string>)).toBe(1.15) // Large
    expect(currentText(snapAppearanceTokens({ 'text.base': '1.05rem' }) as Record<string, string>)).toBe(1) // Medium
    expect(currentSpacing(snapAppearanceTokens({ 'spacing.base': '0.4rem' }) as Record<string, string>)).toBe(0.29) // Roomy
    expect(currentCorners(snapAppearanceTokens({ 'radius.lg': '0.1rem' }) as Record<string, string>)).toBe(0) // Square
  })

  it('never changed → Medium, Normal and Round, written as no override', () => {
    expect(snapAppearanceTokens({})).toEqual({})
    expect(currentText({})).toBe(1)
    expect(currentSpacing({})).toBe(0.25)
    expect(currentCorners({})).toBe(0.5)
  })

  it('import of an older file snaps the tokens and stores the choice values', () => {
    const s = imported({ tokens: { 'text.base': '1.1rem', 'spacing.base': '0.4rem', 'radius.lg': '0.1rem', 'accent.primary': '#fde047' } })
    expect(s.settingsVersion).toBe(SETTINGS_VERSION)
    expect(s.tokens).toEqual({
      'text.base': '1.15rem',
      'spacing.base': '0.29rem',
      'radius.md': '0rem',
      'radius.lg': '0rem',
      'radius.xl': '0rem',
      'accent.primary': '#fde047',
    })
  })

  it('Medium / Normal / Round values drop out as overrides', () => {
    const s = imported({ tokens: { 'text.base': '1.05rem', 'spacing.base': '0.26rem', 'radius.lg': '0.45rem' } })
    expect(s.tokens).toEqual({})
  })

  it('Soft keeps today’s proportions between the radius sizes', () => {
    expect(cornerTokens(0.25)).toEqual({ 'radius.md': '0.1875rem', 'radius.lg': '0.25rem', 'radius.xl': '0.375rem' })
    expect(cornerTokens(0.5)).toEqual({})
  })

  it('only a medium or extra-large radius saved still picks a corner choice', () => {
    expect(currentCorners({ 'radius.md': '0.19rem' })).toBe(0.25)
    expect(currentCorners({ 'radius.xl': '0rem' })).toBe(0)
  })

  it('the monospace font is dropped without an error; the UI font stays', () => {
    const s = imported({ tokens: { 'font.mono': 'Menlo, Monaco, monospace', 'font.sans': 'Verdana, Geneva, Tahoma, sans-serif' } })
    expect(s.tokens).toEqual({ 'font.sans': 'Verdana, Geneva, Tahoma, sans-serif' })
  })
})

describe('marker colors carry over (B-107)', () => {
  it('"Default highlight" becomes the Top picks colour (and weekend, which it coloured)', () => {
    const s = imported({ tokens: { 'metric.default': '#123456' } })
    expect(s.metricColors).toEqual({ picks: '#123456', weekend: '#123456' })
    expect('metric.default' in s.tokens).toBe(false)
    expect(markerColor(s, 'picks')).toBe('#123456')
  })

  it('a weekend colour already set wins over the old highlight', () => {
    const s = imported({ tokens: { 'metric.default': '#123456' }, metricColors: { weekend: '#abcdef', 'rule:gym': '#00ff00' } })
    expect(s.metricColors).toEqual({ picks: '#123456', weekend: '#abcdef', 'rule:gym': '#00ff00' })
  })

  it('"Date candidate marker" stays the You & partner colour', () => {
    const s = imported({ tokens: { 'relationship.dateMarker': '#ff00aa' } })
    expect(s.tokens['relationship.dateMarker']).toBe('#ff00aa')
  })

  it('unset markers draw their built-in colours; tracked metrics are gray', () => {
    const s = DEFAULT_SETTINGS
    expect(markerColor(s, 'picks')).toBe('#f59e0b')
    expect(markerColor(s, 'budget-days')).toBe('#ef4444')
    expect(markerColor(s, 'evenings')).toBe('#8b5cf6')
    expect(markerColor(s, 'weekend')).toBe('#fbbf24')
    expect(markerColor(s, 'rule:gym')).toBe('#71717a')
  })
})
