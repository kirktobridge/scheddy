import { describe, expect, it, vi } from 'vitest'

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast }))

import { heldMessage, notifyDone, notifyError, partOfDay, spanLabel } from '../src/lib/notify'

const at = (h: number, m = 0) => new Date(2026, 11, 21, h, m)

describe('booked/held messages (B-96)', () => {
  it('names the part of day from the start time', () => {
    expect(partOfDay(at(9))).toBe('Morning')
    expect(partOfDay(at(12))).toBe('Afternoon')
    expect(partOfDay(at(16, 59))).toBe('Afternoon')
    expect(partOfDay(at(17))).toBe('Evening')
  })

  it('hold an evening → "Evening held" with the day and times', () => {
    expect(heldMessage('held', 'Hold', at(18), at(21))).toEqual({
      title: 'Evening held',
      description: '"Hold" · Mon 12/21, 6:00–9:00 PM',
    })
  })

  it('spells both periods when the span crosses noon', () => {
    expect(spanLabel(at(11), at(13, 30))).toBe('Mon 12/21, 11:00 AM–1:30 PM')
    expect(heldMessage('booked', 'Date', at(11), at(13)).title).toBe('Morning booked')
  })

  it('good news fades on its own; an error stays until it is closed', () => {
    notifyDone('Evening held', 'x')
    expect(toast.success).toHaveBeenCalledWith('Evening held', { description: 'x' })
    notifyError('Calendar said no')
    expect(toast.error).toHaveBeenCalledWith('Calendar said no', { duration: Infinity })
  })
})
