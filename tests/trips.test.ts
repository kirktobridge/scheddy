import { describe, expect, it } from 'vitest'
import { mergeIntervals, type BusyInterval } from '../src/lib/availability'
import { addDays, format } from 'date-fns'
import { allDayBlockers, allDayDates, blockReason, findFreeRuns, ignoredInRuns, nearMisses, ownedBy, holidayDates, isTripDay, leaveDaysNeeded, LENIENT_MS, titledBusy, tripAllDayEvents, workOnDaysOff, workOnDaysOffTitled } from '../src/lib/trips'
import type { GEvent } from '../src/api/calendar'
import type { MetricRule } from '../src/store/settings'

// TZ=America/New_York. 2026-06-15 is a Monday; 06-19 Fri, 06-20 Sat, 06-21 Sun.
const d = (iso: string) => new Date(iso)
const busy = (s: string, e: string): BusyInterval => ({ start: d(s), end: d(e) })
const from = d('2026-06-15T00:00')
const to = d('2026-06-28T00:00') // two full weeks, Mon 15 – Sun 28

describe('leaveDaysNeeded', () => {
  it('counts weekdays only', () => {
    expect(leaveDaysNeeded('2026-06-19', '2026-06-21')).toBe(1) // Fri–Sun
    expect(leaveDaysNeeded('2026-06-20', '2026-06-21')).toBe(0)
    expect(leaveDaysNeeded('2026-06-15', '2026-06-21')).toBe(5)
  })
  it('skips holidays', () => {
    expect(leaveDaysNeeded('2026-06-19', '2026-06-21', new Set(['2026-06-19']))).toBe(0)
  })
})

describe('isTripDay', () => {
  const day = d('2026-06-16T00:00')
  it('strict: any waking-hours event blocks', () => {
    expect(isTripDay([busy('2026-06-16T10:00', '2026-06-16T10:30')], day)).toBe(false)
  })
  it('ignores busy outside waking hours', () => {
    expect(isTripDay([busy('2026-06-16T06:00', '2026-06-16T07:30')], day)).toBe(true)
    expect(isTripDay([busy('2026-06-16T22:00', '2026-06-16T23:30')], day)).toBe(true)
  })
  it('lenient: short events are forgiven, long ones still block', () => {
    const opts = { ignoreUnderMs: LENIENT_MS }
    expect(isTripDay([busy('2026-06-16T10:00', '2026-06-16T10:45')], day, opts)).toBe(true)
    expect(isTripDay([busy('2026-06-16T10:00', '2026-06-16T11:00')], day, opts)).toBe(false)
  })
  it('blocked dates always block', () => {
    expect(isTripDay([], day, { blocked: new Set(['2026-06-16']) })).toBe(false)
  })
})

describe('allDayDates', () => {
  const ev = (start: string, end: string, extra: Partial<GEvent> = {}): GEvent => ({
    id: start,
    start: { date: start },
    end: { date: end },
    ...extra,
  })
  it('expands exclusive end dates, skips cancelled, ignores timed', () => {
    const dates = allDayDates([
      ev('2026-06-16', '2026-06-18'),
      ev('2026-06-22', '2026-06-23', { status: 'cancelled' }),
      { id: 't', start: { dateTime: '2026-06-24T10:00' }, end: { dateTime: '2026-06-24T11:00' } },
    ])
    expect([...dates]).toEqual(['2026-06-16', '2026-06-17'])
  })
  it('transparent ("Free") all-day events still block — Google\'s default for all-day', () => {
    const dates = allDayDates([ev('2026-06-20', '2026-06-22', { summary: 'Trip to Tokyo', transparency: 'transparent' })])
    expect([...dates]).toEqual(['2026-06-20', '2026-06-21'])
  })
  it("only an explicit allDay: 'free' rule unblocks, and 'block' wins", () => {
    const rule = (keyword: string, allDay: 'free' | 'block'): MetricRule => ({
      id: keyword + allDay,
      name: keyword,
      keyword,
      icon: '',
      matchDescription: false,
      allDay,
    })
    const events = [
      ev('2026-06-16', '2026-06-17', { summary: 'Mum birthday' }),
      ev('2026-06-18', '2026-06-19', { summary: 'Birthday party offsite' }),
      ev('2026-06-20', '2026-06-21', { summary: 'Trip', transparency: 'transparent' }),
    ]
    const dates = allDayDates(events, [rule('birthday', 'free'), rule('offsite', 'block')])
    expect([...dates]).toEqual(['2026-06-18', '2026-06-20'])
  })
})

describe('holidayDates', () => {
  const ev = (start: string, extra: Partial<GEvent> = {}): GEvent => ({
    id: start,
    start: { date: start },
    end: { date: format(addDays(new Date(start + 'T12:00'), 1), 'yyyy-MM-dd') },
    transparency: 'transparent',
    ...extra,
  })
  it('counts transparent public holidays but not observances', () => {
    const dates = holidayDates([
      ev('2026-07-03', { summary: 'Independence Day (substitute)', description: 'Public holiday' }),
      ev('2026-02-14', { summary: "Valentine's Day", description: 'Observance\nTo hide observances, go to Google Calendar Settings' }),
      ev('2026-09-07', { summary: 'Labor Day' }),
      ev('2026-11-26', { summary: 'Thanksgiving', status: 'cancelled' }),
    ])
    expect([...dates]).toEqual(['2026-07-03', '2026-09-07'])
  })
})

describe('findFreeRuns', () => {
  it('empty calendar is one stretch with an option on each weekend (B-141)', () => {
    const runs = findFreeRuns([], from, to, { days: 2 })
    // Both weekends cost zero and start a week apart, so each is an option;
    // a weekday pair would sit under a week from one of them.
    expect(runs).toHaveLength(2)
    for (const r of runs) {
      expect(r).toMatchObject({ start: '2026-06-15', end: '2026-06-28', length: 14 })
      expect(r.best.leaveDays).toBe(0)
    }
    expect(runs.map((r) => [r.best.start, r.best.end])).toEqual([
      ['2026-06-20', '2026-06-21'],
      ['2026-06-27', '2026-06-28'],
    ])
  })

  it('one midday event splits a run in strict mode but not lenient', () => {
    const b = [busy('2026-06-17T12:00', '2026-06-17T12:45'), busy('2026-06-24T09:00', '2026-06-24T17:00')]
    const strict = findFreeRuns(b, from, to, { days: 3 })
    expect(strict.map((r) => [r.start, r.end])).toEqual([
      ['2026-06-18', '2026-06-23'],
      ['2026-06-25', '2026-06-28'],
      // 15–16 is too short for 3 days
    ])
    const lenient = findFreeRuns(b, from, to, { days: 3, ignoreUnderMs: LENIENT_MS })
    expect(lenient.map((r) => [r.start, r.end])).toEqual([
      ['2026-06-15', '2026-06-23'],
      ['2026-06-25', '2026-06-28'],
    ])
  })

  it('ranks by leave days, then slack, then earliest', () => {
    // Block Mon–Thu of week 1 and Mon–Wed of week 2.
    const b: BusyInterval[] = []
    for (const day of ['15', '16', '17', '18', '22', '23', '24']) {
      b.push(busy(`2026-06-${day}T09:00`, `2026-06-${day}T17:00`))
    }
    const runs = findFreeRuns(b, from, to, { days: 3 })
    // Thu 25–Sun 28 offers 25–27 (2 leave) or 26–28 (1 leave); 19–21 also costs
    // one and neither has slack, so the earlier one wins.
    expect(runs.map((r) => r.best.start)).toEqual(['2026-06-19', '2026-06-26'])
    expect(runs.map((r) => r.best.leaveDays)).toEqual([1, 1])
  })

  it('holiday Friday makes a 3-day weekend free of leave', () => {
    const b = [busy('2026-06-18T09:00', '2026-06-18T17:00'), busy('2026-06-22T09:00', '2026-06-22T17:00')]
    const runs = findFreeRuns(b, from, to, { days: 3, holidays: new Set(['2026-06-19']) })
    expect(runs[0].best).toMatchObject({ start: '2026-06-19', end: '2026-06-21', leaveDays: 0 })
    expect(runs[0].best.days.map((d) => d.kind)).toEqual(['holiday', 'weekend', 'weekend'])
  })

  it('home days lower the leave count used for ranking (B-41)', () => {
    const b = [busy('2026-06-18T09:00', '2026-06-18T17:00'), busy('2026-06-22T09:00', '2026-06-22T17:00')]
    // Fri Jun 19 – Sun Jun 21 with no holiday: 1 leave day, 0 with a home day.
    expect(findFreeRuns(b, from, to, { days: 3 })[0].best.leaveDays).toBe(1)
    const runs = findFreeRuns(b, from, to, { days: 3, leave: { homeDaysPerWeek: 1 } })
    expect(runs[0].best.leaveDays).toBe(0)
    expect(runs[0].best.days[0]).toEqual({ date: '2026-06-19', kind: 'home' })
  })

  it('partner merge shrinks mutual runs', () => {
    const mine = [busy('2026-06-18T09:00', '2026-06-18T17:00')]
    const partner = [busy('2026-06-26T18:00', '2026-06-26T21:00')]
    const solo = findFreeRuns(mine, from, to, { days: 4 })
    const both = findFreeRuns(mergeIntervals([...mine, ...partner]), from, to, { days: 4 })
    expect(solo.map((r) => r.end)).toEqual(['2026-06-28'])
    expect(both.map((r) => [r.start, r.end])).toEqual([['2026-06-19', '2026-06-25']])
  })

  it('all-day blocked dates split runs', () => {
    const runs = findFreeRuns([], from, to, { days: 5, blocked: new Set(['2026-06-21']) })
    expect(runs.map((r) => [r.start, r.end])).toEqual([
      ['2026-06-22', '2026-06-28'],
      ['2026-06-15', '2026-06-20'],
    ])
  })
})

describe('allDayDates — recurring reminders (B-29)', () => {
  const rec: GEvent = { id: 'r1', summary: 'Trash day', recurringEventId: 'r', start: { date: '2026-06-17' }, end: { date: '2026-06-18' } }
  const one: GEvent = { id: 'o1', summary: 'Conference', start: { date: '2026-06-18' }, end: { date: '2026-06-19' } }
  it('skips recurring all-day instances but keeps one-offs', () => {
    expect([...allDayDates([rec, one])]).toEqual(['2026-06-18'])
  })
})

describe('B-29 — block rules and near-miss reasons', () => {
  const rec: GEvent = { id: 'r1', summary: 'Trash day', recurringEventId: 'r', start: { date: '2026-06-17' }, end: { date: '2026-06-18' } }
  const one: GEvent = { id: 'o1', summary: 'Family visit', start: { date: '2026-06-20' }, end: { date: '2026-06-21' } }
  const blockRule: MetricRule = { id: 'b', name: 'Trash', keyword: 'trash', icon: '🗑', matchDescription: false, allDay: 'block' }

  it("an all-day 'block' rule makes a recurring event block again", () => {
    expect([...allDayDates([rec], [blockRule])]).toEqual(['2026-06-17'])
  })

  it('a weekly recurring reminder no longer splits a run', () => {
    const runs = findFreeRuns([], from, to, { days: 14, blocked: allDayDates([rec]) })
    expect(runs).toHaveLength(1)
    expect(runs[0].length).toBe(14)
  })

  it('names the blockers around the longest runs and the skipped repeats inside', () => {
    const ad = allDayBlockers([rec, one])
    const b = mergeIntervals([busy('2026-06-23T09:00', '2026-06-23T12:00'), busy('2026-06-23T14:00', '2026-06-23T17:00')])
    const misses = nearMisses(b, from, to, { blocked: new Set(ad.blocking.keys()) }, ad)
    expect(misses.map((m) => [m.start, m.end])).toEqual([
      ['2026-06-15', '2026-06-19'],
      ['2026-06-24', '2026-06-28'],
      ['2026-06-21', '2026-06-22'],
    ])
    expect(misses[0].blockers).toEqual([{ date: '2026-06-20', kind: 'allDay', events: [{ title: 'Family visit' }] }])
    expect(misses[0].skipped).toEqual([{ date: '2026-06-17', titles: ['Trash day'] }])
    const timed = misses[1].blockers[0]
    expect(timed.kind).toBe('busy')
    if (timed.kind === 'busy') {
      // No labels: one untitled group, but the gap between spans is kept (B-38).
      expect(timed.groups).toHaveLength(1)
      expect(timed.groups[0].title).toBe('')
      expect(timed.groups[0].spans.map((s) => [format(s.start, 'HH:mm'), format(s.end, 'HH:mm')])).toEqual([
        ['09:00', '12:00'],
        ['14:00', '17:00'],
      ])
    }
    expect(misses[2].blockers.map((r) => r.date)).toEqual(['2026-06-20', '2026-06-23'])
  })
})

describe('tripAllDayEvents (B-30)', () => {
  const ev = (calendarId: string, id: string, date: string): GEvent => ({
    id, calendarId, summary: id, start: { date }, end: { date: format(addDays(new Date(date + 'T12:00:00'), 1), 'yyyy-MM-dd') },
  })
  const conf = ev('robin-work', 'Robin — conference', '2027-01-12')
  const streams = {
    own: [ev('me', 'Dentist trip', '2027-01-05')],
    joint: [],
    partner: [ev('robin', 'Robin — visiting family', '2027-01-08')],
    partnerWork: [conf],
    holidayCalendarIds: ['hol'],
  }

  it("folds the partner's work-calendar all-day events in for Both of us", () => {
    const dates = allDayDates(tripAllDayEvents({ ...streams, mutual: true }))
    expect(dates.has('2027-01-12')).toBe(true)
    expect(dates.has('2027-01-08')).toBe(true)
  })

  it('ignores partner streams when not mutual', () => {
    const dates = allDayDates(tripAllDayEvents({ ...streams, mutual: false }))
    expect([...dates]).toEqual(['2027-01-05'])
  })

  it('dedupes a calendar in both partner roles and drops holiday calendars', () => {
    const out = tripAllDayEvents({
      ...streams, mutual: true, partner: [conf], own: [ev('hol', 'New Year', '2027-01-01')],
    })
    expect(out.map((e) => e.id)).toEqual(['Robin — conference'])
  })
})

describe('workOnDaysOff (B-31)', () => {
  const shift = (id: string, s: string, e: string, extra: Partial<GEvent> = {}): GEvent => ({
    id,
    calendarId: 'work',
    summary: 'Shift',
    start: { dateTime: s },
    end: { dateTime: e },
    ...extra,
  }) as GEvent
  const iso = (b: BusyInterval) => [format(b.start, "yyyy-MM-dd'T'HH:mm"), format(b.end, "yyyy-MM-dd'T'HH:mm")]

  it('keeps weekend shifts and drops weekday ones', () => {
    const out = workOnDaysOff(
      [shift('a', '2026-06-16T09:00', '2026-06-16T17:00'), shift('b', '2026-06-20T09:00', '2026-06-20T17:00')],
      [],
    )
    expect(out.map(iso)).toEqual([['2026-06-20T09:00', '2026-06-20T17:00']])
  })

  it('keeps shifts on configured holidays only', () => {
    const ev = [shift('a', '2026-06-19T09:00', '2026-06-19T17:00')]
    expect(workOnDaysOff(ev, [])).toEqual([])
    expect(workOnDaysOff(ev, [], new Set(['2026-06-19'])).map(iso)).toEqual([['2026-06-19T09:00', '2026-06-19T17:00']])
  })

  it('clips an overnight shift to the day off', () => {
    const out = workOnDaysOff([shift('a', '2026-06-19T20:00', '2026-06-20T04:00')], [])
    expect(out.map(iso)).toEqual([['2026-06-20T00:00', '2026-06-20T04:00']])
  })

  it('ignores all-day, Free and cancelled events', () => {
    const allDay = { id: 'x', calendarId: 'work', summary: 'Offsite', start: { date: '2026-06-20' }, end: { date: '2026-06-21' } } as GEvent
    const out = workOnDaysOff([
      allDay,
      shift('f', '2026-06-20T09:00', '2026-06-20T10:00', { transparency: 'transparent' }),
      shift('c', '2026-06-20T11:00', '2026-06-20T12:00', { status: 'cancelled' }),
    ], [])
    expect(out).toEqual([])
  })

  it('a blocking keyword rule makes a Free shift count', () => {
    const rule: MetricRule = { id: 'r', name: 'On call', keyword: 'on call', icon: '📟', matchDescription: false, blocking: true }
    const ev = [shift('o', '2026-06-21T09:00', '2026-06-21T17:00', { summary: 'On call', transparency: 'transparent' })]
    expect(workOnDaysOff(ev, [rule]).map(iso)).toEqual([['2026-06-21T09:00', '2026-06-21T17:00']])
  })

  it('blocks the weekend in findFreeRuns while weekday work still does not', () => {
    const shifts = workOnDaysOff(
      [shift('a', '2026-06-16T09:00', '2026-06-16T17:00'), shift('b', '2026-06-20T09:00', '2026-06-20T17:00')],
      [],
    )
    const runs = findFreeRuns(shifts, from, to, { days: 3 })
    expect(runs.map((r) => [r.start, r.end])).toEqual([
      ['2026-06-21', '2026-06-28'],
      ['2026-06-15', '2026-06-19'],
    ])
  })
})

describe('named timed blockers (B-38)', () => {
  const ev = (id: string, summary: string, s: string, e: string, extra: Partial<GEvent> = {}): GEvent =>
    ({ id, calendarId: 'work', summary, start: { dateTime: s }, end: { dateTime: e }, ...extra }) as GEvent
  const hm = (spans: BusyInterval[]) => spans.map((s) => `${format(s.start, 'H:mm')}–${format(s.end, 'H:mm')}`)
  const sat = d('2026-06-20T00:00')

  it('titledBusy keeps one titled interval per event, skipping Free and cancelled', () => {
    const out = titledBusy([
      ev('b', 'Dentist', '2026-06-20T15:00', '2026-06-20T16:00'),
      ev('a', ' Work shift ', '2026-06-20T09:00', '2026-06-20T12:00'),
      ev('f', 'Maybe', '2026-06-20T10:00', '2026-06-20T11:00', { transparency: 'transparent' }),
      ev('c', 'Gone', '2026-06-20T10:00', '2026-06-20T11:00', { status: 'cancelled' }),
    ])
    expect(out.map((t) => t.title)).toEqual(['Work shift', 'Dentist'])
  })

  it('a weekend shift is named with each separate span, grouped by title', () => {
    const work = [
      ev('a', 'Work shift', '2026-06-20T09:00', '2026-06-20T12:00'),
      ev('b', 'Work shift', '2026-06-20T14:00', '2026-06-20T17:00'),
      ev('w', 'Work shift', '2026-06-19T09:00', '2026-06-19T17:00'), // Friday: no block
    ]
    const pieces = workOnDaysOffTitled(work, [])
    const r = blockReason(mergeIntervals(pieces), sat, {}, undefined, pieces)
    expect(r?.kind).toBe('busy')
    if (r?.kind !== 'busy') return
    expect(r.groups.map((g) => g.title)).toEqual(['Work shift'])
    expect(hm(r.groups[0].spans)).toEqual(['9:00–12:00', '14:00–17:00'])
  })

  it('splits a merged block into the events behind it, in time order', () => {
    const labels = titledBusy([
      ev('a', 'Work shift', '2026-06-20T09:00', '2026-06-20T13:00'),
      ev('b', 'Lunch', '2026-06-20T12:00', '2026-06-20T14:00'),
    ])
    const r = blockReason(mergeIntervals(labels), sat, {}, undefined, labels)
    if (r?.kind !== 'busy') throw new Error('expected busy')
    expect(r.groups.map((g) => [g.title, ...hm(g.spans)])).toEqual([
      ['Work shift', '9:00–13:00'],
      ['Lunch', '12:00–14:00'],
    ])
  })

  it('near misses carry the labels; spans are clipped to waking hours', () => {
    const labels = titledBusy([ev('n', 'Night shift', '2026-06-20T19:00', '2026-06-21T07:00')])
    const misses = nearMisses(mergeIntervals(labels), from, to, {}, undefined, 3, labels)
    const r = misses.flatMap((m) => m.blockers).find((b) => b.date === '2026-06-20')
    if (r?.kind !== 'busy') throw new Error('expected busy')
    expect(r.groups.map((g) => [g.title, ...hm(g.spans)])).toEqual([['Night shift', '19:00–22:00']])
  })
})

describe('"Both of us" blockers name whose event (B-75)', () => {
  const ev = (id: string, summary: string, s: string, e: string): GEvent =>
    ({ id, calendarId: 'c', summary, start: { dateTime: s }, end: { dateTime: e } }) as GEvent
  const sat = d('2026-06-20T00:00')

  it('keeps two people’s same-named events as separate, owned groups', () => {
    const labels = [
      ...ownedBy(workOnDaysOffTitled([ev('a', 'Work shift', '2026-06-20T09:00', '2026-06-20T12:00')], []), 'You'),
      ...ownedBy(workOnDaysOffTitled([ev('b', 'Work shift', '2026-06-20T07:00', '2026-06-20T19:00')], []), 'Robin'),
    ]
    const r = blockReason(mergeIntervals(labels), sat, {}, undefined, labels)
    if (r?.kind !== 'busy') throw new Error('expected busy')
    expect(r.groups.map((g) => [g.owner, g.title, g.allDay ?? false])).toEqual([
      ['Robin', 'Work shift', false],
      ['You', 'Work shift', false],
    ])
  })

  it('ownedBy leaves labels untagged without an owner', () => {
    const labels = titledBusy([ev('a', 'X', '2026-06-20T09:00', '2026-06-20T10:00')])
    expect(ownedBy(labels, undefined)).toBe(labels)
  })

  it('flags a timed event covering the whole waking window as all day', () => {
    const labels = titledBusy([ev('c', 'Conference', '2026-06-20T07:00', '2026-06-20T23:00')])
    const r = blockReason(mergeIntervals(labels), sat, {}, undefined, labels)
    if (r?.kind !== 'busy') throw new Error('expected busy')
    expect(r.groups).toHaveLength(1)
    expect(r.groups[0].allDay).toBe(true)
    // 8:00–21:00 leaves part of the window, so it keeps its times.
    const part = titledBusy([ev('p', 'Conference', '2026-06-20T08:00', '2026-06-20T21:00')])
    const r2 = blockReason(mergeIntervals(part), sat, {}, undefined, part)
    if (r2?.kind !== 'busy') throw new Error('expected busy')
    expect(r2.groups[0].allDay).toBeUndefined()
  })

  it('tags all-day events by stream in "Both of us", only then', () => {
    const day = (calendarId: string, id: string, summary: string): GEvent =>
      ({ id, calendarId, summary, start: { date: '2027-01-12' }, end: { date: '2027-01-13' } })
    const streams = {
      own: [day('me', '1', 'Conference')],
      joint: [day('us', '2', 'Wedding')],
      partner: [],
      partnerWork: [day('robin-work', '3', 'Conference')],
      holidayCalendarIds: [],
      owners: { you: 'You', partner: 'Robin', joint: 'Both' },
    }
    const ad = allDayBlockers(tripAllDayEvents({ ...streams, mutual: true }))
    expect(ad.blocking.get('2027-01-12')).toEqual([
      { title: 'Wedding', owner: 'Both' },
      { title: 'Conference', owner: 'You' },
      { title: 'Conference', owner: 'Robin' },
    ])
    const solo = allDayBlockers(tripAllDayEvents({ ...streams, mutual: false }))
    expect(solo.blocking.get('2027-01-12')).toEqual([{ title: 'Conference' }, { title: 'Wedding' }])
  })

  it('a joint calendar that is also yours and the partner’s is labelled "Both" once', () => {
    const wedding: GEvent = { id: 'w', calendarId: 'us', summary: 'Wedding', start: { date: '2027-01-12' }, end: { date: '2027-01-13' } }
    const ad = allDayBlockers(tripAllDayEvents({
      own: [wedding], joint: [wedding], partner: [wedding], partnerWork: [], mutual: true, holidayCalendarIds: [],
      owners: { you: 'You', partner: 'Robin', joint: 'Both' },
    }))
    expect(ad.blocking.get('2027-01-12')).toEqual([{ title: 'Wedding', owner: 'Both' }])
  })
})

describe('ignoredInRuns (B-37)', () => {
  const skipped = new Map([
    ['2027-01-06', ['Trash day']],
    ['2027-01-13', ['Trash day', 'Pay rent']],
    ['2027-01-20', ['Trash day']],
    ['2027-02-01', ['Out of office']],
  ])
  it('dedupes titles inside the runs, in date order', () => {
    const runs = [{ start: '2027-01-04', end: '2027-01-15' }]
    expect(ignoredInRuns(runs, skipped)).toEqual(['Trash day', 'Pay rent'])
  })
  it('counts run edges and skips dates outside every run', () => {
    const runs = [{ start: '2027-01-20', end: '2027-01-22' }, { start: '2027-01-25', end: '2027-02-01' }]
    expect(ignoredInRuns(runs, skipped)).toEqual(['Trash day', 'Out of office'])
    expect(ignoredInRuns([], skipped)).toEqual([])
  })
})
