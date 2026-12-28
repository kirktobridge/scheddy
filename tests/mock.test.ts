import { describe, expect, it, vi } from 'vitest'
import { addDays, format, startOfDay, startOfMonth, startOfWeek } from 'date-fns'
import { mockCreateEvent, mockEventsMulti, partnerShiftDays, shiftsThisWeek } from '../src/api/mock'
import { matchRule } from '../src/lib/metrics'
import { eventDates } from '../src/lib/format'

const ids = ['mock-personal', 'mock-work']
const tripRule = { id: 'trips', name: 'Trips', keyword: 'trip', icon: '✈️', matchDescription: false }

describe('mock data — trips scenario', () => {
  const now = new Date()
  // Span the whole current month (matching the metric scan) so the early-month
  // trip is captured no matter what day of the month "now" falls on.
  const events = mockEventsMulti(ids, startOfMonth(now), addDays(now, 60))

  it('seeds two trips in the window', () => {
    const trips = matchRule(events, tripRule)
    expect(trips).toHaveLength(2)
  })

  it('multi-day trips expand to every day they span (the highlight bug)', () => {
    const trips = matchRule(events, tripRule)
    const days = trips.flatMap((ev) => eventDates(ev))
    // Two trips of 4 and 5 days → far more than 2 highlighted days.
    expect(days.length).toBeGreaterThan(2)
    expect(new Set(days).size).toBe(days.length) // no dupes within
  })
})

describe('mock data — work schedules (B-35)', () => {
  const weeks = 6
  // Whole weeks from next Sunday, all inside the seeded range. Computed per
  // test so it uses the pinned clock.
  const range = () => {
    const from = addDays(startOfWeek(new Date()), 7)
    return { from, to: addDays(from, weeks * 7) }
  }

  it('my work is 9–5 Monday to Friday, skipping the holiday', () => {
    const { from, to } = range()
    const work = mockEventsMulti(['mock-work'], from, to).filter((e) => e.summary === 'Work')
    for (const e of work) {
      const s = new Date(e.start!.dateTime!)
      const end = new Date(e.end!.dateTime!)
      expect([s.getHours(), end.getHours()]).toEqual([9, 17])
      expect(s.getDay()).toBeGreaterThanOrEqual(1)
      expect(s.getDay()).toBeLessThanOrEqual(5)
    }
    const holiday = mockEventsMulti(['mock-holidays'], from, to)[0]
    expect(work.some((e) => e.start!.dateTime!.startsWith(holiday?.start?.date ?? 'none'))).toBe(false)
  })

  it('my work covers every weekday except the holiday and US bank holidays (B-78)', () => {
    // Today is Thu Dec 17 2026; the seeded work runs 56 days, through Feb 10.
    const today = startOfDay(new Date())
    const end = addDays(today, 56)
    const work = mockEventsMulti(['mock-work'], today, end).filter((e) => e.summary === 'Work')
    const days = work.map((e) => e.start!.dateTime!.slice(0, 10))
    expect(new Set(days).size).toBe(days.length) // one shift a day
    const bank = ['2026-12-25', '2027-01-01', '2027-01-18'] // Christmas, New Year, MLK Day
    for (const b of bank) expect(days).not.toContain(b)
    const holiday = mockEventsMulti(['mock-holidays'], today, end)[0].start!.date!
    for (let d = today; d < end; d = addDays(d, 1)) {
      const day = format(d, 'yyyy-MM-dd')
      const weekday = d.getDay() >= 1 && d.getDay() <= 5
      expect(days.includes(day), day).toBe(weekday && day !== holiday && !bank.includes(day))
    }
  })

  it('the partner works three 12-hour shifts a week, on days that vary', () => {
    const { from, to } = range()
    const shifts = mockEventsMulti(['mock-partner'], from, to).filter((e) => e.start?.dateTime)
    const byWeek = new Map<number, number[]>()
    for (const e of shifts) {
      const s = new Date(e.start!.dateTime!)
      expect(new Date(e.end!.dateTime!).getTime() - s.getTime()).toBe(12 * 3600000)
      expect([s.getHours(), new Date(e.end!.dateTime!).getHours()]).toEqual([7, 19]) // 7am–7pm (B-78)
      const w = Math.floor((s.getTime() - from.getTime()) / (7 * 86400000))
      byWeek.set(w, [...(byWeek.get(w) ?? []), s.getDay()])
    }
    expect(byWeek.size).toBe(weeks)
    for (const days of byWeek.values()) expect(days).toHaveLength(3)
    expect(new Set([...byWeek.values()].map((d) => d.join())).size).toBeGreaterThan(1)
  })

  it('the partner never works on the family-visit days, and that week still has three shifts (B-77)', () => {
    const all = mockEventsMulti(['mock-partner'], addDays(new Date(), -21), addDays(new Date(), 56))
    const visit = all.find((e) => e.summary === 'Robin — visiting family')!
    const away = eventDates(visit)
    expect(away).toHaveLength(2)
    const shiftDays = all.filter((e) => e.start?.dateTime).map((e) => format(new Date(e.start!.dateTime!), 'yyyy-MM-dd'))
    for (const d of away) expect(shiftDays).not.toContain(d)
    const sunday = startOfWeek(new Date(`${away[0]}T12:00`))
    const week = shiftDays.filter((d) => d >= format(sunday, 'yyyy-MM-dd') && d < format(addDays(sunday, 7), 'yyyy-MM-dd'))
    expect(week).toHaveLength(3)
  })

  it('a shift on an away day moves to a free day that week', () => {
    // Jan 3 2027 is a Sunday; take that week's first shift day as the away day.
    const sunday = new Date(2027, 0, 3)
    const pattern = partnerShiftDays(sunday)
    const awayDay = format(addDays(sunday, pattern[0]), 'yyyy-MM-dd')
    const moved = shiftsThisWeek(sunday, new Set([awayDay]))
    expect(moved).toHaveLength(3)
    expect(moved).not.toContain(pattern[0])
    expect(shiftsThisWeek(sunday, new Set())).toEqual(pattern)
  })

  it('shift days depend on the date, not on when the app loads', () => {
    // Both loads seed Jan 3–9 2027; the shifts there must match.
    const week = (): string[] =>
      mockEventsMulti(['mock-partner'], new Date(2027, 0, 3), new Date(2027, 0, 10))
        .filter((e) => e.start?.dateTime)
        .map((e) => e.start!.dateTime!)
    vi.setSystemTime(new Date(2026, 11, 20, 10))
    const a = week()
    vi.setSystemTime(new Date(2027, 0, 2, 10))
    expect(week()).toEqual(a)
    expect(a).toHaveLength(3)
    expect(a.map((s) => new Date(s).getDay())).toEqual(partnerShiftDays(new Date(2027, 0, 3)))
  })
})

describe('mock createEvent', () => {
  it('appends a created event so it shows up on the next fetch', () => {
    const now = new Date()
    const start = addDays(now, 2)
    const end = addDays(now, 2)
    const created = mockCreateEvent('mock-us', {
      summary: 'Booked date',
      start: { dateTime: start.toISOString() },
      end: { dateTime: end.toISOString() },
    })
    expect(created.calendarId).toBe('mock-us')
    const fetched = mockEventsMulti(['mock-us'], addDays(now, -1), addDays(now, 5))
    expect(fetched.some((e) => e.summary === 'Booked date')).toBe(true)
  })
})
