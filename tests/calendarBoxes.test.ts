import { describe, expect, it } from 'vitest'
import {
  addToBox,
  boxDifferences,
  calendarBoxes,
  canCopy,
  dropTargets,
  moveBetweenBoxes,
  removeFromBox,
  stopUsingCalendar,
  visibleBoxes,
} from '../src/lib/calendarRoles'
import { BANK_HOLIDAYS_ID } from '../src/lib/builtinCalendars'
import { DEFAULT_SETTINGS, type Settings } from '../src/store/settings'

// The defaults put US bank holidays in Days off; start these tests with nothing placed.
const make = (patch: Partial<Settings>): Settings => ({
  ...DEFAULT_SETTINGS,
  holidayCalendarIds: [],
  dayOffCalendarIds: [],
  ...patch,
})
const rel = (patch: Partial<Settings> = {}) => make({ relationshipMode: true, ...patch })
const apply = (s: Settings, patch: Partial<Settings>): Settings => ({ ...s, ...patch })

describe('visibleBoxes', () => {
  it('relationship mode off → no partner row or Both', () => {
    expect(visibleBoxes(make({}))).toEqual(['you-work', 'you-other', 'days-off'])
  })
  it('relationship mode on → all six', () => {
    expect(visibleBoxes(rel())).toHaveLength(6)
  })
})

describe('calendarBoxes (reading today’s switches)', () => {
  it('Blocks time, Work and Day off → You, at work, and Days off', () => {
    const s = make({ blockingCalendarIds: ['x'], workCalendarIds: ['x'], dayOffCalendarIds: ['x'] })
    expect(calendarBoxes(s, 'x')).toEqual(['you-work', 'days-off'])
  })
  it('Joint → in Both only, whatever else is on', () => {
    const s = rel({
      jointCalendarIds: ['x'],
      blockingCalendarIds: ['x'],
      workCalendarIds: ['x'],
      partnerBlockingCalendarIds: ['x'],
    })
    expect(calendarBoxes(s, 'x')).toEqual(['both'])
  })
  it('saved Joint without Blocks time → in Both', () => {
    expect(calendarBoxes(rel({ jointCalendarIds: ['us'], partnerBlockingCalendarIds: ['us'] }), 'us')).toEqual(['both'])
  })
  it('relationship mode off → Blocks time + Joint sits in You, other plans', () => {
    const s = make({ blockingCalendarIds: ['x'], jointCalendarIds: ['x'], partnerBlockingCalendarIds: ['x'] })
    expect(calendarBoxes(s, 'x')).toEqual(['you-other'])
  })
  it('only Holiday or only Day off → Days off', () => {
    expect(calendarBoxes(make({ holidayCalendarIds: ['h'] }), 'h')).toEqual(['days-off'])
    expect(calendarBoxes(make({ dayOffCalendarIds: ['d'] }), 'd')).toEqual(['days-off'])
  })
  it('only Show events or Sets the horizon → no box', () => {
    expect(calendarBoxes(make({ dayEventCalendarIds: ['x'], horizonCalendarIds: ['x'] }), 'x')).toEqual([])
  })
  it('partner busy + partner work → partner, at work', () => {
    const s = rel({ partnerBlockingCalendarIds: ['p'], partnerWorkCalendarIds: ['p'] })
    expect(calendarBoxes(s, 'p')).toEqual(['partner-work'])
  })
})

describe('addToBox (the plan’s table)', () => {
  it('You, at work → Blocks time, Work, and List events for an unused calendar', () => {
    const s = apply(make({}), addToBox(make({}), 'x', 'you-work'))
    expect(s.blockingCalendarIds).toEqual(['x'])
    expect(s.workCalendarIds).toEqual(['x'])
    expect(s.dayEventCalendarIds).toEqual(['x'])
  })
  it('You, other plans → Blocks time only', () => {
    const s = apply(make({}), addToBox(make({}), 'x', 'you-other'))
    expect(s.blockingCalendarIds).toEqual(['x'])
    expect(s.workCalendarIds).toEqual([])
  })
  it('partner boxes → partner is busy (+ partner’s work)', () => {
    const w = apply(rel(), addToBox(rel(), 'p', 'partner-work'))
    expect(w.partnerBlockingCalendarIds).toEqual(['p'])
    expect(w.partnerWorkCalendarIds).toEqual(['p'])
    const o = apply(rel(), addToBox(rel(), 'p', 'partner-other'))
    expect(o.partnerWorkCalendarIds).toEqual([])
  })
  it('Both really means both: Blocks time, Joint and partner is busy', () => {
    const s = apply(rel(), addToBox(rel(), 'us', 'both'))
    expect(s.blockingCalendarIds).toEqual(['us'])
    expect(s.jointCalendarIds).toEqual(['us'])
    expect(s.partnerBlockingCalendarIds).toEqual(['us'])
    expect(calendarBoxes(s, 'us')).toEqual(['both'])
  })
  it('Days off → Holiday and Day off, no List events', () => {
    const s = apply(make({}), addToBox(make({}), 'h', 'days-off'))
    expect(s.holidayCalendarIds).toEqual(['h'])
    expect(s.dayOffCalendarIds).toEqual(['h'])
    expect(s.dayEventCalendarIds).toEqual([])
  })
  it('a calendar already in a busy box doesn’t get List events turned back on', () => {
    const before = make({ blockingCalendarIds: ['x'], holidayCalendarIds: [] })
    expect(addToBox(before, 'x', 'days-off').dayEventCalendarIds).toBeUndefined()
  })
  it('moving to Both takes it out of the You and partner rows', () => {
    const before = rel({ blockingCalendarIds: ['x'], workCalendarIds: ['x'], partnerBlockingCalendarIds: ['x'] })
    const s = apply(before, addToBox(before, 'x', 'both'))
    expect(calendarBoxes(s, 'x')).toEqual(['both'])
    expect(s.workCalendarIds).toEqual([])
  })
})

describe('moving and removing', () => {
  it('Personal from You, other plans to You, at work → only in You, at work', () => {
    const before = make({ blockingCalendarIds: ['p'] })
    const s = apply(before, moveBetweenBoxes(before, 'p', 'you-other', 'you-work'))
    expect(calendarBoxes(s, 'p')).toEqual(['you-work'])
  })
  it('from Both to You, other plans → Blocks time stays, Joint and partner busy go', () => {
    const before = rel({ blockingCalendarIds: ['us'], jointCalendarIds: ['us'], partnerBlockingCalendarIds: ['us'] })
    const s = apply(before, moveBetweenBoxes(before, 'us', 'both', 'you-other'))
    expect(s.blockingCalendarIds).toEqual(['us'])
    expect(s.jointCalendarIds).toEqual([])
    expect(s.partnerBlockingCalendarIds).toEqual([])
    expect(calendarBoxes(s, 'us')).toEqual(['you-other'])
  })
  it('taking a calendar out of Both turns off Blocks time, Joint and partner is busy', () => {
    const before = rel({ blockingCalendarIds: ['us'], jointCalendarIds: ['us'], partnerBlockingCalendarIds: ['us'] })
    expect(removeFromBox(before, 'us', 'both')).toEqual({
      blockingCalendarIds: [],
      jointCalendarIds: [],
      partnerBlockingCalendarIds: [],
    })
  })
  it('School in You, at work and Days off, dragged from Days off → still in You, at work', () => {
    const before = make({
      blockingCalendarIds: ['school'],
      workCalendarIds: ['school'],
      holidayCalendarIds: ['school'],
      dayOffCalendarIds: ['school'],
    })
    const s = apply(before, removeFromBox(before, 'school', 'days-off'))
    expect(calendarBoxes(s, 'school')).toEqual(['you-work'])
  })
  it('Stop using turns everything off', () => {
    const before = make({
      blockingCalendarIds: ['x'],
      workCalendarIds: ['x'],
      dayEventCalendarIds: ['x', 'y'],
      horizonCalendarIds: ['x'],
      allDayBlockingCalendarIds: ['x'],
      dayOffCalendarIds: ['x'],
    })
    const s = apply(before, stopUsingCalendar(before, 'x'))
    expect(calendarBoxes(s, 'x')).toEqual([])
    expect(s.dayEventCalendarIds).toEqual(['y'])
    expect(s.horizonCalendarIds).toEqual([])
    expect(s.allDayBlockingCalendarIds).toEqual([])
  })
})

describe('boxDifferences (the sliders icon)', () => {
  it('a calendar placed by the grid has no differences', () => {
    const s = apply(make({}), addToBox(make({}), 'gym', 'you-other'))
    expect(boxDifferences(s, 'gym')).toEqual([])
    const d = apply(make({}), addToBox(make({}), 'h', 'days-off'))
    expect(boxDifferences(d, 'h')).toEqual([])
  })
  it('Gym with "List events in day card" off → icon', () => {
    expect(boxDifferences(make({ blockingCalendarIds: ['gym'] }), 'gym')).toEqual([
      'List events in day card: off',
    ])
  })
  it('saved Joint without Blocks time → "Blocks your time" is off', () => {
    const s = rel({ jointCalendarIds: ['us'], partnerBlockingCalendarIds: ['us'], dayEventCalendarIds: ['us'] })
    expect(boxDifferences(s, 'us')).toEqual(['Blocks your time: off'])
  })
  it('in "Not used" with Show events or Sets the horizon → icon', () => {
    expect(boxDifferences(make({ dayEventCalendarIds: ['x'], horizonCalendarIds: ['x'] }), 'x')).toEqual([
      'List events in day card: on',
      'Sets the horizon: on',
    ])
  })
  it('only Holiday in Days off → Day off is named', () => {
    expect(boxDifferences(make({ holidayCalendarIds: ['h'] }), 'h')).toEqual(['Day off: off'])
  })
})

describe('dropTargets and the plus', () => {
  it('a copy from You, at work → the two partner boxes and Days off', () => {
    const s = rel({ blockingCalendarIds: ['school'], workCalendarIds: ['school'] })
    expect(dropTargets(s, 'school', 'copy')).toEqual(['partner-work', 'partner-other', 'days-off'])
  })
  it('School in You, at work → plus → Days off → in both', () => {
    const before = make({ blockingCalendarIds: ['school'], workCalendarIds: ['school'] })
    expect(dropTargets(before, 'school', 'copy')).toContain('days-off')
    const s = apply(before, addToBox(before, 'school', 'days-off'))
    expect(calendarBoxes(s, 'school')).toEqual(['you-work', 'days-off'])
  })
  it('nowhere left to go → no plus', () => {
    const s = make({ blockingCalendarIds: ['x'], holidayCalendarIds: ['x'] })
    expect(canCopy(s, 'x')).toBe(false)
    const both = rel({ jointCalendarIds: ['x'], dayOffCalendarIds: ['x'] })
    expect(canCopy(both, 'x')).toBe(false)
  })
  it('US bank holidays → only Days off, and no plus', () => {
    expect(dropTargets(rel(), BANK_HOLIDAYS_ID, 'move')).toEqual(['days-off'])
    expect(canCopy(rel({ holidayCalendarIds: [BANK_HOLIDAYS_ID] }), BANK_HOLIDAYS_ID)).toBe(false)
  })
  it('moving a card → every visible box but its own', () => {
    const s = make({ blockingCalendarIds: ['p'] })
    expect(dropTargets(s, 'p', 'move', 'you-other')).toEqual(['you-work', 'days-off'])
  })
})
