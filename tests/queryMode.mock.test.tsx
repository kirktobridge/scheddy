// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { parse } from 'date-fns'
import { partnerShiftDays } from '../src/api/mock'
import { renderMock } from './helpers/mockApp'
import { WINDOW_OFF, WINDOW_ON } from '../src/components/QueryModeBar'

/** The query mode bar mounts in the calendar header once data loads. */
async function waitForCalendar() {
  await waitFor(() => expect(screen.getByText('When are we free?')).toBeTruthy(), { timeout: 3000 })
}

describe('Query layer (mock mode, replaces CheckPage)', () => {
  it('activates a query, lists free slots in the rail, and clears back to idle', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await waitForCalendar()

    // Idle: the left rail shows the day-card placeholder, no results panel.
    expect(screen.getByText(/Your next moves/)).toBeTruthy()

    // Activate a whole-month query (broad range → results in the mock horizon).
    await user.click(screen.getByRole('button', { name: 'This month' }))

    // The rail switches to the query results with a range header and a Clear control.
    const clear = await screen.findByRole('button', { name: 'Clear query' })
    const panel = clear.closest('div')!.parentElement!.parentElement as HTMLElement
    expect(within(panel).getByText(/When are we (both )?free\?/)).toBeTruthy()
    // Either matching slots render, or the honest empty state — never silence.
    const hasSlots = within(panel).queryAllByRole('listitem').length > 0
    const hasEmpty = within(panel).queryByText('No free slots in this range.')
    expect(hasSlots || !!hasEmpty).toBe(true)

    // Clearing returns the rail to idle.
    await user.click(clear)
    await waitFor(() => expect(screen.getByText(/Your next moves/)).toBeTruthy())
    expect(screen.queryByRole('button', { name: 'Clear query' })).toBeNull()
  })

  it('offers the "Both of us" chip in relationship mode (mock is a couple)', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await waitForCalendar()

    const both = screen.getByRole('button', { name: /Both of us/ })
    expect(both.getAttribute('aria-pressed')).toBe('false')
    await user.click(both)
    expect(both.getAttribute('aria-pressed')).toBe('true')

    // With a query active, the mutual-availability heading appears in the rail.
    await user.click(screen.getByRole('button', { name: 'This month' }))
    expect(await screen.findByText('When are we both free?')).toBeTruthy()
  })

  it('"Both of us" lists only mutual-free slots, with notes for both people (B-06)', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await waitForCalendar()

    // Afternoons on Robin's shift days in the result list: "Mon, Dec 7" day
    // headings that fall on one of her 7am–7pm shifts, whose slot rows include
    // an "afternoon" window chip.
    const shiftAfternoons = (panel: HTMLElement) =>
      within(panel)
        .queryAllByRole('listitem')
        .filter((li) => {
          const day = parse(li.textContent!.match(/^\w{3}, (\w{3} \d+)/)![1], 'MMM d', new Date())
          return partnerShiftDays(day).includes(day.getDay())
        })
        .filter((li) => within(li).queryAllByText('afternoon').length > 0).length
    const resultsPanel = async () => {
      const clear = await screen.findByRole('button', { name: 'Clear query' })
      return clear.closest('div')!.parentElement!.parentElement as HTMLElement
    }

    // Solo: Robin's shifts don't touch my calendar, so some of her shift days
    // still have a free afternoon for me (a weekend, or the holiday).
    await user.click(screen.getByRole('button', { name: 'Next week' }))
    expect(shiftAfternoons(await resultsPanel())).toBeGreaterThan(0)

    // Both of us: her 12-hour shifts take the whole day, so none of those
    // afternoons is mutual-free.
    await user.click(screen.getByRole('button', { name: /Both of us/ }))
    const panel = await resultsPanel()
    await within(panel).findByText('When are we both free?')
    expect(shiftAfternoons(panel)).toBe(0)

    // Mutual evenings carry the partner's next-day early start, tagged by name.
    expect(within(panel).getAllByText(/Robin: early start next day: Robin — work at 7am/).length).toBeGreaterThan(0)
  })

  it('hides the "Both of us" chip when relationship mode is off', async () => {
    renderMock(<FreePage />, { relationshipMode: false })
    await waitForCalendar()
    expect(screen.queryByRole('button', { name: /Both of us/ })).toBeNull()
  })
})

describe('time-of-day filters (B-80)', () => {
  it('an off filter is a dim pill that still shows against the dark card; on is brighter', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await waitForCalendar()
    await user.click(screen.getByRole('button', { name: 'This weekend' }))

    const evening = await screen.findByRole('button', { name: 'evening' })
    const morning = screen.getByRole('button', { name: 'morning' })
    // All filters start on; turn "morning" off.
    expect(evening.getAttribute('aria-pressed')).toBe('true')
    await user.click(morning)
    expect(morning.getAttribute('aria-pressed')).toBe('false')
    expect(evening.className).toContain(WINDOW_ON)
    expect(morning.className).toContain(WINDOW_OFF)

    // Dark theme: the card is slate-800, so an off pill must not be slate-800 …
    const darkBg = (cls: string) => Number(cls.match(/dark:bg-slate-(\d+)/)![1])
    expect(darkBg(WINDOW_OFF)).not.toBe(800)
    expect(WINDOW_OFF).not.toMatch(/dark:bg-\S*\/\d/)
    // … and on is clearly brighter (lower slate number = lighter grey).
    expect(darkBg(WINDOW_OFF) - darkBg(WINDOW_ON)).toBeGreaterThanOrEqual(200)
  })
})
