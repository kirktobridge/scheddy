import { describe, expect, it } from 'vitest'
import {
  DAYLIGHT_PRESETS,
  DEFAULT_DAYLIGHT,
  contrastRatio,
  daylightHoursBackdrops,
  daylightHoursColor,
  mixOklab,
  skyFrost,
  skyGradient,
  skySlice,
  type SkyStops,
} from '../src/lib/freeFill'
import { hexToRgb } from '../src/lib/colorMix'
import { DEFAULT_SETTINGS, parseSettingsImport, serializeSettings, SETTINGS_VERSION } from '../src/store/settings'

// B-100: the Daylight finish and its gradients.
const themes = ['light', 'dark'] as const

describe('Daylight sky (B-100)', () => {
  it('uses the mockup values for the three presets in both themes', () => {
    expect(DAYLIGHT_PRESETS.map((p) => p.label)).toEqual(['Daylight', 'Sunset', 'Meadow'])
    expect(DEFAULT_DAYLIGHT).toEqual({
      dark: ['#e8b23a', '#4b8fc4', '#4169ab', '#6048a6'],
      light: ['#ffd76a', '#cbe5fb', '#c2d8fb', '#c3b5ef'],
    })
    expect(DAYLIGHT_PRESETS[1].stops.dark).toEqual(['#e9a07c', '#c9607c', '#8d4a92', '#443a80'])
    expect(DAYLIGHT_PRESETS[2].stops.light).toEqual(['#fdeb9a', '#c9ecd3', '#b5e0df', '#b3cdee'])
  })

  it('morning is gold, held to 5%, with the pale step before blue (mockup `grad`)', () => {
    const g = skyGradient(DEFAULT_DAYLIGHT.dark, 'dark')
    expect(g).toBe(
      'linear-gradient(180deg, #e8b23a 0%, #e8b23a 5%, color-mix(in oklab, color-mix(in oklab, #e8b23a, #4b8fc4), #fff 38%) 17%, #4b8fc4 34%, #4169ab 62%, #6048a6 100%)',
    )
    expect(skyGradient(DEFAULT_DAYLIGHT.light, 'light', 90)).toContain('#fff 60%) 17%')
    // The pale step is lighter than both its neighbours: gold doesn't grey on its way to blue.
    const [gold, blue] = DEFAULT_DAYLIGHT.dark.map(hexToRgb)
    const step = mixOklab(mixOklab(gold, blue, 0.5), [255, 255, 255], 0.38)
    const lum = (c: number[]) => contrastRatio(c as [number, number, number], [0, 0, 0])
    expect(lum(step)).toBeGreaterThan(lum(gold))
    expect(lum(step)).toBeGreaterThan(lum(blue))
  })

  it('busy time is a 16% frost of the same four colours (mockup `frost`)', () => {
    expect(skyFrost(DEFAULT_DAYLIGHT.light)).toBe(
      'linear-gradient(180deg, color-mix(in srgb, #ffd76a 16%, transparent), color-mix(in srgb, #cbe5fb 16%, transparent) 34%, color-mix(in srgb, #c2d8fb 16%, transparent) 62%, color-mix(in srgb, #c3b5ef 16%, transparent))',
    )
  })

  it('free 5–10pm shows the evening part of one sky, not a whole small sky (mockup `slice`)', () => {
    // Day 8am–10pm: 5pm is 9/14 of the way down.
    expect(skySlice(9 / 14, 1)).toEqual({ size: '100% 280.00%', position: '0 100.00%' })
    // A free morning 8–9am shows the top of the sky.
    expect(skySlice(0, 1 / 14)).toEqual({ size: '100% 1400.00%', position: '0 0.00%' })
    // Free all day is the whole sky.
    expect(skySlice(0, 1)).toEqual({ size: '100% 100.00%', position: '0 0.00%' })
    // Mockup formula for 1–3pm: at = ((13-8)/14) / (1 - 2/14) * 100.
    expect(skySlice(5 / 14, 7 / 14).position).toBe(`0 ${((5 / 14 / (1 - 2 / 14)) * 100).toFixed(2)}%`)
  })
})

describe('Daylight free-hours contrast (B-100)', () => {
  it('every preset gives the number a text colour at 4.5:1 or better, in both themes', () => {
    for (const p of DAYLIGHT_PRESETS) {
      for (const theme of themes) {
        const text = daylightHoursColor(p.stops[theme], theme)
        expect(text, `${p.label} ${theme}`).not.toBeNull()
        for (const bg of daylightHoursBackdrops(p.stops[theme], theme)) {
          expect(contrastRatio(hexToRgb(text!), bg)).toBeGreaterThanOrEqual(4.5)
        }
      }
    }
  })

  it('custom gradients read too, or fall back to a chip when no text colour can', () => {
    const custom: SkyStops[] = [
      ['#ffff00', '#ffff00', '#ffff00', '#ffff00'],
      ['#000000', '#000000', '#000000', '#000000'],
      ['#00ff00', '#ff00ff', '#0000ff', '#ffff00'],
    ]
    for (const c of custom) {
      for (const theme of themes) {
        const text = daylightHoursColor(c, theme)
        if (text) for (const bg of daylightHoursBackdrops(c, theme)) expect(contrastRatio(hexToRgb(text), bg)).toBeGreaterThanOrEqual(4.5)
      }
    }
    expect(daylightHoursColor(['#ffff00', '#ffff00', '#ffff00', '#ffff00'], 'light')).not.toBeNull()
    // White afternoon into black evening: nothing reads on both, so the chip takes over.
    expect(daylightHoursColor(['#ffd76a', '#cbe5fb', '#ffffff', '#000000'], 'light')).toBeNull()
  })
})

describe('saved gradients (B-100)', () => {
  it('Daylight is a saved finish; dark and light keep separate gradients', () => {
    const green: SkyStops = ['#00aa00', '#4b8fc4', '#4169ab', '#6048a6']
    const file = serializeSettings({
      ...DEFAULT_SETTINGS,
      freeFinish: 'daylight',
      freeTint: '#2fae86',
      daylightStops: { ...DEFAULT_DAYLIGHT, dark: green },
    })
    const r = parseSettingsImport(file, DEFAULT_SETTINGS)
    expect(r.ok && r.settings.freeFinish).toBe('daylight')
    expect(r.ok && r.settings.daylightStops.dark).toEqual(green)
    expect(r.ok && r.settings.daylightStops.light).toEqual(DEFAULT_DAYLIGHT.light)
    // The tint stays saved for when Milky or Glass is back.
    expect(r.ok && r.settings.freeTint).toBe('#2fae86')
  })

  it('a file from before this item imports with the Daylight preset and nothing else changed', () => {
    const r = parseSettingsImport(
      JSON.stringify({ settingsVersion: SETTINGS_VERSION, theme: 'light', freeFinish: 'glass', freeTint: '#4a9be0' }),
      DEFAULT_SETTINGS,
    )
    expect(r.ok && r.settings.daylightStops).toEqual(DEFAULT_DAYLIGHT)
    expect(r.ok && r.settings).toMatchObject({ theme: 'light', freeFinish: 'glass', freeTint: '#4a9be0' })
  })

  it('a broken gradient falls back per theme', () => {
    const r = parseSettingsImport(
      JSON.stringify({
        settingsVersion: SETTINGS_VERSION,
        daylightStops: { dark: ['#E9A07C', '#c9607c', '#8d4a92', '#443a80'], light: ['red', '#fff', '#000'] },
      }),
      DEFAULT_SETTINGS,
    )
    expect(r.ok && r.settings.daylightStops.dark).toEqual(['#e9a07c', '#c9607c', '#8d4a92', '#443a80'])
    expect(r.ok && r.settings.daylightStops.light).toEqual(DEFAULT_DAYLIGHT.light)
  })
})
