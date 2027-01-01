// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { cleanup as cleanupDom, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { mockCreateEvent } from '../src/api/mock'
import { renderMock } from './helpers/mockApp'
import { tripList } from './helpers/tripList'

/**
 * B-78: the built-in US bank holidays calendar (a Day off calendar in the
 * demo) is fetched back to the PTO balance date, so a holiday inside time off
 * already taken since then costs no PTO, though it is before the search window.
 * Its own file: it adds a demo event, which would leak into other tests.
 */

// A Thanksgiving week off, Mon Nov 23 – Fri Nov 27, 2026 (before the pinned
// "today", Dec 17). "trip" is a default PTO word. Added after setup pins the
// clock, so it lands in that day's demo events; added once.
let added = false
beforeEach(() => {
  if (added) return
  added = true
  mockCreateEvent('mock-personal', {
    summary: 'Thanksgiving trip',
    transparency: 'transparent',
    start: { date: '2026-11-23' },
    end: { date: '2026-11-28' },
    // createEvent's type only allows timed events; the mock stores any GEvent.
  } as unknown as Parameters<typeof mockCreateEvent>[1])
})

// No accrual, carry-over or home days, so only planned PTO moves the balance.
const flat = { leaveBalance: 160, leaveAccrualAmount: 0, leaveCarriedOver: 0, leaveCarryLimit: '', homeDaysPerWeek: 0 }

async function firstBefore(overrides: Parameters<typeof renderMock>[1]) {
  const user = userEvent.setup()
  renderMock(<FreePage />, { ...flat, ...overrides })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Plan Vacation' })).toBeTruthy(), { timeout: 3000 })
  await user.click(screen.getByRole('button', { name: 'Plan Vacation' }))
  const list = await tripList()
  let v = NaN
  await waitFor(() => {
    const card = within(list).getAllByRole('button').filter((b) => !b.hasAttribute('aria-expanded'))[0]
    const m = card.textContent!.match(/Balance (-?[\d.]+) h →/)
    expect(m).toBeTruthy()
    v = Number(m![1])
  })
  cleanupDom()
  return v
}

describe('bank holidays and the PTO balance (B-78, mock mode)', () => {
  it('Thanksgiving inside PTO taken since the balance date costs nothing', async () => {
    const fromDec = await firstBefore({ leaveBalanceDate: '2026-12-01' })
    const fromNov = await firstBefore({ leaveBalanceDate: '2026-11-20' })
    // Five weekdays off, Thanksgiving (Thu Nov 26) a bank holiday: 4 × 8 h.
    expect(fromDec - fromNov).toBe(32)
  })

  it('without the bank holidays as a Day off calendar, all five days cost PTO', async () => {
    const dayOffCalendarIds = ['mock-holidays']
    const fromDec = await firstBefore({ leaveBalanceDate: '2026-12-01', dayOffCalendarIds })
    const fromNov = await firstBefore({ leaveBalanceDate: '2026-11-20', dayOffCalendarIds })
    expect(fromDec - fromNov).toBe(40)
  })
})
