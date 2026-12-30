// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import App from '../src/App'
import { renderMock } from './helpers/mockApp'
import { DEFAULT_DAYLIGHT, daylightHoursColor, type SkyStops } from '../src/lib/freeFill'

// The project has no Node typings, hence the untyped dynamic import (as in darkTheme.test.ts).
const fsModule = 'node:fs'
const { readFileSync } = await import(/* @vite-ignore */ fsModule)

// B-120: the free-hours number on its card chip is a badge-style, even-sized chip.
const NO_TEXT_READS: SkyStops = ['#ffd76a', '#cbe5fb', '#ffffff', '#000000']
const numbers = () => [...document.querySelectorAll<HTMLElement>('[data-free-hours]')]
const onSky = () => numbers().filter((n) => !n.dataset.onShade)

describe('free-hours chip (B-120)', () => {
  it('the gradient used here needs the chip in light', () => {
    expect(daylightHoursColor(NO_TEXT_READS, 'light')).toBeNull()
    expect(daylightHoursColor(DEFAULT_DAYLIGHT.light, 'light')).not.toBeNull()
  })

  it('every chip carries the same chip class, whatever the hour count', async () => {
    renderMock(<App />, {
      theme: 'light',
      freeFinish: 'daylight',
      daylightStops: { light: NO_TEXT_READS, dark: DEFAULT_DAYLIGHT.dark },
    })
    await screen.findByText(/Top picks/)
    const shown = onSky()
    expect(new Set(shown.map((n) => n.textContent)).size).toBeGreaterThan(1)
    for (const n of shown) {
      expect(n.classList.contains('milky-chip-light')).toBe(true)
      // The default dark sky reads with plain text, so dark keeps the bare number.
      expect(n.classList.contains('milky-chip-dark')).toBe(false)
    }
  })

  it('no chip on Milky or on a Daylight sky where plain text reads', async () => {
    renderMock(<App />, { freeFinish: 'daylight' })
    await screen.findByText(/Top picks/)
    expect(numbers().length).toBeGreaterThan(0)
    for (const n of numbers()) expect(n.className).not.toMatch(/milky-chip/)
  })

  it('the chip is the Badge shape at one fixed width, inset from the edges', () => {
    const css: string = readFileSync('src/index.css', 'utf8') // jsdom's import.meta.url isn't a file URL
    const rule = css.slice(css.indexOf('html:not(.dark) .milky-chip-light'))
    const body = rule.slice(0, rule.indexOf('}'))
    expect(body).toContain('.dark .milky-chip-dark')
    expect(body).toMatch(/width: 2\.5rem/)
    expect(body).toMatch(/text-align: center/)
    expect(body).toMatch(/border: 1px solid var\(--border\)/)
    expect(body).toMatch(/border-radius: var\(--radius-md\)/)
    expect(body).toMatch(/bottom: 2px/)
    expect(body).toMatch(/left: 2px/)
  })
})
