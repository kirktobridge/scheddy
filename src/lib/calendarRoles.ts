import type { Settings } from '../store/settings'

/** Add `id` if absent, remove it if present. Returns a new array. */
export function toggleInArray(arr: string[], id: string): string[] {
  return arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]
}

// Each helper returns the settings patch for one cell toggle. The subset
// invariants (work ⊆ blocking, joint ⟹ partnerBlocking, etc.) live here so
// they are testable without rendering the CalendarsPanel.

/** Removing "blocks time" also strips the work flag (work ⊆ blocking). */
export function toggleBlocking(settings: Settings, id: string): Partial<Settings> {
  if (settings.blockingCalendarIds.includes(id)) {
    return {
      blockingCalendarIds: settings.blockingCalendarIds.filter((x) => x !== id),
      workCalendarIds: settings.workCalendarIds.filter((x) => x !== id),
    }
  }
  return { blockingCalendarIds: [...settings.blockingCalendarIds, id] }
}

/** Work ⊆ blocking: a no-op unless the calendar already blocks. */
export function toggleWork(settings: Settings, id: string): Partial<Settings> {
  if (!settings.blockingCalendarIds.includes(id)) return {}
  return { workCalendarIds: toggleInArray(settings.workCalendarIds, id) }
}

export function toggleHoliday(settings: Settings, id: string): Partial<Settings> {
  return { holidayCalendarIds: toggleInArray(settings.holidayCalendarIds, id) }
}

/** Day off (B-50): the calendar's all-day events are days you don't work. */
export function toggleDayOff(settings: Settings, id: string): Partial<Settings> {
  return { dayOffCalendarIds: toggleInArray(settings.dayOffCalendarIds, id) }
}

export function toggleDayEvents(settings: Settings, id: string): Partial<Settings> {
  return { dayEventCalendarIds: toggleInArray(settings.dayEventCalendarIds, id) }
}

export function toggleHorizon(settings: Settings, id: string): Partial<Settings> {
  return { horizonCalendarIds: toggleInArray(settings.horizonCalendarIds, id) }
}

/** Per-calendar all-day opt-in: blocks even when the global setting is off. */
export function toggleAllDay(settings: Settings, id: string): Partial<Settings> {
  return { allDayBlockingCalendarIds: toggleInArray(settings.allDayBlockingCalendarIds, id) }
}

// Partner "work" and "joint" ⊆ partner "blocks time", mirroring the personal calendars.

export function togglePartnerBlocking(settings: Settings, id: string): Partial<Settings> {
  if (settings.partnerBlockingCalendarIds.includes(id)) {
    return {
      partnerBlockingCalendarIds: settings.partnerBlockingCalendarIds.filter((x) => x !== id),
      partnerWorkCalendarIds: settings.partnerWorkCalendarIds.filter((x) => x !== id),
      jointCalendarIds: settings.jointCalendarIds.filter((x) => x !== id),
    }
  }
  return { partnerBlockingCalendarIds: [...settings.partnerBlockingCalendarIds, id] }
}

/** Partner work ⊆ partner blocking: a no-op unless the calendar already blocks. */
export function togglePartnerWork(settings: Settings, id: string): Partial<Settings> {
  if (!settings.partnerBlockingCalendarIds.includes(id)) return {}
  return { partnerWorkCalendarIds: toggleInArray(settings.partnerWorkCalendarIds, id) }
}

/** Joint events block the partner too, so marking joint implies partner "blocks time". */
export function toggleJoint(settings: Settings, id: string): Partial<Settings> {
  if (settings.jointCalendarIds.includes(id)) {
    return { jointCalendarIds: settings.jointCalendarIds.filter((x) => x !== id) }
  }
  return {
    jointCalendarIds: [...settings.jointCalendarIds, id],
    partnerBlockingCalendarIds: settings.partnerBlockingCalendarIds.includes(id)
      ? settings.partnerBlockingCalendarIds
      : [...settings.partnerBlockingCalendarIds, id],
  }
}

/** Whether a calendar blocks in any capacity (you, partner, or joint). */
export function blocksAny(settings: Settings, id: string): boolean {
  return (
    settings.blockingCalendarIds.includes(id) ||
    settings.partnerBlockingCalendarIds.includes(id) ||
    settings.jointCalendarIds.includes(id)
  )
}

/**
 * Whether all-day events from this calendar count as busy: either the global
 * setting is on, or the calendar is in the per-calendar opt-in list.
 */
export function allDayOn(settings: Settings, id: string): boolean {
  return settings.blockAllDayEvents || settings.allDayBlockingCalendarIds.includes(id)
}

export type CalendarGroup = 'partner' | 'yours' | 'holidays' | 'unused'

/**
 * B-105: the group a calendar sits in on the Calendars page; first match wins.
 * Partner is busy, Partner's work or Joint → partner (only with relationship
 * mode on; off, those roles don't count). Blocks time, Work, Show events, Sets
 * the horizon or its own "All-day events block" → yours. Only Holiday or Day
 * off → holidays. Nothing on → unused. The global "block all-day events"
 * setting turns every calendar's switch on, so only the per-calendar opt-in
 * counts here.
 */
export function calendarGroup(settings: Settings, id: string): CalendarGroup {
  if (
    settings.relationshipMode &&
    (settings.partnerBlockingCalendarIds.includes(id) ||
      settings.partnerWorkCalendarIds.includes(id) ||
      settings.jointCalendarIds.includes(id))
  )
    return 'partner'
  if (
    settings.blockingCalendarIds.includes(id) ||
    settings.workCalendarIds.includes(id) ||
    settings.dayEventCalendarIds.includes(id) ||
    settings.horizonCalendarIds.includes(id) ||
    settings.allDayBlockingCalendarIds.includes(id)
  )
    return 'yours'
  if (settings.holidayCalendarIds.includes(id) || settings.dayOffCalendarIds.includes(id)) return 'holidays'
  return 'unused'
}

/** The order of the groups on the page (the mockup's). */
export const CALENDAR_GROUPS: CalendarGroup[] = ['yours', 'partner', 'holidays', 'unused']

/** The partner's name for role labels, "Partner" when unset. */
export function partnerLabel(settings: Settings): string {
  return settings.partnerName.trim() || 'Partner'
}

/** Role names in switch order, e.g. Personal → ["Blocks time", "Show events"]. */
export function calendarRoleNames(settings: Settings, id: string): string[] {
  const partner = partnerLabel(settings)
  const rel = settings.relationshipMode
  const roles: [boolean, string][] = [
    [settings.blockingCalendarIds.includes(id), 'Blocks time'],
    [settings.workCalendarIds.includes(id), 'Work'],
    [settings.holidayCalendarIds.includes(id), 'Holiday'],
    [settings.dayOffCalendarIds.includes(id), 'Day off'],
    [settings.dayEventCalendarIds.includes(id), 'Show events'],
    [settings.horizonCalendarIds.includes(id), 'Sets the horizon'],
    [settings.allDayBlockingCalendarIds.includes(id), 'All-day events block'],
    [rel && settings.partnerBlockingCalendarIds.includes(id), `${partner} is busy`],
    [rel && settings.partnerWorkCalendarIds.includes(id), `${partner}'s work`],
    [rel && settings.jointCalendarIds.includes(id), 'Joint'],
  ]
  return roles.filter(([on]) => on).map(([, name]) => name)
}

// ---------------------------------------------------------------------------
// B-122: the "Time-Blocking Calendars" grid. Each box stands for a set of today's switches;
// no new setting is stored. These pure functions read a calendar's boxes from
// its switches and turn a drop, a move or a removal back into a settings patch.

export type CalendarBox =
  | 'you-work'
  | 'you-other'
  | 'partner-work'
  | 'partner-other'
  | 'both-work'
  | 'both-other'
  | 'days-off'

/** Grid order: You row, partner row, Both, then Days off. */
export const CALENDAR_BOXES: CalendarBox[] = [
  'you-work',
  'you-other',
  'partner-work',
  'partner-other',
  'both-work',
  'both-other',
  'days-off',
]

const PARTNER_BOXES: CalendarBox[] = ['partner-work', 'partner-other', 'both-work', 'both-other']

/** B-136: Both has a Working Hours box and a Social/Other box, like You and the partner. */
export function isBothBox(box: CalendarBox | undefined): boolean {
  return box === 'both-work' || box === 'both-other'
}

/** The boxes on screen: no partner row or Both with relationship mode off. */
export function visibleBoxes(settings: Settings): CalendarBox[] {
  return settings.relationshipMode ? CALENDAR_BOXES : CALENDAR_BOXES.filter((b) => !PARTNER_BOXES.includes(b))
}

/** One box per person, and Both can't go with You or the partner. */
const CONFLICTS: Record<CalendarBox, CalendarBox[]> = {
  'you-work': ['you-other', 'both-work', 'both-other'],
  'you-other': ['you-work', 'both-work', 'both-other'],
  'partner-work': ['partner-other', 'both-work', 'both-other'],
  'partner-other': ['partner-work', 'both-work', 'both-other'],
  'both-work': ['both-other', 'you-work', 'you-other', 'partner-work', 'partner-other'],
  'both-other': ['both-work', 'you-work', 'you-other', 'partner-work', 'partner-other'],
  'days-off': [],
}

/**
 * The boxes a calendar sits in, read from its switches (opening the page
 * changes nothing). With relationship mode on, Joint → a Both box only: with
 * Work or partner's work on → Both × Working Hours, else Both × Social/Other. Otherwise
 * Blocks time (+ Work) → a You box; partner is busy (+ partner's work) → a
 * partner box; Holiday or Day off → Days off.
 */
export function calendarBoxes(settings: Settings, id: string): CalendarBox[] {
  const has = (ids: string[]) => ids.includes(id)
  const rel = settings.relationshipMode
  const out: CalendarBox[] = []
  if (rel && has(settings.jointCalendarIds)) {
    out.push(has(settings.workCalendarIds) || has(settings.partnerWorkCalendarIds) ? 'both-work' : 'both-other')
  } else {
    if (has(settings.blockingCalendarIds)) out.push(has(settings.workCalendarIds) ? 'you-work' : 'you-other')
    if (rel && has(settings.partnerBlockingCalendarIds))
      out.push(has(settings.partnerWorkCalendarIds) ? 'partner-work' : 'partner-other')
  }
  if (has(settings.holidayCalendarIds) || has(settings.dayOffCalendarIds)) out.push('days-off')
  return out
}

type IdListKey =
  | 'blockingCalendarIds'
  | 'workCalendarIds'
  | 'partnerBlockingCalendarIds'
  | 'partnerWorkCalendarIds'
  | 'jointCalendarIds'
  | 'holidayCalendarIds'
  | 'dayOffCalendarIds'
  | 'dayEventCalendarIds'
  | 'horizonCalendarIds'
  | 'allDayBlockingCalendarIds'

const BOTH_SWITCHES: IdListKey[] = ['blockingCalendarIds', 'jointCalendarIds', 'partnerBlockingCalendarIds']
/** Both × Working Hours: Both's switches plus Work and the partner's work. */
const BOTH_WORK_SWITCHES: IdListKey[] = [...BOTH_SWITCHES, 'workCalendarIds', 'partnerWorkCalendarIds']

/** The switches a calendar loses when it leaves a box. */
const BOX_CLEARS: Record<CalendarBox, IdListKey[]> = {
  'you-work': ['blockingCalendarIds', 'workCalendarIds'],
  'you-other': ['blockingCalendarIds', 'workCalendarIds'],
  'partner-work': ['partnerBlockingCalendarIds', 'partnerWorkCalendarIds'],
  'partner-other': ['partnerBlockingCalendarIds', 'partnerWorkCalendarIds'],
  'both-work': BOTH_WORK_SWITCHES,
  'both-other': BOTH_WORK_SWITCHES,
  'days-off': ['holidayCalendarIds', 'dayOffCalendarIds'],
}

/** The switches a box turns on (the plan's table). */
const BOX_SETS: Record<CalendarBox, IdListKey[]> = {
  'you-work': ['blockingCalendarIds', 'workCalendarIds'],
  'you-other': ['blockingCalendarIds'],
  'partner-work': ['partnerBlockingCalendarIds', 'partnerWorkCalendarIds'],
  'partner-other': ['partnerBlockingCalendarIds'],
  'both-work': BOTH_WORK_SWITCHES,
  'both-other': BOTH_SWITCHES,
  'days-off': ['holidayCalendarIds', 'dayOffCalendarIds'],
}

/** Removes then adds `id` in the named lists, as one patch with only the lists that changed. */
function editLists(settings: Settings, id: string, clear: IdListKey[], set: IdListKey[]): Partial<Settings> {
  const patch: Partial<Record<IdListKey, string[]>> = {}
  const cur = (k: IdListKey) => patch[k] ?? settings[k]
  for (const k of clear) if (cur(k).includes(id)) patch[k] = cur(k).filter((x) => x !== id)
  for (const k of set) if (!cur(k).includes(id)) patch[k] = [...cur(k), id]
  return patch
}

/** Takes a calendar out of one box; it stays in any others. */
export function removeFromBox(settings: Settings, id: string, box: CalendarBox): Partial<Settings> {
  return editLists(settings, id, BOX_CLEARS[box], [])
}

/**
 * Puts a calendar in a box. It first leaves any box that conflicts (a drop in
 * Both takes it out of the You and partner rows), and a calendar that was in
 * no "Time-Blocking Calendars" box also gets "List events in day card".
 */
export function addToBox(settings: Settings, id: string, box: CalendarBox): Partial<Settings> {
  const current = calendarBoxes(settings, id)
  // B-136: from one Both box to the other, only the two work switches change.
  if (isBothBox(box) && current.some((b) => isBothBox(b) && b !== box)) {
    const work: IdListKey[] = ['workCalendarIds', 'partnerWorkCalendarIds']
    if (box === 'both-other') return editLists(settings, id, work, [])
    // Work ⊆ blocking: with "Blocks your time" off, only the partner's work turns on.
    const blocks = settings.blockingCalendarIds.includes(id)
    return editLists(settings, id, [], blocks ? work : ['partnerWorkCalendarIds'])
  }
  const clear = CONFLICTS[box].filter((b) => current.includes(b)).flatMap((b) => BOX_CLEARS[b])
  // "Social/Other" boxes don't carry a Work flag.
  if (box === 'you-other' || box === 'both-other') clear.push('workCalendarIds')
  if (box === 'partner-other' || box === 'both-other') clear.push('partnerWorkCalendarIds')
  const set = [...BOX_SETS[box]]
  if (box !== 'days-off' && !current.some((b) => b !== 'days-off')) set.push('dayEventCalendarIds')
  return editLists(settings, id, clear, set)
}

/** Drags a card from one box to another: it leaves `from`, then lands in `to`. */
export function moveBetweenBoxes(
  settings: Settings,
  id: string,
  from: CalendarBox,
  to: CalendarBox,
): Partial<Settings> {
  if (isBothBox(from) && isBothBox(to)) return addToBox(settings, id, to)
  const removed = removeFromBox(settings, id, from)
  return { ...removed, ...addToBox({ ...settings, ...removed }, id, to) }
}

/** "Stop using": out of every box, every switch off. */
export function stopUsingCalendar(settings: Settings, id: string): Partial<Settings> {
  return editLists(
    settings,
    id,
    [
      'blockingCalendarIds',
      'workCalendarIds',
      'partnerBlockingCalendarIds',
      'partnerWorkCalendarIds',
      'jointCalendarIds',
      'holidayCalendarIds',
      'dayOffCalendarIds',
      'dayEventCalendarIds',
      'horizonCalendarIds',
      'allDayBlockingCalendarIds',
    ],
    [],
  )
}

/**
 * Where a calendar can go. Moving (`from` given, or from the list): every
 * visible box but its own. A copy (the plus): only boxes that push nothing
 * out. US bank holidays can only be in Days off, and never copied.
 */
export function dropTargets(
  settings: Settings,
  id: string,
  mode: 'move' | 'copy',
  from?: CalendarBox,
): CalendarBox[] {
  const current = calendarBoxes(settings, id)
  const boxes = isBuiltinId(id) ? (['days-off'] as CalendarBox[]) : visibleBoxes(settings)
  if (mode === 'copy') {
    if (isBuiltinId(id)) return []
    return boxes.filter((b) => !current.includes(b) && !CONFLICTS[b].some((c) => current.includes(c)))
  }
  return boxes.filter((b) => b !== from && !(from === undefined && current.includes(b)))
}

/** Whether a card shows the plus: there's somewhere a copy can go. */
export function canCopy(settings: Settings, id: string): boolean {
  return dropTargets(settings, id, 'copy').length > 0
}

/**
 * The sliders icon: each switch that differs from what the calendar's boxes
 * normally set, named for the hover text. Empty → no icon. Gym in You, other
 * plans with "List events in day card" off → ["List events in day card: off"].
 */
export function boxDifferences(settings: Settings, id: string): string[] {
  const has = (ids: string[]) => ids.includes(id)
  const boxes = calendarBoxes(settings, id)
  const busy = boxes.some((b) => b !== 'days-off')
  const out: string[] = []
  if (busy !== has(settings.dayEventCalendarIds))
    out.push(`List events in day card: ${has(settings.dayEventCalendarIds) ? 'on' : 'off'}`)
  if (has(settings.horizonCalendarIds)) out.push('Sets the horizon: on')
  if (has(settings.allDayBlockingCalendarIds)) out.push('All-day events block time: on')
  if (boxes.some(isBothBox) && !has(settings.blockingCalendarIds)) out.push('Blocks your time: off')
  if (boxes.includes('days-off')) {
    if (!has(settings.holidayCalendarIds)) out.push('Holiday notes: off')
    if (!has(settings.dayOffCalendarIds)) out.push('Day off: off')
  }
  return out
}

/** Mirrors isBuiltinCalendar without importing the built-in event code. */
function isBuiltinId(id: string): boolean {
  return id.startsWith('builtin:')
}
