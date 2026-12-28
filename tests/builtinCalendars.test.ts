import { describe, expect, it } from 'vitest'
import { BANK_HOLIDAYS_ID, builtinEvents, isBuiltinCalendar } from '../src/lib/builtinCalendars'
import { listEventsMulti, getCachedEventsMulti, createEvent } from '../src/api/calendar'
import { leaveBreakdown } from '../src/lib/leave'
import { holidayDates } from '../src/lib/trips'

const d = (s: string) => new Date(s + 'T00:00:00')
const daysOff = (from: string, to: string) => holidayDates(builtinEvents(BANK_HOLIDAYS_ID, d(from), d(to)))

describe('built-in US bank holidays calendar (B-50)', () => {
  it('gives one named, Free, all-day event per bank holiday', () => {
    const evs = builtinEvents(BANK_HOLIDAYS_ID, d('2027-01-01'), d('2028-01-01'))
    expect(evs).toHaveLength(9)
    const jul = evs.find((e) => e.start?.date === '2027-07-05')!
    expect(jul.summary).toBe('Independence Day (observed)')
    expect(jul.end?.date).toBe('2027-07-06')
    expect(jul.transparency).toBe('transparent')
    expect(jul.calendarId).toBe(BANK_HOLIDAYS_ID)
    expect(evs.find((e) => e.start?.date === '2027-05-31')!.summary).toBe('Memorial Day')
  })

  it('keeps only holidays inside the window, across a year boundary', () => {
    const evs = builtinEvents(BANK_HOLIDAYS_ID, d('2026-12-20'), d('2027-01-19'))
    expect(evs.map((e) => e.start?.date)).toEqual(['2026-12-25', '2027-01-01', '2027-01-18'])
    // An exclusive midnight end leaves out the holiday that starts then.
    expect(builtinEvents(BANK_HOLIDAYS_ID, d('2026-12-20'), d('2027-01-18')).map((e) => e.start?.date)).toEqual(['2026-12-25', '2027-01-01'])
  })

  it('unknown ids give nothing; only builtin: ids are built-in', () => {
    expect(builtinEvents('builtin:nope', d('2027-01-01'), d('2028-01-01'))).toEqual([])
    expect(isBuiltinCalendar(BANK_HOLIDAYS_ID)).toBe(true)
    expect(isBuiltinCalendar('primary')).toBe(false)
  })

  it('as a Day off calendar: Mon Jul 5, 2027 costs no leave', () => {
    // Thu Jul 1 – Tue Jul 6, 2027.
    const b = leaveBreakdown('2027-07-01', '2027-07-06', daysOff('2027-06-01', '2027-08-01'))
    expect(b.days.find((x) => x.date === '2027-07-05')!.kind).toBe('holiday')
    expect(b.leave).toBe(3)
  })

  it('as a Day off calendar: Christmas 2027 (a Saturday) gives no Friday off', () => {
    const b = leaveBreakdown('2027-12-23', '2027-12-27', daysOff('2027-12-01', '2028-01-01'))
    expect(b.days.find((x) => x.date === '2027-12-24')!.kind).toBe('leave')
    expect(b.leave).toBe(3)
  })

  it('is answered locally by the event API, never fetched or cached from Google', async () => {
    const evs = await listEventsMulti([BANK_HOLIDAYS_ID], d('2027-07-01'), d('2027-07-31'))
    expect(evs.map((e) => e.summary)).toEqual(['Independence Day (observed)'])
    expect(getCachedEventsMulti([BANK_HOLIDAYS_ID], d('2027-07-01'), d('2027-07-31'))?.events).toHaveLength(1)
  })

  it('cannot be written to', async () => {
    await expect(
      createEvent(BANK_HOLIDAYS_ID, { summary: 'x', start: { dateTime: '2027-07-05T10:00:00Z' }, end: { dateTime: '2027-07-05T11:00:00Z' } }),
    ).rejects.toThrow(/read-only/)
  })
})
