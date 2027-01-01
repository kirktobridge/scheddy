// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { renderHook, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addMonths, format, startOfMonth } from 'date-fns'
import FreePage from '../src/pages/FreePage'
import { useDailySnapshots } from '../src/hooks/useDailySnapshots'
import { _setSnapshotStore, createMemorySnapshotStore } from '../src/api/snapshotStore'
import { enableMockMode, renderMock } from './helpers/mockApp'

afterEach(() => _setSnapshotStore(null))

// A function, not a constant: module load runs before setup.ts pins the clock.
const nextMonthName = () => format(addMonths(startOfMonth(new Date()), 1), 'MMMM')

describe('B-16 daily snapshots', () => {
  it("writes today's snapshot once, counts only", async () => {
    enableMockMode()
    const store = createMemorySnapshotStore()
    _setSnapshotStore(store)
    const { result, rerender } = renderHook(() => useDailySnapshots(Date.now()))
    await waitFor(() => expect(result.current.length).toBeGreaterThan(0))
    const today = format(new Date(), 'yyyy-MM-dd')
    const snap = result.current.find((s) => s.date === today)!
    expect(snap.free).toMatch(/^[0-3]{90}$/) // maxHorizonDays digits, 3 windows
    expect(Object.keys(snap).sort()).toEqual(['date', 'free', 'freeSlotsInHorizon', 'freeWeekendDays', 'sig', 'v', 'windows'])
    rerender()
    expect((await store.list('daily')).filter((s) => s.date === today)).toHaveLength(1)
  })
})

describe('B-16 velocity warning (mock history)', () => {
  it('the rail warns that next month is filling fast, and View jumps to it', async () => {
    const user = userEvent.setup()
    _setSnapshotStore(createMemorySnapshotStore())
    renderMock(<FreePage />)
    await screen.findByText(/Top picks/)
    const rail = screen.getByRole('heading', { name: 'Defense' }).parentElement as HTMLElement
    const label = await within(rail).findByText(`${nextMonthName()} filling fast`)
    const row = label.closest('.rounded-xl') as HTMLElement
    expect(within(row).getByText(/^slots booked this week · .*the usual pace/)).toBeTruthy()
    expect(row.textContent).toMatch(/^\d+/)
    await user.click(within(row).getByRole('button', { name: 'View' }))
    // The single-month (xl) header now shows next month.
    const header = () => document.querySelector('h2.text-2xl')?.textContent
    await waitFor(() => expect(header()).toMatch(new RegExp(`^${nextMonthName()}`)))
  })
})
