// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { endOfDay } from 'date-fns'
import App from '../src/App'
import FreeCalendar from '../src/components/FreeCalendar'
import { DEFAULT_WINDOWS, findFreeSlots, type BusyInterval } from '../src/lib/availability'
import { renderMock } from './helpers/mockApp'
import { DEFAULT_DAYLIGHT, DAYLIGHT_PRESETS, daylightDayHoursColor, HOURS_TEXT, type SkyStops } from '../src/lib/freeFill'

// The project has no Node typings, hence the untyped dynamic import (as in darkTheme.test.ts).
const fsModule = 'node:fs'
const { readFileSync } = await import(/* @vite-ignore */ fsModule)

// B-124 (replaces B-120's chip): the free-hours number is bare text, black or
// white per day for what is under it.
const LIGHT_TO_BLACK: SkyStops = ['#ffd76a', '#cbe5fb', '#ffffff', '#000000']
const numbers = () => [...document.querySelectorAll<HTMLElement>('[data-free-hours]')]

describe('daylightDayHoursColor (B-124)', () => {
  it('a day free to its end gets white on an evening that ends in black', () => {
    expect(daylightDayHoursColor(LIGHT_TO_BLACK, 'light', true)).toBe('#ffffff')
  })

  it('a day busy at its end gets black text on the pale frost', () => {
    const c = daylightDayHoursColor(LIGHT_TO_BLACK, 'light', false)
    expect(['#000000', HOURS_TEXT.light]).toContain(c)
  })

  it('the built-in skies keep theme text, free or busy', () => {
    for (const p of DAYLIGHT_PRESETS)
      for (const t of ['light', 'dark'] as const)
        for (const free of [true, false]) expect(daylightDayHoursColor(p.stops[t], t, free), `${p.label} ${t}`).toBe(HOURS_TEXT[t])
  })

  it('always answers, even where nothing reaches 4.5:1', () => {
    expect(daylightDayHoursColor(['#777777', '#777777', '#777777', '#777777'], 'light', true)).toMatch(/^#(000000|ffffff)$/)
  })
})

describe('free-hours number on the calendar (B-124)', () => {
  it('no chip: a free-ending day and a busy-ending day get different colours', () => {
    // Jan 5: work 9–5, free to 10pm. Jan 6: busy 6–10pm, so frost is under the number.
    const busy: BusyInterval[] = [
      { start: new Date('2027-01-05T09:00:00'), end: new Date('2027-01-05T17:00:00') },
      { start: new Date('2027-01-06T18:00:00'), end: new Date('2027-01-06T22:00:00') },
    ]
    const slotsForDate = (date: string) => {
      const day = new Date(`${date}T00:00:00`)
      return findFreeSlots(busy, DEFAULT_WINDOWS, day, endOfDay(day), { threshold: 0, now: new Date() })
    }
    render(
      <FreeCalendar
        days={[]}
        windows={DEFAULT_WINDOWS}
        busy={busy}
        now={new Date()}
        maxDate={new Date('2027-03-31T12:00:00')}
        dayStart="08:00"
        highlightPicks
        onSelectDay={() => {}}
        slotsForDate={slotsForDate}
        selectedMonth={new Date('2027-01-01T00:00:00')}
        onSelectMonth={() => {}}
        freeFinish="daylight"
        daylightStops={{ light: LIGHT_TO_BLACK, dark: DEFAULT_DAYLIGHT.dark }}
      />,
    )
    const num = (d: string) => document.querySelector<HTMLElement>(`[data-date="${d}"] [data-free-hours]`)!
    const [free, busyEnd] = [num('2027-01-05'), num('2027-01-06')]
    expect(free.dataset.onSky).toBe('free')
    expect(busyEnd.dataset.onSky).toBe('busy')
    for (const n of [free, busyEnd]) {
      expect(n.className).not.toMatch(/chip|border|rounded|bg-/)
      expect(n.style.background).toBe('')
      // The default dark sky reads with theme text either way.
      expect(n.style.getPropertyValue('--milky-hours-dark')).toBe(HOURS_TEXT.dark)
    }
    expect(free.style.getPropertyValue('--milky-hours-light')).toBe('#ffffff')
    expect(busyEnd.style.getPropertyValue('--milky-hours-light')).not.toBe('#ffffff')
    cleanup()
  })

  it('Milky numbers set no per-day colour', async () => {
    renderMock(<App />, { freeFinish: 'milky' })
    await screen.findByText(/Top picks/)
    expect(numbers().length).toBeGreaterThan(0)
    for (const n of numbers()) {
      expect(n.dataset.onSky).toBeUndefined()
      expect(n.style.getPropertyValue('--milky-hours-light')).toBe('')
    }
  })

  it('the chip CSS is gone', () => {
    const css: string = readFileSync('src/index.css', 'utf8')
    expect(css).not.toMatch(/milky-chip|milky-hours-bg/)
  })
})
