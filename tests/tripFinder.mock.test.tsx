// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { cleanup as cleanupDom, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, format, startOfDay } from 'date-fns'
import App from '../src/App'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'

/** The trip cards in the results list. */
const cardsIn = (list: HTMLElement) =>
  within(list).getAllByRole('button').filter((b) => !b.hasAttribute('aria-expanded'))

type Kind = 'leave' | 'home' | 'weekend' | 'holiday'

/** The day tags on the picked (strong) window, [date, kind] in date order (B-90). */
const pickedTags = () => {
  // Across every calendar copy (the hidden multi-month grid repeats the window
  // whole, where the single-month card may cut it at the month's end).
  const m = new Map<string, Kind>()
  for (const t of document.querySelectorAll<HTMLElement>('[data-strong] [data-tag]')) m.set(t.dataset.tagDay!, t.dataset.tag as Kind)
  return [...m].sort(([a], [b]) => a.localeCompare(b))
}

/** Pick card `i` and return its window's day tags (B-90). */
async function pickCard(user: ReturnType<typeof userEvent.setup>, list: HTMLElement, i = 0) {
  await user.click(cardsIn(list)[i])
  return waitFor(() => {
    const t = pickedTags()
    expect(t.length).toBeGreaterThan(0)
    return t
  })
}

/** Each card's best window as [first, last] day offsets from today. */
function bestWindows(): [number, number][] {
  const today = startOfDay(new Date())
  const byLabel = new Map<string, number>()
  for (let n = 0; n < 400; n++) byLabel.set(format(addDays(today, n), 'EEE, MMM d'), n)
  const list = screen.getByRole('list', { name: 'Trip options' })
  return cardsIn(list).map((card) => {
    const [a, b] = card.querySelector('span > span')!.textContent!.split(' – ')
    return [byLabel.get(a.trim())!, byLabel.get(b.trim())!]
  })
}

/** How many months past this one the desktop calendar's "Next month" reaches. */
async function monthsAhead(user: ReturnType<typeof userEvent.setup>) {
  let n = 0
  for (; n < 15; n++) {
    const next = screen.getByTitle('Next month') as HTMLButtonElement
    if (next.disabled) break
    await user.click(next)
  }
  for (let i = 0; i < n; i++) await user.click(screen.getByTitle('Previous month'))
  return n
}

async function openGetaway(overrides: Parameters<typeof renderMock>[1] = {}) {
  const user = userEvent.setup()
  renderMock(<FreePage />, overrides)
  await user.click(await screen.findByRole('button', { name: 'Travel Planner' }, { timeout: 3000 }))
  return user
}

/** The Duration control's "N days" (B-130: replaced the "When can I get away" heading). */
const tripLength = async (n: number) =>
  waitFor(() => expect(within(screen.getByRole('group', { name: 'Duration' })).getByText(`${n} days`)).toBeTruthy())

/** The When row's button (B-131), labelled "When: Jan 11 – Jan 30". */
const whenButton = () => screen.getByRole('button', { name: /^When: / })

/** A day in the open When picker, by date. */
const pickerDay = (iso: string) => {
  const picker = document.querySelector<HTMLElement>('[data-when-picker]')!
  const btn = picker.querySelector<HTMLButtonElement>(`button[data-day="${new Date(iso + 'T12:00:00').toLocaleDateString()}"]`)
  if (!btn) throw new Error(`no picker day ${iso}`)
  return btn
}

/** The month the desktop calendar shows ("January 2027"). */
const shownMonth = () => screen.getByTitle('Previous month').parentElement!.querySelector('span.text-2xl')!.textContent

describe('Getaway query (B-17, mock mode)', () => {
  it('lists clear runs in the rail, skipping the all-day Tokyo trip', async () => {
    await openGetaway()
    await tripLength(3)
    const list = await screen.findByRole('list', { name: 'Trip options' })
    const cards = cardsIn(list)
    expect(cards.length).toBeGreaterThan(0)
    expect(cards.length).toBeLessThanOrEqual(8)
    // The mock books "Trip to Tokyo" as a 5-day all-day event from today+10,
    // marked Free like Google's default. One-off all-day events block trip
    // search, so no card's clear span (or best window) overlaps it.
    const today = startOfDay(new Date())
    const byLabel = new Map<string, number>()
    for (let n = 0; n < 360; n++) byLabel.set(format(addDays(today, n), 'MMM d'), n)
    const offset = (label: string) => {
      const n = byLabel.get(label.replace(/^\w{3}, /, '').trim())
      expect(n, label).toBeDefined()
      return n!
    }
    for (const card of cards) {
      const text = card.textContent!
      const clear = text.match(/Clear (\w{3} \d+) – (\w{3} \d+)/)
      // First span is the best window ("Tue, Jan 6 – Thu, Jan 8").
      const best = card.querySelector('span')!.textContent!.match(/^(\w{3}, \w{3} \d+) – (\w{3}, \w{3} \d+)$/)!
      const [lo, hi] = clear ? [offset(clear[1]), offset(clear[2])] : [offset(best[1]), offset(best[2])]
      expect(hi < 10 || lo > 14, text).toBe(true)
    }
    // Every card says what it costs in PTO.
    for (const card of cards) expect(card.textContent).toMatch(/days? of PTO|No PTO/)
  })

  it('stepper changes the trip length and stays within 2–14', async () => {
    const user = await openGetaway()
    const fewer = screen.getByRole('button', { name: 'Fewer days' })
    await user.click(fewer)
    await tripLength(2)
    expect((fewer as HTMLButtonElement).disabled).toBe(true)
    const more = screen.getByRole('button', { name: 'More days' })
    for (let i = 0; i < 15; i++) await user.click(more)
    await tripLength(14)
    expect((more as HTMLButtonElement).disabled).toBe(true)
  })

  it('Together switches to the mutual search; lenient toggles', async () => {
    const user = await openGetaway()
    const together = screen.getByRole('tab', { name: 'Together' })
    expect(together.getAttribute('aria-selected')).toBe('false')
    await user.click(together)
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Together' }).getAttribute('aria-selected')).toBe('true'))
    const lenient = screen.getByRole('switch', { name: 'Ignore short events' })
    expect(lenient.getAttribute('aria-checked')).toBe('false')
    await user.click(lenient)
    expect(lenient.getAttribute('aria-checked')).toBe('true')
  })

  it('a weekly recurring reminder does not cap trips (B-29)', async () => {
    const user = await openGetaway()
    const more = screen.getByRole('button', { name: 'More days' })
    for (let i = 0; i < 11; i++) await user.click(more)
    await tripLength(14)
    // The mock has a weekly all-day "Trash day"; before B-29 it capped every run at 6 days.
    const list = screen.getByRole('list', { name: 'Trip options' })
    expect(cardsIn(list).length).toBeGreaterThan(0)
    // ...and the results say it was ignored, once, not once per week (B-37).
    // B-43 turned that note into a short link; the name sits in its hover title.
    // B-67: it counts the distinct events it means.
    const link = screen.getByRole('link', { name: /^Ignore… \(\d+\)$/ })
    expect(link.getAttribute('title')!.match(/Trash day/g)).toHaveLength(1)
    const n = Number(link.textContent!.match(/\((\d+)\)/)![1])
    expect(link.getAttribute('title')!.replace(/^Repeating, so not blocking: |\. Choose.*$/g, '').split(', ')).toHaveLength(n)
    expect(screen.queryByText(/Ignored:/)).toBeNull()
  })

  it('"Ignore…" opens Settings on the Metrics tab (B-43)', async () => {
    const user = userEvent.setup()
    renderMock(<App />)
    await user.click(await screen.findByRole('button', { name: 'Travel Planner' }, { timeout: 3000 }))
    const more = screen.getByRole('button', { name: 'More days' })
    for (let i = 0; i < 11; i++) await user.click(more)
    const link = await screen.findByRole('link', { name: /^Ignore… \(\d+\)$/ })
    expect(link.getAttribute('href')).toBe('#/settings/metrics')
    // jsdom doesn't follow hash links on click; set the hash like the browser would.
    window.location.hash = link.getAttribute('href')!
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    const nav = await screen.findByRole('heading', { name: 'Settings' })
    const metricsTab = within(nav.parentElement!).getByRole('button', { name: /Metrics/ })
    expect(metricsTab.className).toContain('font-medium')
    // Picking another tab rewrites the hash in place.
    await user.click(within(nav.parentElement!).getByRole('button', { name: /Budgets/ }))
    expect(window.location.hash).toBe('#/settings/budgets')
  })

  it('shows the range it searches, not a "Through" sentence (B-52, B-131)', async () => {
    await openGetaway()
    const end = (n: number) => format(addDays(startOfDay(new Date()), n), 'MMM d')
    // Nothing picked: tomorrow to the last day the calendar shows.
    expect(whenButton().textContent).toBe(`${end(1)} – ${end(55)}`)
    expect(screen.queryByText(/^Through /)).toBeNull()
    // The all-day rule moved into the hover help of Ignore short events.
    expect(screen.getByText(/One-off all-day events count as busy/)).toBeTruthy()
    // Inside the known schedule, no card carries the note.
    expect(screen.queryByText(/past your known schedule/i)).toBeNull()
  })

  it('Escape after one click closes only the picker and keeps the range (B-96, B-131)', async () => {
    const user = await openGetaway()
    await tripLength(3)
    const label = whenButton().textContent
    await user.click(whenButton())
    await user.click(pickerDay('2026-12-28'))
    expect(document.querySelector('[data-when-picker]')).toBeTruthy()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(document.querySelector('[data-when-picker]')).toBeNull())
    expect(whenButton().textContent).toBe(label)
    expect(screen.getByRole('region', { name: 'Travel Planner' })).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Trip options' })).toBeTruthy()
    // A second Escape, with no picker open, closes the planner as before.
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Travel Planner' })).toBeNull())
    expect(screen.getByRole('button', { name: 'Travel Planner' })).toBeTruthy()
  })

  it('two clicks pick the When range; the main calendar follows (B-131)', async () => {
    const user = userEvent.setup()
    renderMock(<App />)
    await user.click(await screen.findByRole('button', { name: 'Travel Planner' }, { timeout: 3000 }))
    await tripLength(3)
    expect(shownMonth()).toBe('December 2026')
    await user.click(whenButton())
    // No instructions in the picker: only the days and Reset.
    const picker = document.querySelector<HTMLElement>('[data-when-picker]')!
    expect(picker.querySelectorAll('p')).toHaveLength(0)
    expect(within(picker).getAllByRole('button').filter((b) => !b.hasAttribute('data-day')).map((b) => b.textContent || b.getAttribute('aria-label'))).toEqual([
      expect.stringMatching(/previous/i),
      expect.stringMatching(/next/i),
      'Reset',
    ])
    // Days up to today can't be picked; tomorrow can.
    expect(pickerDay('2026-12-17').disabled).toBe(true)
    expect(pickerDay('2026-12-18').disabled).toBe(false)
    // First click: the main calendar goes to that month.
    await user.click(within(picker).getByRole('button', { name: /next/i }))
    await user.click(pickerDay('2027-01-11'))
    await waitFor(() => expect(shownMonth()).toBe('January 2027'))
    // Second click: closes, and the range is set everywhere.
    await user.click(pickerDay('2027-01-30'))
    await waitFor(() => expect(document.querySelector('[data-when-picker]')).toBeNull())
    expect(whenButton().textContent).toBe('Jan 11 – Jan 30')
    await waitFor(() => expect(window.location.hash).toContain('trip=3&from=2027-01-11&to=2027-01-30'))
    const cell = (iso: string) => document.querySelector<HTMLElement>(`button[data-date="${iso}"]`)!
    expect(cell('2027-01-10').className).toContain('opacity-30')
    expect(cell('2027-01-11').className).not.toContain('opacity-30')
    expect(cell('2027-01-30').className).not.toContain('opacity-30')
    expect(cell('2027-01-31').className).toContain('opacity-30')
    // Every trip fits inside the range (Dec 17 + 25 = Jan 11, + 44 = Jan 30).
    await waitFor(() => expect(bestWindows().length).toBeGreaterThan(0))
    for (const [lo, hi] of bestWindows()) {
      expect(lo).toBeGreaterThanOrEqual(25)
      expect(hi).toBeLessThanOrEqual(44)
    }
    // Clicking a day on the main calendar never changes the range.
    await user.click(cell('2027-01-05'))
    expect(whenButton().textContent).toBe('Jan 11 – Jan 30')
    // Backwards gives the same range.
    await user.click(whenButton())
    await user.click(pickerDay('2027-01-30'))
    await user.click(pickerDay('2027-01-11'))
    await waitFor(() => expect(document.querySelector('[data-when-picker]')).toBeNull())
    expect(whenButton().textContent).toBe('Jan 11 – Jan 30')
    // Reset: tomorrow to the last day the calendar shows, and out of the link.
    await user.click(whenButton())
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    const end = (n: number) => format(addDays(startOfDay(new Date()), n), 'MMM d')
    await waitFor(() => expect(whenButton().textContent).toBe(`${end(1)} – ${end(55)}`))
    await waitFor(() => expect(window.location.hash).not.toContain('from='))
  }, 20000)

  it('a range shorter than the trip says so (B-131)', async () => {
    window.history.replaceState(null, '', '/#/?trip=3&from=2027-01-11&to=2027-01-12')
    renderMock(<App />)
    const msg = await screen.findByText('Those dates are 2 days, shorter than the trip.', undefined, { timeout: 3000 })
    expect(msg).toBeTruthy()
    expect(screen.queryByRole('list', { name: 'Trip options' })).toBeNull()
  })

  it('a link whose first day has passed starts tomorrow; wholly past acts as unpicked (B-131)', async () => {
    window.history.replaceState(null, '', '/#/?trip=3&from=2026-12-01&to=2027-01-30')
    renderMock(<App />)
    await screen.findByRole('region', { name: 'Travel Planner' }, { timeout: 3000 })
    expect(whenButton().textContent).toBe('Dec 18 – Jan 30')
    await waitFor(() => expect(window.location.hash).toContain('from=2026-12-18&to=2027-01-30'))
    cleanupDom()
    window.history.replaceState(null, '', '/#/?trip=3&from=2026-12-01&to=2026-12-10')
    renderMock(<App />)
    await screen.findByRole('region', { name: 'Travel Planner' }, { timeout: 3000 })
    expect(whenButton().textContent).toBe('Dec 18 – Feb 10')
    await waitFor(() => expect(window.location.hash).toBe('#/?trip=3'))
  })

  it('an old 180-day link finds trips past the horizon; leaving restores it (B-52, B-131)', async () => {
    const user = userEvent.setup()
    renderMock(<App />)
    await user.click(await screen.findByRole('button', { name: 'Travel Planner' }, { timeout: 3000 }))
    const before = await monthsAhead(user)
    cleanupDom()
    window.history.replaceState(null, '', '/#/?trip=3&ahead=180')
    renderMock(<App />)
    await screen.findByRole('region', { name: 'Travel Planner' }, { timeout: 3000 })
    // Read as tomorrow to 180 days from today, and written back as a range.
    expect(whenButton().textContent).toBe('Dec 18 – Jun 15')
    await waitFor(() => expect(window.location.hash).toContain('from=2026-12-18&to=2027-06-15'))
    // The demo's work events (the known schedule) run 55 days out.
    await waitFor(() => {
      const windows = bestWindows()
      expect(windows.some(([lo]) => lo > 55), JSON.stringify(windows)).toBe(true)
    })
    // Exactly the cards ending past the last work event say so.
    const list = screen.getByRole('list', { name: 'Trip options' })
    const cards = cardsIn(list)
    const windows = bestWindows()
    cards.forEach((card, i) => expect(/Past your known schedule/.test(card.textContent!), card.textContent!).toBe(windows[i][1] > 55))
    expect(await monthsAhead(user)).toBeGreaterThan(before)
    await user.click(screen.getByRole('button', { name: 'Close Travel Planner' }))
    await waitFor(() => expect(window.location.hash).not.toContain('from'))
    expect(await monthsAhead(user)).toBe(before)
  }, 20000)

  it('a shorter range only shortens the trip search (B-52)', async () => {
    window.history.replaceState(null, '', '/#/?trip=3&ahead=30')
    renderMock(<App />)
    await screen.findByRole('list', { name: 'Trip options' }, { timeout: 3000 })
    await tripLength(3)
    const windows = bestWindows()
    expect(windows.length).toBeGreaterThan(0)
    for (const [, hi] of windows) expect(hi).toBeLessThanOrEqual(30)
    expect(whenButton().textContent).toBe('Dec 18 – Jan 16')
    // The calendar keeps its normal months (to Feb) rather than shrinking to Jan.
    expect(await monthsAhead(userEvent.setup())).toBe(2)
  })

  it('clearing returns the rail to idle', async () => {
    const user = await openGetaway()
    await user.click(await screen.findByRole('button', { name: 'Close Travel Planner' }))
    await waitFor(() => expect(screen.getByText(/Your next moves/)).toBeTruthy())
    expect(screen.queryByRole('button', { name: 'Fewer days' })).toBeNull()
  })

  it('"Both of us": a conference on the partner\'s work calendar blocks a run (B-30, B-40)', async () => {
    const user = userEvent.setup()
    // Only the partner's work calendar carries the conference, so a FreePage
    // that drops partner work events from trip search would let it through.
    renderMock(<FreePage />, { partnerBlockingCalendarIds: [] })
    await user.click(await screen.findByRole('button', { name: 'Travel Planner' }, { timeout: 3000 }))
    await user.click(screen.getByRole('tab', { name: 'Together' }))
    const more = screen.getByRole('button', { name: 'More days' })
    for (let i = 0; i < 4; i++) await user.click(more)
    await tripLength(7)
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Together' }).getAttribute('aria-selected')).toBe('true'))
    // The mock's "Robin — conference" runs today+33 to today+35, inside a long
    // mutual clear stretch; the run now starts the day after it ends.
    const today = startOfDay(new Date())
    const byLabel = new Map<string, number>()
    for (let n = 0; n < 360; n++) byLabel.set(format(addDays(today, n), 'MMM d'), n)
    const offset = (label: string) => byLabel.get(label.replace(/^\w{3}, /, '').trim())!
    const list = screen.getByRole('list', { name: 'Trip options' })
    const spans = cardsIn(list)
      .map((card) => card.textContent!.match(/Clear (\w{3} \d+) – (\w{3} \d+)/))
      .filter((m): m is RegExpMatchArray => !!m)
      .map((m) => [offset(m[1]), offset(m[2])])
    expect(spans.length).toBeGreaterThan(0)
    for (const [lo, hi] of spans) expect(hi < 33 || lo > 35, `${lo}–${hi}`).toBe(true)
    expect(spans.some(([lo]) => lo === 36)).toBe(true)
  })

  it('a 14-day "Both of us" trip finds nothing and says what got in the way', async () => {
    // Robin's weekend shifts leave no 14-day mutual gap in the demo data, which
    // is also how the no-trips screenshot gets its view.
    window.history.replaceState(null, '', '/#/?trip=14&both=1')
    renderMock(<App />)
    expect(await screen.findByText(/No 14 clear days in a row/, undefined, { timeout: 3000 })).toBeTruthy()
    expect(screen.queryByRole('list', { name: 'Trip options' })).toBeNull()
    expect(screen.getByText('What got in the way')).toBeTruthy()
    expect(screen.getAllByText(/"Robin — work"/).length).toBeGreaterThan(0)
    // Each named blocker says whose it is (B-75).
    const list = screen.getByRole('list', { name: 'Near misses' })
    expect(within(list).getAllByText(/Robin: "Robin — work"/).length).toBeGreaterThan(0)
    expect(list.textContent).not.toMatch(/You: "Robin — work"/)
    // B-78: end to end, a blocker names owner, event and time span. Robin's
    // 7am–7pm shift is clipped to the 8:00–22:00 window the search counts.
    expect(list.textContent).toMatch(/\w{3} \w{3} \d+: (.*; )?Robin: "Robin — work" 8:00–19:00/)
  })

  it('home days cut the leave count and a picked card tags its days (B-41, B-90)', async () => {
    const leaveOf = (list: HTMLElement) =>
      cardsIn(list).map((c) => {
        const m = c.textContent!.match(/ (\d+) days? of PTO|No PTO/)!
        return m[1] ? Number(m[1]) : 0
      })
    await openGetaway({ homeDaysPerWeek: 0 })
    const before = leaveOf(await screen.findByRole('list', { name: 'Trip options' }))
    cleanupDom()
    const user = await openGetaway({ homeDaysPerWeek: 2 })
    const list = await screen.findByRole('list', { name: 'Trip options' })
    const after = leaveOf(list)
    expect(after.reduce((a, b) => a + b, 0)).toBeLessThan(before.reduce((a, b) => a + b, 0))
    const tags = await pickCard(user, list)
    expect(tags).toHaveLength(3)
    for (const [, k] of tags) expect(['leave', 'home', 'weekend', 'holiday']).toContain(k)
  })

  it('Onsite and Remote cost PTO for every weekday away, whatever the stored home days (B-60)', async () => {
    const leaveOf = (list: HTMLElement) =>
      cardsIn(list).map((c) => {
        const m = c.textContent!.match(/ (\d+) days? of PTO|No PTO/)!
        return m[1] ? Number(m[1]) : 0
      })
    const costs: Record<string, number[]> = {}
    for (const workLocation of ['hybrid', 'onsite', 'remote'] as const) {
      await openGetaway({ workLocation, homeDaysPerWeek: 2 })
      costs[workLocation] = leaveOf(await screen.findByRole('list', { name: 'Trip options' }))
      cleanupDom()
    }
    await openGetaway({ workLocation: 'hybrid', homeDaysPerWeek: 0 })
    const noHomeDays = leaveOf(await screen.findByRole('list', { name: 'Trip options' }))
    expect(costs.onsite).toEqual(noHomeDays)
    expect(costs.remote).toEqual(costs.onsite)
    const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
    expect(sum(costs.hybrid)).toBeLessThan(sum(costs.onsite))
    // Four full app renders: past vitest's 5s default on a loaded CI runner.
  }, 20000)

  it('on Onsite every weekday of a trip is PTO unless it is a day off (B-60)', async () => {
    const user = await openGetaway({ workLocation: 'onsite', homeDaysPerWeek: 2 })
    const list = await screen.findByRole('list', { name: 'Trip options' })
    const tags = await pickCard(user, list)
    for (const [, k] of tags) expect(k).not.toBe('home')
    const pto = tags.filter(([, k]) => k === 'leave').length
    const card = cardsIn(list)[0].textContent!
    expect(card).toMatch(pto ? new RegExp(` ${pto} days? of PTO`) : /No PTO/)
  })

  it('the demo follows office rules: home days, never back to back (B-54)', async () => {
    // Demo defaults: 2 home days a week, not back to back. A 5-day trip spans
    // at least 3 weekdays, yet home days cover some of them.
    const user = await openGetaway()
    await user.click(screen.getByRole('button', { name: 'More days' }))
    await user.click(screen.getByRole('button', { name: 'More days' }))
    await tripLength(5)
    const list = await screen.findByRole('list', { name: 'Trip options' })
    await waitFor(() => expect(cardsIn(list).length).toBeGreaterThan(0))
    const tags = await pickCard(user, list)
    const kinds = tags.map(([, k]) => (k === 'home' || k === 'leave' ? k : 'off'))
    expect(kinds).toHaveLength(5)
    expect(kinds).toContain('home')
    const workdays = kinds.filter((k) => k !== 'off')
    expect(kinds.filter((k) => k === 'leave').length).toBeLessThan(workdays.length)
    // Never two home days on consecutive workdays (weekends and holidays aside, which
    // only break runs): within the trip, no two neighbouring workdays are both home.
    const seq = kinds.filter((_, i) => tags[i][1] !== 'weekend')
    for (let i = 1; i < seq.length; i++) expect(seq[i - 1] === 'home' && seq[i] === 'home').toBe(false)
  })

  it('listed windows are shaded blocks; the picked one is drawn stronger (B-45)', async () => {
    const user = await openGetaway()
    const list = await screen.findByRole('list', { name: 'Trip options' })
    const pieces = () => [...document.querySelectorAll<HTMLElement>('[data-window-piece]')]
    expect(pieces().length).toBeGreaterThan(0)
    // No per-cell getaway ring any more (metric overlays may still ring cells).
    const rings = [...document.querySelectorAll<HTMLElement>('[data-date] [data-ring]')]
    expect(rings.some((r) => r.style.boxShadow.includes('#fbbf24'))).toBe(false)
    // B-93: windows are shaded in the green `getaway.window` token, not the amber
    // metric highlight (jsdom may keep the hex or turn it into rgba()).
    const shadeRgb = (p: HTMLElement) => {
      const bg = p.querySelector<HTMLElement>('[data-window-shade]')!.style.backgroundColor
      const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
      return m ? m.slice(1, 4).map(Number) : [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16))
    }
    for (const p of pieces()) expect(shadeRgb(p)).toEqual([0x6e, 0xe7, 0xb7])
    await user.click(cardsIn(list)[0])
    await waitFor(() => expect(pieces().some((p) => p.dataset.strong === 'true')).toBe(true))
    const strong = pieces().filter((p) => p.dataset.strong === 'true')
    // The picked window holds the selected day (its first) and is 3 days long.
    // B-111: no day of the window gets a box, neither the cell's ring (B-83)
    // nor an outline inside the block; the selected day shows only in its
    // number pill.
    expect(document.querySelector('[data-date].ring-2')).toBeNull()
    expect(document.querySelector('[data-window-piece] .ring-2')).toBeNull()
    const selected = document.querySelector<HTMLElement>('[data-window-piece] [data-piece-day].bg-brand-500')!.dataset
      .pieceDay!
    expect(strong[0].dataset.windowPiece!.split(' ')[0]).toBe(selected)
    // (The hidden multi-month grid draws the same window, hence the Set.)
    expect(new Set(strong.flatMap((p) => p.dataset.windowPiece!.split(' '))).size).toBe(3)
  })

  it('tags only leave days "PTO" until a card is picked (B-55)', async () => {
    // No home days, so every weekday of a trip costs leave (the demo's home days
    // cover all of a 3-day trip's weekdays).
    await openGetaway({ homeDaysPerWeek: 0 })
    await screen.findByRole('list', { name: 'Trip options' })
    // The single-month card only (the hidden multi-month grid repeats the windows).
    const card = () => document.querySelector<HTMLElement>('[data-date]')!.parentElement!
    const tags = [...card().querySelectorAll<HTMLElement>('[data-tag]')]
    expect(tags.length).toBeGreaterThan(0)
    expect(card().querySelector('[data-strong]')).toBeNull()
    for (const t of tags) {
      expect(t.dataset.tag).toBe('leave')
      expect(t.textContent).toBe('PTO')
      expect(t.dataset.pto).toBe(t.dataset.tagDay)
      expect(t.closest<HTMLElement>('[data-window-piece]')!.dataset.windowPiece!.split(' ')).toContain(t.dataset.pto)
    }
  })

  it('the picked window tags every day PTO, HOME, HOL or WKD; others keep PTO only (B-90)', async () => {
    const user = await openGetaway()
    const list = await screen.findByRole('list', { name: 'Trip options' })
    const cards = cardsIn(list)
    expect(cards.length).toBeGreaterThan(1)
    // The "Show days" list and its kind shading are gone.
    expect(within(list).queryByRole('button', { name: /Show days|Hide days/ })).toBeNull()
    expect(screen.queryByRole('list', { name: 'Trip days' })).toBeNull()

    const label = { leave: 'PTO', home: 'HOME', holiday: 'HOL', weekend: 'WKD' } as const
    const hue = { leave: 'amber', home: 'sky', weekend: 'violet', holiday: 'green' } as const
    const pieceDays = () =>
      new Set([...document.querySelectorAll<HTMLElement>('[data-strong]')].flatMap((p) => p.dataset.windowPiece!.split(' ')))
    const checkPicked = async (i: number) => {
      const tags = await pickCard(user, list, i)
      // Every day of the picked window has exactly one tag, labelled by its kind.
      expect(tags.map(([d]) => d)).toEqual([...pieceDays()].sort())
      expect(tags).toHaveLength(3)
      // The card's leave count matches its PTO tags.
      const pto = tags.filter(([, k]) => k === 'leave').length
      expect(cards[i].textContent).toMatch(pto ? new RegExp(` ${pto} days? of PTO`) : /No PTO/)
      for (const t of document.querySelectorAll<HTMLElement>('[data-strong] [data-tag]')) {
        const k = t.dataset.tag as keyof typeof label
        expect(t.textContent).toBe(label[k])
        expect(t.className).toContain(`bg-${hue[k]}-600`)
      }
      // Unpicked windows still tag only their PTO days.
      for (const t of document.querySelectorAll<HTMLElement>('[data-window-piece]:not([data-strong]) [data-tag]')) {
        expect(t.dataset.tag).toBe('leave')
      }
      // No kind shading: every piece keeps its getaway shade.
      expect(document.querySelector('[data-focus], [data-kind]')).toBeNull()
      for (const p of document.querySelectorAll<HTMLElement>('[data-window-piece]')) {
        expect(p.querySelector<HTMLElement>('[data-window-shade]')!.style.backgroundColor).not.toBe('')
      }
      return tags
    }
    const first = await checkPicked(0)
    // Picking another card moves the tags to its window.
    const second = await checkPicked(1)
    expect(second.map(([d]) => d)).not.toEqual(first.map(([d]) => d))
    for (const [d] of first) expect(document.querySelector(`[data-strong] [data-tag-day="${d}"]`)).toBeNull()
  })

  it('the demo has picked windows with HOME and WKD tags (B-90)', async () => {
    const user = await openGetaway()
    const list = await screen.findByRole('list', { name: 'Trip options' })
    const kinds = new Set<string>()
    for (let i = 0; i < cardsIn(list).length; i++) for (const [, k] of await pickCard(user, list, i)) kinds.add(k)
    expect(kinds.has('home')).toBe(true)
    expect(kinds.has('weekend')).toBe(true)
  })

  it('clearing the query removes the day tags (B-90)', async () => {
    const user = await openGetaway()
    const list = await screen.findByRole('list', { name: 'Trip options' })
    await pickCard(user, list)
    await user.click(screen.getByRole('button', { name: 'Close Travel Planner' }))
    expect(document.querySelector('[data-tag]')).toBeNull()
  })

  it('hovering a window day shows its card stats, not free slots (B-46)', async () => {
    await openGetaway()
    const list = await screen.findByRole('list', { name: 'Trip options' })
    const popover = () => document.querySelector<HTMLElement>('[data-hover-preview]')
    const inWindow = new Set(
      [...document.querySelectorAll<HTMLElement>('[data-window-piece]')].flatMap((p) => p.dataset.windowPiece!.split(' ')),
    )
    // Hover the middle day of a window and find the card with the same dates.
    const piece = document.querySelector<HTMLElement>('[data-window-piece]')!
    const pieceDays = piece.dataset.windowPiece!.split(' ')
    const cell = document.querySelector<HTMLElement>(`[data-date="${pieceDays[Math.floor(pieceDays.length / 2)]}"]`)!
    fireEvent.pointerEnter(cell, { pointerType: 'mouse' })
    await waitFor(() => expect(popover()).toBeTruthy())
    const stats = popover()!.querySelector<HTMLElement>('[data-window-stats]')
    expect(stats).toBeTruthy()
    expect(popover()!.textContent).not.toMatch(/h free|Fully booked/)
    const dates = stats!.querySelector('p')!.textContent!
    const card = cardsIn(list).find((c) => c.textContent!.startsWith(dates))
    expect(card).toBeTruthy()
    // Same stat block as the card: cost and balance before → after.
    const [balance] = card!.textContent!.match(/Balance -?[\d.]+ h → -?[\d.]+ h/)!
    expect(stats!.textContent).toContain(balance)
    fireEvent.pointerLeave(cell)
    await waitFor(() => expect(popover()).toBeNull())

    // A day outside every window keeps the free-time preview.
    const outside = [...document.querySelectorAll<HTMLElement>('[data-date]')].find(
      (c) => !inWindow.has(c.dataset.date!) && c.dataset.date! >= format(new Date(), 'yyyy-MM-dd'),
    )!
    fireEvent.pointerEnter(outside, { pointerType: 'mouse' })
    await waitFor(() => expect(popover()).toBeTruthy())
    expect(popover()!.querySelector('[data-window-stats]')).toBeNull()
    expect(popover()!.textContent).toMatch(/h free|Fully booked/)
  })

  it('cards show the leave balance before and after, in hours (B-42, B-49)', async () => {
    await openGetaway()
    const list = await screen.findByRole('list', { name: 'Trip options' })
    for (const card of cardsIn(list)) expect(card.textContent).toMatch(/Balance -?[\d.]+ h → -?[\d.]+ h/)
  })

  it('a shorter workday makes each trip cost fewer hours (B-49)', async () => {
    const drop = async () => {
      const list = await screen.findByRole('list', { name: 'Trip options' })
      let d = NaN
      await waitFor(() => {
        const card = cardsIn(list).find((c) => / \d+ days? of PTO/.test(c.textContent!))
        const m = card?.textContent!.match(/ (\d+) days? of PTO.*Balance (-?[\d.]+) h → (-?[\d.]+) h/)
        expect(m).toBeTruthy()
        // Hours per leave day on this card.
        d = (Number(m![2]) - Number(m![3])) / Number(m![1])
      })
      return d
    }
    const opts = { leaveAccrualAmount: 0, leaveCarriedOver: 0, leaveCarryLimit: '', leaveBalance: 400, homeDaysPerWeek: 0 }
    await openGetaway({ ...opts, leaveHoursPerDay: 8 })
    expect(await drop()).toBe(8)
    cleanupDom()
    await openGetaway({ ...opts, leaveHoursPerDay: 6 })
    expect(await drop()).toBe(6)
  })

  it('hovering a card\'s stat block shows the balance math (B-44)', async () => {
    // Least PTO order puts a January trip first (B-92 made Best the default).
    const user = await openGetaway({ tripSort: 'leastPto' })
    const list = await screen.findByRole('list', { name: 'Trip options' })
    const card = cardsIn(list)[0]
    await user.hover(card.querySelector('[data-stat]')!)
    const tip = screen.getByRole('tooltip')
    expect(tip.textContent).toMatch(/^Before the trip-?[\d.]+(Includes .*?)?Trip.*After-?[\d.]+/)
    // B-70: the demo's 64 h balance meets its 40 h carry limit on Jan 1, so a
    // January trip's math says where those hours went.
    expect(tip.textContent).toMatch(/lost at New Year \(carry-over limit 40 h\)/)
    const [, before, after] = card.textContent!.match(/Balance (-?[\d.]+) h → (-?[\d.]+) h/)!
    expect(tip.textContent).toContain(`Before the trip${before}`)
    expect(tip.textContent).toContain(`After${after}`)
    await user.unhover(card.querySelector('[data-stat]')!)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('clicking a card does not leave its math open; keyboard focus shows it (B-65)', async () => {
    const user = await openGetaway()
    const list = await screen.findByRole('list', { name: 'Trip options' })
    const [first] = cardsIn(list)
    // A click focuses the card, but that is not keyboard focus: no pop-up.
    await user.click(first)
    expect(document.activeElement).toBe(cardsIn(list)[0])
    expect(screen.queryByRole('tooltip')).toBeNull()
    // Hovering the stat block still shows it, and leaving closes it, focus or not.
    const stat = cardsIn(list)[0].querySelector('[data-stat]')!
    await user.hover(stat)
    expect(screen.getByRole('tooltip')).toBeTruthy()
    await user.unhover(stat)
    expect(screen.queryByRole('tooltip')).toBeNull()
    // Tabbing onto a card is keyboard focus: the pop-up shows and names that card.
    ;(document.activeElement as HTMLElement).blur()
    for (let i = 0; i < 200 && document.activeElement !== cardsIn(list)[0]; i++) await user.tab()
    expect(document.activeElement).toBe(cardsIn(list)[0])
    const tip = screen.getByRole('tooltip')
    expect(cardsIn(list)[0].getAttribute('aria-describedby')).toBe(tip.id)
    // Tabbing away closes it (B-90: Tab now lands on the next card, which may
    // show its own math, but never this card's).
    const firstTip = tip.id
    await user.tab()
    expect(document.getElementById(firstTip)).toBeNull()
    expect(screen.queryAllByRole('tooltip').length).toBeLessThanOrEqual(1)
  })

  it('planned time off that overdraws the balance marks trips short (B-42)', async () => {
    // 8 hours (1 day), no accrual: "Trip to Tokyo" (planned via the "trip" word, 4 workdays) overdraws it.
    await openGetaway({ leaveBalance: 8, leaveAccrualAmount: 0, leaveCarriedOver: 0, homeDaysPerWeek: 0 })
    const list = await screen.findByRole('list', { name: 'Trip options' })
    for (const card of cardsIn(list)) expect(card.textContent).toMatch(/Short by [\d.]+ h/)
  })

  it('planned leave past the search horizon still marks trips short (B-42)', async () => {
    // 56 hours (7 days), no accrual: Tokyo (≤4) plus any 3-day trip (≤3) fits, so only the
    // mock's "Summer vacation" at today+200 — far past the horizon — can overdraw it.
    // Home days off, so every weekday is leave and the numbers above hold.
    await openGetaway({ leaveBalance: 56, leaveAccrualAmount: 0, leaveCarriedOver: 0, homeDaysPerWeek: 0 })
    const list = await screen.findByRole('list', { name: 'Trip options' })
    await waitFor(() => {
      for (const card of cardsIn(list)) expect(card.textContent).toMatch(/Short by [\d.]+/)
    })
  })

  it('leave taken since the balance date is subtracted, though it is past (B-42)', async () => {
    const before = async () => {
      const list = await screen.findByRole('list', { name: 'Trip options' })
      let v = NaN
      await waitFor(() => {
        const m = cardsIn(list)[0].textContent!.match(/Balance (-?[\d.]+) h →/)
        expect(m).toBeTruthy()
        v = Number(m![1])
      })
      return v
    }
    // No carry limit, so the New Year cap can't hide the difference.
    const opts = { leaveBalance: 160, leaveAccrualAmount: 0, leaveCarriedOver: 0, leaveCarryLimit: '', homeDaysPerWeek: 0 }
    await openGetaway({ ...opts, leaveBalanceDate: format(new Date(), 'yyyy-MM-dd') })
    const fromToday = await before()
    cleanupDom()
    // The mock's "Trip to Portland" (the 3rd–6th of this month, two weekdays)
    // is over, so it's outside the search window — but after this balance date.
    await openGetaway({ ...opts, leaveBalanceDate: format(new Date(), 'yyyy-MM-01') })
    expect(await before()).toBe(fromToday - 16)
  })

  it('shows no balance line when no balance is entered', async () => {
    await openGetaway({ leaveBalanceDate: '' })
    const list = await screen.findByRole('list', { name: 'Trip options' })
    for (const card of cardsIn(list)) expect(card.textContent).not.toMatch(/Balance/)
  })

  it('a work meeting on a holiday blocks the day (B-31)', async () => {
    await openGetaway()
    const list = await screen.findByRole('list', { name: 'Trip options' })
    // The mock's "Public holiday" is today+7, a weekday with no office day but
    // a work on-call check-in. Holidays cost no leave, so that work now blocks the day:
    // no clear run may cover it.
    const today = startOfDay(new Date())
    const byLabel = new Map<string, number>()
    for (let n = 0; n < 360; n++) byLabel.set(format(addDays(today, n), 'MMM d'), n)
    const offset = (label: string) => byLabel.get(label.replace(/^\w{3}, /, '').trim())!
    for (const card of cardsIn(list)) {
      const text = card.textContent!
      const clear = text.match(/Clear (\w{3} \d+) – (\w{3} \d+)/)
      const best = card.querySelector('span')!.textContent!.match(/^(\w{3}, \w{3} \d+) – (\w{3}, \w{3} \d+)$/)!
      const [lo, hi] = clear ? [offset(clear[1]), offset(clear[2])] : [offset(best[1]), offset(best[2])]
      expect(lo <= 7 && hi >= 7, text).toBe(false)
    }
  })

  it('a Holiday-only calendar gives notes but no day off (B-50)', async () => {
    // Same mock holiday, ticked for Holiday notes but not Day off: today+7 is a
    // plain workday, so its on-call check-in no longer blocks and some window covers it.
    await openGetaway({ dayOffCalendarIds: [] })
    const list = await screen.findByRole('list', { name: 'Trip options' })
    const today = startOfDay(new Date())
    const byLabel = new Map<string, number>()
    for (let n = 0; n < 360; n++) byLabel.set(format(addDays(today, n), 'MMM d'), n)
    const offset = (label: string) => byLabel.get(label.replace(/^\w{3}, /, '').trim())!
    const covers = cardsIn(list).some((card) => {
      const clear = card.textContent!.match(/Clear (\w{3} \d+) – (\w{3} \d+)/)
      return !!clear && offset(clear[1]) <= 7 && offset(clear[2]) >= 7
    })
    expect(covers).toBe(true)
  })
})
