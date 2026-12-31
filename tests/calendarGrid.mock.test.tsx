// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import { MOCK_CALENDARS, MOCK_EXTRA_CALENDARS } from '../src/api/mock'
import CalendarGrid from '../src/pages/settings/CalendarGrid'
import { getSettings, useSettings, type Settings } from '../src/store/settings'
import { BANK_HOLIDAYS_ID } from '../src/lib/builtinCalendars'

// B-122: the grid on its own, fed the live settings store.
function Grid() {
  const [settings, update] = useSettings()
  return <CalendarGrid calendars={MOCK_CALENDARS} settings={settings} update={update} />
}

const box = (label: string) => screen.getByRole('group', { name: label })
const list = () => screen.getByTestId('unused-list')
const cardIn = (label: string, id: string) => box(label).querySelector<HTMLElement>(`[data-card="${id}"]`)
const row = (id: string) => list().querySelector<HTMLElement>(`[data-calendar-row="${id}"]`)

type User = ReturnType<typeof userEvent.setup>
/** Press on `from`, move, let go over `to`. */
const drag = (user: User, from: HTMLElement, to: HTMLElement) =>
  user.pointer([
    { keys: '[MouseLeft>]', target: from, coords: { x: 10, y: 10 } },
    { target: to, coords: { x: 60, y: 60 } },
    { keys: '[/MouseLeft]', target: to, coords: { x: 60, y: 60 } },
  ])

const render =(overrides: Partial<Settings> = {}) => renderMock(<Grid />, overrides)

describe('CalendarGrid (B-122)', () => {
  it('reads each calendar\'s boxes from its switches', () => {
    render({ relationshipMode: true, partnerName: 'Robin' })
    const s = getSettings()
    // Whatever the mock's switches are, the grid matches calendarBoxes.
    expect(cardIn('Holiday Calendars', BANK_HOLIDAYS_ID)).toBeTruthy()
    for (const id of s.blockingCalendarIds.filter((x) => !s.jointCalendarIds.includes(x))) {
      const label = s.workCalendarIds.includes(id) ? 'You, Working Hours' : 'You, Social/Other'
      expect(cardIn(label, id)).toBeTruthy()
    }
  })

  it('B-137: each heading starts in the boxes column, like the table under it', () => {
    render({ relationshipMode: true, partnerName: 'Robin' })
    const pairs: [string, string][] = [
      ['Time-Blocking Calendars', 'You, Working Hours'],
      ['Holiday Calendars', 'Holiday Calendars'],
    ]
    for (const [heading, first] of pairs) {
      const h = screen.getByRole('heading', { name: heading })
      const cell = h.closest<HTMLElement>('[data-heading-row]')!
      expect(cell.className).toMatch(/\bcol-start-2\b/)
      expect(cell.className).toMatch(/\bcol-span-2\b/)
      // Same column template as the table, so column 2 is the first box's left edge.
      const headGrid = cell.parentElement!
      const boxGrid = box(first).parentElement!
      expect(headGrid).not.toBe(boxGrid)
      expect(headGrid.className).toBe(boxGrid.className)
      expect(headGrid.className).toContain('grid-cols-[5.5rem_13rem_13rem]')
    }
  })

  it('has no partner or Both rows with relationship mode off', () => {
    render({ relationshipMode: false })
    expect(screen.queryByRole('group', { name: 'Both, Working Hours' })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Both, Social/Other' })).toBeNull()
    expect(screen.getByRole('group', { name: 'You, Working Hours' })).toBeTruthy()
  })

  it('click a list row, then a box → it goes there and leaves the list', async () => {
    const user = userEvent.setup()
    render({
      relationshipMode: true,
      partnerName: 'Robin',
      blockingCalendarIds: [],
      workCalendarIds: [],
      jointCalendarIds: [],
      partnerBlockingCalendarIds: [],
      partnerWorkCalendarIds: [],
      dayEventCalendarIds: [],
      horizonCalendarIds: [],
    })
    await user.click(row('mock-work')!)
    expect(box('You, Working Hours').getAttribute('data-lit')).toBe('true')
    await user.click(box('You, Working Hours'))
    expect(cardIn('You, Working Hours', 'mock-work')).toBeTruthy()
    expect(row('mock-work')).toBeNull()
    const s = getSettings()
    expect(s.blockingCalendarIds).toContain('mock-work')
    expect(s.workCalendarIds).toContain('mock-work')
    expect(s.dayEventCalendarIds).toContain('mock-work')
  })

  it('Escape puts it back and nothing changes', async () => {
    const user = userEvent.setup()
    render({ blockingCalendarIds: [], workCalendarIds: [], dayEventCalendarIds: [] })
    const before = getSettings()
    await user.click(row('mock-personal')!)
    await user.keyboard('{Escape}')
    expect(box('You, Social/Other').getAttribute('data-lit')).toBeNull()
    await user.click(box('You, Social/Other'))
    expect(getSettings().blockingCalendarIds).toEqual(before.blockingCalendarIds)
  })

  it('drags a card between boxes: Social/Other → Working Hours', async () => {
    const user = userEvent.setup()
    render({ blockingCalendarIds: ['mock-personal'], workCalendarIds: [], jointCalendarIds: [] })
    await drag(user, cardIn('You, Social/Other', 'mock-personal')!, box('You, Working Hours'))
    expect(cardIn('You, Working Hours', 'mock-personal')).toBeTruthy()
    expect(cardIn('You, Social/Other', 'mock-personal')).toBeNull()
    expect(screen.queryByRole('group', { name: 'Personal (mock) switches' })).toBeNull()
  })

  it('drags a list row into a box', async () => {
    const user = userEvent.setup()
    render({ blockingCalendarIds: [], workCalendarIds: [], dayEventCalendarIds: [] })
    await drag(user, row('mock-personal')!, box('You, Social/Other'))
    expect(cardIn('You, Social/Other', 'mock-personal')).toBeTruthy()
  })

  it('the first click after a drag still works', async () => {
    const user = userEvent.setup()
    render({ blockingCalendarIds: [], workCalendarIds: [], dayEventCalendarIds: [] })
    await drag(user, row('mock-personal')!, box('You, Social/Other'))
    await user.click(row('mock-work')!)
    expect(row('mock-work')!.getAttribute('aria-pressed')).toBe('true')
    expect(box('You, Working Hours').getAttribute('data-lit')).toBe('true')
  })

  it('the first click on a card after a drag opens its switches', async () => {
    const user = userEvent.setup()
    render({ blockingCalendarIds: ['mock-personal'], workCalendarIds: [], jointCalendarIds: [] })
    await drag(user, cardIn('You, Social/Other', 'mock-personal')!, box('You, Working Hours'))
    await user.click(cardIn('You, Working Hours', 'mock-personal')!)
    expect(screen.getByRole('group', { name: 'Personal (mock) switches' })).toBeTruthy()
  })

  it('a click outside the grid puts it back and nothing changes', async () => {
    const user = userEvent.setup()
    render({ blockingCalendarIds: [], workCalendarIds: [], dayEventCalendarIds: [] })
    const before = getSettings()
    await user.click(row('mock-personal')!)
    await user.click(document.body)
    expect(document.querySelector('[data-lit]')).toBeNull()
    expect(row('mock-personal')!.getAttribute('aria-pressed')).toBe('false')
    expect(getSettings()).toEqual(before)
  })

  it('a click on a box that can\'t take it puts it back and nothing changes', async () => {
    const user = userEvent.setup()
    render({
      relationshipMode: true,
      blockingCalendarIds: ['mock-holidays'],
      workCalendarIds: ['mock-holidays'],
      jointCalendarIds: [],
      partnerBlockingCalendarIds: [],
      holidayCalendarIds: [],
      dayOffCalendarIds: [],
    })
    const before = getSettings()
    await user.click(screen.getByRole('button', { name: 'Also put Holidays (mock) in another box' }))
    expect(box('You, Social/Other').getAttribute('data-lit')).toBeNull()
    await user.click(box('You, Social/Other'))
    expect(document.querySelector('[data-lit]')).toBeNull()
    expect(getSettings()).toEqual(before)
  })

  it('an open card hides its plus, so only the ring marks it', async () => {
    const user = userEvent.setup()
    render({ blockingCalendarIds: ['mock-personal'], workCalendarIds: [], jointCalendarIds: [] })
    const plus = () => box('You, Social/Other').querySelector('[data-plus="mock-personal"]')
    expect(plus()).toBeTruthy()
    await user.click(cardIn('You, Social/Other', 'mock-personal')!)
    expect(plus()).toBeNull()
  })

  it('a card dragged back to the list leaves that box only', async () => {
    const user = userEvent.setup()
    render({
      blockingCalendarIds: ['mock-holidays'],
      workCalendarIds: ['mock-holidays'],
      holidayCalendarIds: ['mock-holidays'],
      dayOffCalendarIds: ['mock-holidays'],
    })
    await drag(user, cardIn('Holiday Calendars', 'mock-holidays')!, list())
    expect(cardIn('Holiday Calendars', 'mock-holidays')).toBeNull()
    expect(cardIn('You, Working Hours', 'mock-holidays')).toBeTruthy()
  })

  it('US bank holidays lights up no other box', async () => {
    const user = userEvent.setup()
    render({ relationshipMode: true })
    await user.pointer([{ keys: '[MouseLeft>]', target: cardIn('Holiday Calendars', BANK_HOLIDAYS_ID)! }, { coords: { x: 40, y: 40 } }])
    const lit = [...document.querySelectorAll('[data-lit]')].map((el) => el.getAttribute('data-box'))
    expect(lit).toEqual([])
  })

  it('click a card → its switches; Gym-style difference shows the sliders icon', async () => {
    const user = userEvent.setup()
    render({
      blockingCalendarIds: ['mock-personal'],
      workCalendarIds: [],
      jointCalendarIds: [],
      dayEventCalendarIds: ['mock-personal'],
      horizonCalendarIds: [],
      allDayBlockingCalendarIds: [],
    })
    const card = () => cardIn('You, Social/Other', 'mock-personal')!
    expect(card().querySelector('[data-differences]')).toBeNull()
    await user.click(card())
    const pop = screen.getByRole('group', { name: 'Personal (mock) switches' })
    expect(within(pop).queryByRole('switch', { name: 'Holiday notes' })).toBeNull()
    await user.click(within(pop).getByRole('switch', { name: 'List events in day card' }))
    expect(getSettings().dayEventCalendarIds).not.toContain('mock-personal')
    expect(card().querySelector('[data-differences]')?.getAttribute('title')).toBe('List events in day card: off')
  })

  it('Stop using takes it out of every box and turns everything off', async () => {
    const user = userEvent.setup()
    render({
      blockingCalendarIds: ['mock-holidays'],
      workCalendarIds: ['mock-holidays'],
      holidayCalendarIds: ['mock-holidays'],
      dayOffCalendarIds: ['mock-holidays'],
    })
    await user.click(cardIn('Holiday Calendars', 'mock-holidays')!)
    await user.click(screen.getByRole('button', { name: 'Stop using' }))
    expect(cardIn('Holiday Calendars', 'mock-holidays')).toBeNull()
    expect(cardIn('You, Working Hours', 'mock-holidays')).toBeNull()
    expect(row('mock-holidays')).toBeTruthy()
    const s = getSettings()
    expect(s.blockingCalendarIds).not.toContain('mock-holidays')
    expect(s.holidayCalendarIds).not.toContain('mock-holidays')
  })

  it('the plus: School in You, Working Hours → plus → click Holiday Calendars → in both', async () => {
    const user = userEvent.setup()
    render({
      relationshipMode: true,
      blockingCalendarIds: ['mock-holidays'],
      workCalendarIds: ['mock-holidays'],
      jointCalendarIds: [],
      partnerBlockingCalendarIds: [],
      holidayCalendarIds: [],
      dayOffCalendarIds: [],
    })
    await user.click(screen.getByRole('button', { name: 'Also put Holidays (mock) in another box' }))
    const lit = [...document.querySelectorAll('[data-lit]')].map((el) => el.getAttribute('data-box'))
    expect(lit).toEqual(['partner-work', 'partner-other', 'days-off'])
    await user.click(box('Holiday Calendars'))
    expect(cardIn('You, Working Hours', 'mock-holidays')).toBeTruthy()
    expect(cardIn('Holiday Calendars', 'mock-holidays')).toBeTruthy()
    // B-126: the toast uses the new names.
    expect((await screen.findAllByText('Holidays (mock): You, Working Hours and Holiday Calendars')).length).toBeGreaterThan(0)
  })

  it('B-126: sections and columns use the new names', () => {
    render({ relationshipMode: true, partnerName: 'Robin' })
    for (const t of ['Time-Blocking Calendars', 'Holiday Calendars', 'Working Hours', 'Social/Other']) {
      expect(screen.getByText(t)).toBeTruthy()
    }
    for (const t of ["Who's busy?", 'Which days are you off?', 'At work', 'Other plans']) {
      expect(screen.queryByText(t)).toBeNull()
    }
    for (const name of ['Robin, Working Hours', 'Robin, Social/Other', 'Both, Working Hours', 'Both, Social/Other', 'Holiday Calendars']) {
      expect(box(name)).toBeTruthy()
    }
  })

  it('US bank holidays has no plus', () => {
    render()
    expect(box('Holiday Calendars').querySelector(`[data-plus="${BANK_HOLIDAYS_ID}"]`)).toBeNull()
  })

  it('a toast names the calendar and its boxes; Undo puts every switch back', async () => {
    const user = userEvent.setup()
    render({
      blockingCalendarIds: [],
      workCalendarIds: [],
      jointCalendarIds: [],
      partnerBlockingCalendarIds: [],
      dayEventCalendarIds: [],
      horizonCalendarIds: [],
    })
    const before = getSettings()
    await user.click(row('mock-us')!)
    await user.click(box('You, Social/Other'))
    expect(cardIn('You, Social/Other', 'mock-us')).toBeTruthy()
    // Sonner's toasts outlive a test, so look inside this one only.
    const toastEl = (await screen.findByText('Us (mock): You, Social/Other')).closest<HTMLElement>('[data-sonner-toast]')!
    await user.click(within(toastEl).getByRole('button', { name: 'Undo' }))
    const s = getSettings()
    expect(s.blockingCalendarIds).toEqual(before.blockingCalendarIds)
    expect(s.workCalendarIds).toEqual(before.workCalendarIds)
    expect(s.dayEventCalendarIds).toEqual(before.dayEventCalendarIds)
    expect(row('mock-us')).toBeTruthy()
  })

  it('a "Not used" row has a sliders button for its list and horizon switches', async () => {
    const user = userEvent.setup()
    render({ blockingCalendarIds: [], workCalendarIds: [], dayEventCalendarIds: [], horizonCalendarIds: [] })
    await user.click(screen.getByRole('button', { name: 'Personal (mock) switches' }))
    const pop = screen.getByRole('group', { name: 'Personal (mock) switches' })
    await user.click(within(pop).getByRole('switch', { name: 'Sets the horizon' }))
    expect(getSettings().horizonCalendarIds).toContain('mock-personal')
    expect(row('mock-personal')).toBeTruthy()
  })
})

// B-127: each box is a tray of same-size calendars, empty spots as dashed outlines.
describe('CalendarGrid tiles (B-127)', () => {
  const spots = (label: string) => box(label).querySelectorAll('[data-spot]').length
  const cards = (label: string) => box(label).querySelectorAll('[data-card]').length

  it('a person\'s box has two lines at least: Robin × Working Hours with one calendar → the calendar and one outline', () => {
    render({ relationshipMode: true, partnerName: 'Robin' })
    expect(cards('Robin, Working Hours')).toBe(1)
    expect(spots('Robin, Working Hours')).toBe(1)
    expect(cards('Robin, Social/Other')).toBe(0)
    expect(spots('Robin, Social/Other')).toBe(2)
  })

  it('B-136: Both boxes are person-sized, two lines at least; the holiday box holds two per line', () => {
    render({ relationshipMode: true, partnerName: 'Robin' })
    // Us (no work switch) alone in Both × Social/Other → Us and one outline under it.
    expect(cards('Both, Social/Other')).toBe(1)
    expect(spots('Both, Social/Other')).toBe(1)
    expect(cards('Both, Working Hours')).toBe(0)
    expect(spots('Both, Working Hours')).toBe(2)
    for (const b of ['Both, Working Hours', 'Both, Social/Other']) {
      expect(box(b).className).not.toContain('col-span-2')
      expect(box(b).className).toBe(box('Robin, Working Hours').className)
    }
    // Holidays and US bank holidays fill the one line.
    expect(cards('Holiday Calendars')).toBe(2)
    expect(spots('Holiday Calendars')).toBe(0)
    expect(box('Holiday Calendars').className).toContain('grid-cols-2')
  })

  it('B-136: a drop in each Both box sets its switches, and a toast names the box', async () => {
    const user = userEvent.setup()
    render({ relationshipMode: true, partnerName: 'Robin' })
    // Us starts in Both × Social/Other with "Blocks your time" off; drag it to Both × Working Hours.
    await drag(user, cardIn('Both, Social/Other', 'mock-us')!, box('Both, Working Hours'))
    let s = getSettings()
    // Work ⊆ blocking: Blocks your time stays off, so only Robin's work turns on.
    expect(s.blockingCalendarIds).not.toContain('mock-us')
    expect(s.workCalendarIds).not.toContain('mock-us')
    expect(s.partnerWorkCalendarIds).toContain('mock-us')
    expect(s.jointCalendarIds).toContain('mock-us')
    expect(cardIn('Both, Working Hours', 'mock-us')).toBeTruthy()
    expect(cardIn('Both, Social/Other', 'mock-us')).toBeNull()
    expect(await screen.findByText('Us (mock): Both, Working Hours')).toBeTruthy()
    // And back: the work switches go, Joint stays.
    await drag(user, cardIn('Both, Working Hours', 'mock-us')!, box('Both, Social/Other'))
    s = getSettings()
    expect(s.workCalendarIds).not.toContain('mock-us')
    expect(s.partnerWorkCalendarIds).not.toContain('mock-us')
    expect(s.jointCalendarIds).toContain('mock-us')
    expect(s.blockingCalendarIds).not.toContain('mock-us')
  })

  it('a full box gets no outlines: three calendars in You × Social/Other → three, no spare line', () => {
    render({ blockingCalendarIds: ['mock-personal', 'mock-work', 'mock-us', 'mock-partner'], jointCalendarIds: [], relationshipMode: false })
    expect(cards('You, Social/Other')).toBe(3)
    expect(spots('You, Social/Other')).toBe(0)
  })

  it('14 calendars, five in You × Social/Other → five lines there, Robin\'s boxes keep two', () => {
    const all = [...MOCK_CALENDARS, ...MOCK_EXTRA_CALENDARS]
    function ManyGrid() {
      const [settings, update] = useSettings()
      return <CalendarGrid calendars={all} settings={settings} update={update} />
    }
    renderMock(<ManyGrid />, {
      relationshipMode: true, partnerName: 'Robin',
      blockingCalendarIds: ['mock-personal', 'mock-work', 'mock-gym', 'mock-family', 'mock-friends', 'mock-classes'],
      workCalendarIds: ['mock-work'],
      partnerBlockingCalendarIds: ['mock-partner'],
      partnerWorkCalendarIds: ['mock-partner'],
    })
    expect(all.length + 1).toBe(14) // plus US bank holidays
    expect(cards('You, Social/Other')).toBe(5)
    expect(spots('You, Social/Other')).toBe(0)
    expect(cards('Robin, Working Hours') + spots('Robin, Working Hours')).toBe(2)
    expect(cards('Robin, Social/Other') + spots('Robin, Social/Other')).toBe(2)
  })

  it('every calendar fills its tray\'s width, and the trays are rounded boxes of their own', () => {
    render({ relationshipMode: true, partnerName: 'Robin' })
    for (const c of document.querySelectorAll<HTMLElement>('[data-card]')) expect(c.className).toContain('w-full')
    for (const b of document.querySelectorAll<HTMLElement>('[data-box]')) {
      expect(b.className).toContain('rounded-[calc(var(--radius-md)+0.375rem)]')
      expect(b.className).not.toMatch(/\bborder-[tl]\b/)
    }
  })

  it('"Not used" lights up while a card is in your hand, not while a copy is', async () => {
    const user = userEvent.setup()
    render()
    const listTray = document.querySelector<HTMLElement>('[data-box="list"]')!
    expect(listTray.className).not.toContain('dark:bg-accent')
    await user.click(screen.getByRole('button', { name: 'Also put Work (mock) in another box' }))
    expect(listTray.className).not.toContain('dark:bg-accent')
    await user.keyboard('{Escape}')
    await user.pointer([
      { keys: '[MouseLeft>]', target: cardIn('You, Working Hours', 'mock-work')!, coords: { x: 10, y: 10 } },
      { target: list(), coords: { x: 60, y: 60 } },
    ])
    expect(listTray.className).toContain('dark:bg-accent')
    expect(listTray.className).toContain('cursor-pointer')
  })
})

describe('CalendarGrid drag you can see (B-125)', () => {
  const ghost = () => document.querySelector<HTMLElement>('[data-testid="drag-ghost"]')
  const hot = () => [...document.querySelectorAll('[data-hot]')].map((el) => el.getAttribute('data-box'))
  const rel = { relationshipMode: true, partnerName: 'Robin' }

  it('a dragged card follows the cursor, held where it was grabbed, and its spot stays faded', async () => {
    const user = userEvent.setup()
    render(rel)
    const work = cardIn('You, Working Hours', 'mock-work')!
    await user.pointer([
      { keys: '[MouseLeft>]', target: work, coords: { x: 10, y: 10 } },
      { target: box('Robin, Social/Other'), coords: { x: 200, y: 150 } },
    ])
    const g = ghost()!
    expect(g).toBeTruthy()
    expect(g.textContent).toContain('Work (mock)')
    expect(g.className).toContain('pointer-events-none')
    expect(g.className).toContain('fixed')
    // jsdom rects are at 0,0, so grabbed at (10,10) → the card's corner is 10px up and left of the cursor.
    expect(g.style.left).toBe('190px')
    expect(g.style.top).toBe('140px')
    // Outside the grid, so nothing clips it.
    expect(screen.getByTestId('calendar-grid').contains(g)).toBe(false)
    expect(work.className).toContain('opacity-40')
    await user.pointer({ target: box('Robin, Social/Other'), coords: { x: 250, y: 160 } })
    expect(ghost()!.style.left).toBe('240px')
  })

  it('only the box under the cursor is highlighted: Work over Robin × Social/Other, then Both', async () => {
    const user = userEvent.setup()
    render(rel)
    await user.pointer([
      { keys: '[MouseLeft>]', target: cardIn('You, Working Hours', 'mock-work')!, coords: { x: 10, y: 10 } },
      { target: box('Robin, Social/Other'), coords: { x: 60, y: 60 } },
    ])
    expect(hot()).toEqual(['partner-other'])
    expect(box('Robin, Social/Other').className).toContain('ring-2')
    // The other boxes that can take it stay faintly lit.
    expect(box('Both, Social/Other').getAttribute('data-lit')).toBe('true')
    expect(box('Both, Social/Other').className).not.toContain('ring-2')
    await user.pointer({ target: box('Both, Social/Other'), coords: { x: 70, y: 70 } })
    expect(hot()).toEqual(['both-other'])
  })

  it('over its own box or between boxes → no highlight', async () => {
    const user = userEvent.setup()
    render(rel)
    await user.pointer([
      { keys: '[MouseLeft>]', target: cardIn('You, Working Hours', 'mock-work')!, coords: { x: 10, y: 10 } },
      { target: box('You, Working Hours'), coords: { x: 60, y: 60 } },
    ])
    expect(hot()).toEqual([])
    await user.pointer({ target: screen.getByTestId('calendar-grid'), coords: { x: 70, y: 70 } })
    expect(hot()).toEqual([])
  })

  it('US bank holidays over Both → no highlight; let go → back, no setting changes, nothing left at the cursor', async () => {
    const user = userEvent.setup()
    render(rel)
    const before = getSettings()
    await user.pointer([
      { keys: '[MouseLeft>]', target: cardIn('Holiday Calendars', BANK_HOLIDAYS_ID)!, coords: { x: 10, y: 10 } },
      { target: box('Both, Working Hours'), coords: { x: 60, y: 60 } },
    ])
    expect(hot()).toEqual([])
    await user.pointer({ keys: '[/MouseLeft]', target: box('Both, Working Hours'), coords: { x: 60, y: 60 } })
    expect(getSettings()).toEqual(before)
    expect(ghost()).toBeNull()
    expect(cardIn('Holiday Calendars', BANK_HOLIDAYS_ID)).toBeTruthy()
  })

  it('a card over "Not used" highlights the list; dropped → nothing left at the cursor', async () => {
    const user = userEvent.setup()
    render(rel)
    await user.pointer([
      { keys: '[MouseLeft>]', target: cardIn('You, Working Hours', 'mock-work')!, coords: { x: 10, y: 10 } },
      { target: list(), coords: { x: 60, y: 60 } },
    ])
    expect(hot()).toEqual(['list'])
    await user.pointer({ keys: '[/MouseLeft]', target: list(), coords: { x: 60, y: 60 } })
    expect(ghost()).toBeNull()
    expect(hot()).toEqual([])
    expect(row('mock-work')).toBeTruthy()
  })

  it('a clicked row follows the cursor until a click drops it; Escape puts it back', async () => {
    const user = userEvent.setup()
    render({ ...rel, blockingCalendarIds: [], workCalendarIds: [], dayEventCalendarIds: [] })
    await user.pointer({ keys: '[MouseLeft]', target: row('mock-work')!, coords: { x: 5, y: 5 } })
    expect(ghost()).toBeTruthy()
    expect(row('mock-work')!.parentElement!.className).toContain('opacity-40')
    await user.pointer({ target: box('You, Working Hours'), coords: { x: 80, y: 80 } })
    expect(hot()).toEqual(['you-work'])
    await user.keyboard('{Escape}')
    expect(ghost()).toBeNull()
    expect(hot()).toEqual([])
    await user.pointer({ keys: '[MouseLeft]', target: row('mock-work')!, coords: { x: 5, y: 5 } })
    await user.pointer({ keys: '[MouseLeft]', target: box('You, Working Hours'), coords: { x: 80, y: 80 } })
    expect(ghost()).toBeNull()
    expect(getSettings().workCalendarIds).toContain('mock-work')
  })

  it('with the plus, a copy follows the cursor and the original stays solid', async () => {
    const user = userEvent.setup()
    render(rel)
    await user.click(screen.getByRole('button', { name: 'Also put Work (mock) in another box' }))
    expect(ghost()!.textContent).toContain('Work (mock)')
    expect(cardIn('You, Working Hours', 'mock-work')!.className).not.toContain('opacity-40')
  })

  it('the copy covers the plus, so the plus hides instead of peeking out; Escape shows it again', async () => {
    const user = userEvent.setup()
    render(rel)
    const plus = () => screen.getByRole('button', { name: 'Also put Work (mock) in another box' })
    await user.click(plus())
    expect(plus().className).not.toMatch(/(^|\s)(group-hover\/card:)?opacity-100/)
    expect(plus().className).toContain('opacity-0')
    await user.keyboard('{Escape}')
    expect(ghost()).toBeNull()
    plus().focus()
    await user.keyboard('{Enter}')
    // From the keyboard nothing covers it, so it stays shown as before.
    expect(plus().className).toContain('opacity-100')
  })

  it('without a mouse, nothing follows a cursor and the focused box gets the strong highlight', async () => {
    const user = userEvent.setup()
    render({ ...rel, blockingCalendarIds: [], workCalendarIds: [], dayEventCalendarIds: [] })
    row('mock-work')!.focus()
    await user.keyboard('{Enter}')
    expect(ghost()).toBeNull()
    expect(hot()).toEqual([])
    await user.tab()
    expect(hot()).toEqual(['you-work'])
    await user.tab()
    expect(hot()).toEqual(['you-other'])
  })
})

describe('CalendarGrid Holds strip (B-122)', () => {
  it('sets the hold calendar and title in one strip under the grid', async () => {
    const user = userEvent.setup()
    render({ holdEventTitle: '' })
    const strip = screen.getByTestId('holds-strip')
    const title = within(strip).getByRole('textbox', { name: 'Title' })
    await user.type(title, 'Busy')
    expect(getSettings().holdEventTitle).toBe('Busy')
    expect(within(strip).getByRole('combobox', { name: 'Add to' })).toBeTruthy()
  })

  it('never offers US bank holidays (or any read-only calendar) as a Holds target', async () => {
    const user = userEvent.setup()
    render()
    await user.click(within(screen.getByTestId('holds-strip')).getByRole('combobox', { name: 'Add to' }))
    const values = screen.getAllByRole('option').map((o) => o.getAttribute('data-value'))
    expect(values).not.toContain(BANK_HOLIDAYS_ID)
    const writable = MOCK_CALENDARS.filter((c) => c.accessRole === 'owner' || c.accessRole === 'writer').map((c) => c.id)
    expect(values).toEqual(writable)
  })
})

describe('CalendarGrid without a mouse (B-122)', () => {
  it('Enter picks up a row, Tab goes through the boxes that can take it, Enter drops', async () => {
    const user = userEvent.setup()
    render({
      relationshipMode: true,
      partnerName: 'Robin',
      blockingCalendarIds: [],
      workCalendarIds: [],
      jointCalendarIds: [],
      partnerBlockingCalendarIds: [],
      partnerWorkCalendarIds: [],
      dayEventCalendarIds: [],
      holidayCalendarIds: [],
      dayOffCalendarIds: [],
    })
    row('mock-work')!.focus()
    await user.keyboard('{Enter}')
    const lit = screen.getAllByRole('group').filter((g) => g.getAttribute('data-lit') === 'true')
    const stops: string[] = []
    for (let i = 0; i < lit.length; i++) {
      await user.tab()
      stops.push(document.activeElement?.getAttribute('aria-label') ?? '')
    }
    expect(stops).toEqual(lit.map((g) => `Drop in ${g.getAttribute('aria-label')}`))
    expect(stops[0]).toBe('Drop in You, Working Hours')
    // Back to the first box and drop there.
    await user.tab({ shift: true })
    for (let i = 1; i < lit.length - 1; i++) await user.tab({ shift: true })
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Drop in You, Working Hours')
    await user.keyboard('{Enter}')
    expect(cardIn('You, Working Hours', 'mock-work')).toBeTruthy()
    expect(getSettings().workCalendarIds).toContain('mock-work')
  })

  it('Escape cancels a pick-up from the keyboard', async () => {
    const user = userEvent.setup()
    render({ blockingCalendarIds: [], workCalendarIds: [], dayEventCalendarIds: [] })
    const before = getSettings()
    row('mock-work')!.focus()
    await user.keyboard('{Enter}')
    await user.tab()
    await user.keyboard('{Escape}')
    expect(getSettings()).toEqual(before)
    expect(screen.getAllByRole('group').some((g) => g.getAttribute('data-lit') === 'true')).toBe(false)
  })
})

describe('CalendarGrid new user (B-122)', () => {
  const empty: Partial<Settings> = {
    relationshipMode: true,
    partnerName: 'Robin',
    blockingCalendarIds: [],
    workCalendarIds: [],
    jointCalendarIds: [],
    partnerBlockingCalendarIds: [],
    partnerWorkCalendarIds: [],
  }
  const line = () => screen.queryByText('Drag in the calendars that make you busy')
  const seeFree = () => screen.queryByRole('button', { name: 'See your free time' })

  it('nothing blocks your time → the line, "Your calendars", the rest faded', () => {
    render(empty)
    expect(line()).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Your calendars' })).toBeTruthy()
    expect(box('Holiday Calendars').className).toContain('opacity-60')
    expect(box('Both, Working Hours').className).toContain('opacity-60')
    expect(box('Both, Social/Other').className).toContain('opacity-60')
    expect(box('You, Working Hours').className).not.toContain('opacity-60')
    expect(seeFree()).toBeNull()
  })

  it('an empty list says "None", and a search with no match says so', async () => {
    const user = userEvent.setup()
    render({
      relationshipMode: true,
      partnerName: 'Robin',
      blockingCalendarIds: ['mock-personal', 'mock-work'],
      workCalendarIds: ['mock-work'],
      holidayCalendarIds: ['mock-holidays'],
      dayOffCalendarIds: ['mock-holidays', BANK_HOLIDAYS_ID],
      partnerBlockingCalendarIds: ['mock-partner'],
      jointCalendarIds: ['mock-us'],
    })
    expect(screen.getByTestId('unused-empty').textContent).toBe('None')
    await user.type(screen.getByRole('textbox', { name: 'Search calendars' }), 'zzz')
    expect(screen.getByTestId('unused-empty').textContent).toBe('No match')
  })

  it('a calendar only in a partner box → the line stays', async () => {
    const user = userEvent.setup()
    render(empty)
    await user.click(row('mock-personal')!)
    await user.click(box('Robin, Social/Other'))
    expect(line()).toBeTruthy()
    expect(seeFree()).toBeNull()
  })

  it('first calendar in a You box → line gone, "Not used", "See your free time" opens the calendar', async () => {
    const user = userEvent.setup()
    render(empty)
    await user.click(row('mock-work')!)
    await user.click(box('You, Working Hours'))
    expect(line()).toBeNull()
    expect(screen.getByRole('heading', { name: 'Not used' })).toBeTruthy()
    expect(box('Holiday Calendars').className).not.toContain('opacity-60')
    await user.click(seeFree()!)
    expect(window.location.hash).toBe('#/')
  })

  it('a calendar already blocking when the page opened → no button', () => {
    render()
    expect(line()).toBeNull()
    expect(seeFree()).toBeNull()
  })
})
