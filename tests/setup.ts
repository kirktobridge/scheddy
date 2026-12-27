import { beforeEach, vi } from 'vitest'

// Every test starts at the same moment, so none of them passes or fails because
// of the day it happens to run on. Only Date is faked; timers stay real. A test
// that needs another date can call vi.setSystemTime itself.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-17T10:00:00') })
})
