import { describe, expect, it } from 'vitest'
import {
  allDayOn,
  blocksAny,
  calendarGroup,
  calendarRoleNames,
  toggleAllDay,
  toggleBlocking,
  toggleInArray,
  toggleJoint,
  togglePartnerBlocking,
  togglePartnerWork,
  toggleWork,
} from '../src/lib/calendarRoles'
import { DEFAULT_SETTINGS, type Settings } from '../src/store/settings'

const make = (patch: Partial<Settings>): Settings => ({ ...DEFAULT_SETTINGS, ...patch })

describe('toggleInArray', () => {
  it('adds when absent, removes when present', () => {
    expect(toggleInArray(['a'], 'b')).toEqual(['a', 'b'])
    expect(toggleInArray(['a', 'b'], 'b')).toEqual(['a'])
  })
})

describe('toggleBlocking', () => {
  it('adds a calendar to blocking', () => {
    const s = make({ blockingCalendarIds: [] })
    expect(toggleBlocking(s, 'x')).toEqual({ blockingCalendarIds: ['x'] })
  })

  it('removing blocking also strips the work flag (work ⊆ blocking)', () => {
    const s = make({ blockingCalendarIds: ['x'], workCalendarIds: ['x'] })
    expect(toggleBlocking(s, 'x')).toEqual({
      blockingCalendarIds: [],
      workCalendarIds: [],
    })
  })
})

describe('toggleWork', () => {
  it('is a no-op unless the calendar already blocks', () => {
    const s = make({ blockingCalendarIds: [], workCalendarIds: [] })
    expect(toggleWork(s, 'x')).toEqual({})
  })

  it('toggles work when the calendar blocks', () => {
    const s = make({ blockingCalendarIds: ['x'], workCalendarIds: [] })
    expect(toggleWork(s, 'x')).toEqual({ workCalendarIds: ['x'] })
    const s2 = make({ blockingCalendarIds: ['x'], workCalendarIds: ['x'] })
    expect(toggleWork(s2, 'x')).toEqual({ workCalendarIds: [] })
  })
})

describe('togglePartnerBlocking', () => {
  it('removing partner-blocking clears partner-work and joint', () => {
    const s = make({
      partnerBlockingCalendarIds: ['x'],
      partnerWorkCalendarIds: ['x'],
      jointCalendarIds: ['x'],
    })
    expect(togglePartnerBlocking(s, 'x')).toEqual({
      partnerBlockingCalendarIds: [],
      partnerWorkCalendarIds: [],
      jointCalendarIds: [],
    })
  })
})

describe('togglePartnerWork', () => {
  it('is a no-op unless the calendar is partner-blocking', () => {
    const s = make({ partnerBlockingCalendarIds: [], partnerWorkCalendarIds: [] })
    expect(togglePartnerWork(s, 'x')).toEqual({})
  })
})

describe('toggleJoint', () => {
  it('marking joint implies partner-blocking', () => {
    const s = make({ jointCalendarIds: [], partnerBlockingCalendarIds: [] })
    expect(toggleJoint(s, 'x')).toEqual({
      jointCalendarIds: ['x'],
      partnerBlockingCalendarIds: ['x'],
    })
  })

  it('does not duplicate an existing partner-blocking entry', () => {
    const s = make({ jointCalendarIds: [], partnerBlockingCalendarIds: ['x'] })
    expect(toggleJoint(s, 'x')).toEqual({
      jointCalendarIds: ['x'],
      partnerBlockingCalendarIds: ['x'],
    })
  })

  it('unmarking joint leaves partner-blocking intact', () => {
    const s = make({ jointCalendarIds: ['x'], partnerBlockingCalendarIds: ['x'] })
    expect(toggleJoint(s, 'x')).toEqual({ jointCalendarIds: [] })
  })
})

describe('toggleAllDay', () => {
  it('toggles per-calendar all-day opt-in', () => {
    const s = make({ allDayBlockingCalendarIds: [] })
    expect(toggleAllDay(s, 'x')).toEqual({ allDayBlockingCalendarIds: ['x'] })
  })
})

describe('blocksAny', () => {
  it('is true for any blocking capacity', () => {
    expect(blocksAny(make({ blockingCalendarIds: ['x'] }), 'x')).toBe(true)
    expect(blocksAny(make({ partnerBlockingCalendarIds: ['x'] }), 'x')).toBe(true)
    expect(blocksAny(make({ jointCalendarIds: ['x'] }), 'x')).toBe(true)
    expect(blocksAny(make({}), 'x')).toBe(false)
  })
})

describe('allDayOn', () => {
  it('honors the global flag or the per-calendar opt-in', () => {
    expect(allDayOn(make({ blockAllDayEvents: true }), 'x')).toBe(true)
    expect(allDayOn(make({ allDayBlockingCalendarIds: ['x'] }), 'x')).toBe(true)
    expect(allDayOn(make({}), 'x')).toBe(false)
  })
})

describe('calendarGroup (B-105)', () => {
  it('partner roles win, but only with relationship mode on', () => {
    const both = { blockingCalendarIds: ['x'], jointCalendarIds: ['x'] }
    expect(calendarGroup(make({ ...both, relationshipMode: true }), 'x')).toBe('partner')
    expect(calendarGroup(make({ partnerWorkCalendarIds: ['x'], relationshipMode: true }), 'x')).toBe('partner')
    expect(calendarGroup(make({ ...both, relationshipMode: false }), 'x')).toBe('yours')
    expect(calendarGroup(make({ partnerBlockingCalendarIds: ['x'], relationshipMode: false }), 'x')).toBe('unused')
  })

  it('any of your roles → yours, even with a holiday role too', () => {
    const fields = [
      'blockingCalendarIds',
      'workCalendarIds',
      'dayEventCalendarIds',
      'horizonCalendarIds',
      'allDayBlockingCalendarIds',
    ] as const
    for (const f of fields) {
      expect(calendarGroup(make({ [f]: ['x'], holidayCalendarIds: ['x'] }), 'x'), f).toBe('yours')
    }
  })

  it('only Holiday or Day off → holidays; nothing → unused', () => {
    expect(calendarGroup(make({ holidayCalendarIds: ['x'] }), 'x')).toBe('holidays')
    expect(calendarGroup(make({ dayOffCalendarIds: ['x'] }), 'x')).toBe('holidays')
    expect(calendarGroup(make({}), 'x')).toBe('unused')
  })

  it('the global all-day setting does not pull every calendar into yours', () => {
    expect(calendarGroup(make({ blockAllDayEvents: true }), 'x')).toBe('unused')
  })
})

describe('calendarRoleNames (B-105)', () => {
  it('names the roles in switch order', () => {
    const s = make({
      blockingCalendarIds: ['w'],
      workCalendarIds: ['w'],
      dayEventCalendarIds: ['w'],
      horizonCalendarIds: ['w'],
    })
    expect(calendarRoleNames(s, 'w').join(', ')).toBe('Blocks time, Work, Show events, Sets the horizon')
  })

  it('uses the partner name, and drops partner roles with the mode off', () => {
    const p = {
      dayEventCalendarIds: ['r'],
      partnerBlockingCalendarIds: ['r'],
      partnerWorkCalendarIds: ['r'],
      partnerName: 'Robin',
    }
    expect(calendarRoleNames(make({ ...p, relationshipMode: true }), 'r').join(', ')).toBe(
      "Show events, Robin is busy, Robin's work",
    )
    expect(calendarRoleNames(make({ ...p, relationshipMode: false }), 'r')).toEqual(['Show events'])
  })
})
