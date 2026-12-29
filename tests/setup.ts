import { beforeEach, vi } from 'vitest'

// Every test starts at the same moment, so none of them passes or fails because
// of the day it happens to run on. Only Date is faked; timers stay real. A test
// that needs another date can call vi.setSystemTime itself.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-17T10:00:00') })
})

// jsdom has no pointer capture or scrollIntoView. Sonner toasts (B-96) call
// setPointerCapture when pressed, and Radix Select needs all of them.
if (typeof Element !== 'undefined') {
  const proto = Element.prototype as Element & Record<string, unknown>
  proto.setPointerCapture ??= () => {}
  proto.releasePointerCapture ??= () => {}
  proto.hasPointerCapture ??= () => false
  proto.scrollIntoView ??= () => {}
}
