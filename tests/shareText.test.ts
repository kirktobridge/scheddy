import { describe, expect, it } from 'vitest'
import type { Slot } from '../src/lib/availability'
import { composeShareText, dayPhrase, fmtRange, shareIcs, shareKey, type ShareItem } from '../src/lib/shareText'

// Wed 2026-08-19, noon (TZ pinned to America/New_York).
const NOW = new Date('2026-08-19T12:00:00')
const ORDER = ['morning', 'afternoon', 'evening']
const HOURS: Record<string, [string, string]> = {
  morning: ['08:00', '12:00'],
  afternoon: ['12:00', '17:00'],
  evening: ['17:00', '22:00'],
}

function slot(date: string, window: string, from?: string, to?: string): Slot {
  const [ws, we] = HOURS[window]
  const f = from ?? ws
  const t = to ?? we
  return {
    date,
    window,
    freeFrom: new Date(`${date}T${f}:00`),
    freeTo: new Date(`${date}T${t}:00`),
    fullyFree: f === ws && t === we,
    freeRatio: 1,
  }
}
const mine = (s: Slot): ShareItem => ({ slot: s, mutual: false })
const ours = (s: Slot): ShareItem => ({ slot: s, mutual: true })
const compose = (items: ShareItem[], maxDays?: number) => composeShareText(items, { now: NOW, windowOrder: ORDER, maxDays })

describe('dayPhrase', () => {
  it.each([
    ['2026-08-19', 'today'],
    ['2026-08-20', 'tomorrow'],
    ['2026-08-22', 'Sat'],
    ['2026-08-25', 'Tue'],
    ['2026-08-26', 'Wed 8/26'],
    ['2026-09-03', 'Thu 9/3'],
  ])('%s → %s', (date, want) => expect(dayPhrase(date, NOW)).toBe(want))
})

describe('fmtRange', () => {
  it('drops the shared meridiem', () => {
    expect(fmtRange(new Date('2026-08-19T18:00'), new Date('2026-08-19T22:00'))).toBe('6–10pm')
  })
  it('keeps both meridiems when they differ', () => {
    expect(fmtRange(new Date('2026-08-19T08:00'), new Date('2026-08-19T12:00'))).toBe('8am–12pm')
  })
  it('keeps minutes', () => {
    expect(fmtRange(new Date('2026-08-19T17:30'), new Date('2026-08-19T22:00'))).toBe('5:30–10pm')
  })
})

describe('composeShareText', () => {
  it('is empty for an empty basket', () => {
    expect(compose([])).toBe('')
  })

  it('phrases a single slot', () => {
    expect(compose([mine(slot('2026-08-20', 'evening'))])).toBe("I'm free tomorrow evening (5–10pm).")
  })

  it('uses the actual free stretch, not the whole window', () => {
    expect(compose([mine(slot('2026-08-20', 'evening', '18:30', '22:00'))])).toBe("I'm free tomorrow evening (6:30–10pm).")
  })

  it('joins two days with "or" and three with an Oxford comma, in date order', () => {
    expect(compose([mine(slot('2026-08-22', 'afternoon')), mine(slot('2026-08-20', 'evening'))])).toBe(
      "I'm free tomorrow evening (5–10pm) or Sat afternoon (12–5pm).",
    )
    expect(
      compose([mine(slot('2026-08-20', 'evening')), mine(slot('2026-08-22', 'afternoon')), mine(slot('2026-08-23', 'morning'))]),
    ).toBe("I'm free tomorrow evening (5–10pm), Sat afternoon (12–5pm), or Sun morning (8am–12pm).")
  })

  it('collapses back-to-back windows on one day', () => {
    expect(compose([mine(slot('2026-08-22', 'afternoon')), mine(slot('2026-08-22', 'evening'))])).toBe(
      "I'm free Sat afternoon & evening (12–10pm).",
    )
  })

  it('calls a fully open day "all day"', () => {
    const day = ORDER.map((w) => mine(slot('2026-08-22', w)))
    expect(compose(day)).toBe("I'm free Sat all day (8am–10pm).")
  })

  it('does not call a day "all day" when a window is only partly free', () => {
    const day = [mine(slot('2026-08-22', 'morning')), mine(slot('2026-08-22', 'afternoon')), mine(slot('2026-08-22', 'evening', '17:00', '21:00'))]
    expect(compose(day)).toBe("I'm free Sat morning–evening (8am–9pm).")
  })

  it('keeps separated windows on one day as one option', () => {
    expect(compose([mine(slot('2026-08-22', 'morning')), mine(slot('2026-08-22', 'evening'))])).toBe(
      "I'm free Sat morning (8am–12pm) & evening (5–10pm).",
    )
  })

  it('caps the list and trails off', () => {
    const items = ['2026-08-20', '2026-08-21', '2026-08-22', '2026-08-23', '2026-08-24'].map((d) => mine(slot(d, 'evening')))
    expect(compose(items, 2)).toBe("I'm free tomorrow evening (5–10pm) or Fri evening (5–10pm) — a few other days work too.")
  })

  it('says "we" only when every slot is mutual', () => {
    expect(compose([ours(slot('2026-08-20', 'evening'))])).toBe("We're free tomorrow evening (5–10pm).")
    expect(compose([ours(slot('2026-08-20', 'evening')), mine(slot('2026-08-22', 'evening'))])).toMatch(/^I'm free/)
  })
})

describe('shareIcs', () => {
  it('emits one tentative, transparent VEVENT per slot in UTC', () => {
    const ics = shareIcs([mine(slot('2026-08-20', 'evening'))], { now: NOW })
    expect(ics).toContain('BEGIN:VCALENDAR\r\n')
    expect(ics).toContain('DTSTART:20260820T210000Z') // 5pm EDT
    expect(ics).toContain('DTEND:20260821T020000Z')
    expect(ics).toContain('STATUS:TENTATIVE')
    expect(ics).toContain('TRANSP:TRANSPARENT')
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })
})

describe('shareKey', () => {
  it('is per day + window', () => {
    expect(shareKey(slot('2026-08-20', 'evening'))).toBe('2026-08-20|evening')
  })
})
