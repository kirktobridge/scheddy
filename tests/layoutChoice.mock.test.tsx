// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CornerControls from '../src/components/CornerControls'
import { exportSettings } from '../src/store/settings'
import {
  DESKTOP_VIEWPORT,
  LAYOUT_KEY,
  PHONE_VIEWPORT,
  applyLayoutChoice,
  canSwitchLayout,
  getLayoutChoice,
  setLayoutChoice,
} from '../src/lib/layoutChoice'
import { initMockMode } from '../src/api/mock'
import './helpers/mockApp'

const noop = () => {}

/** Fake a device: touch or mouse, its screen size, and the layout width. */
function device({ touch, screen: [w, h], layoutWidth }: { touch: boolean; screen: [number, number]; layoutWidth: number }) {
  vi.stubGlobal('matchMedia', (q: string) => {
    let matches = false
    if (q === '(pointer: coarse)') matches = touch
    else if (q === '(pointer: fine)') matches = !touch
    else {
      const min = /min-width:\s*(\d+)px/.exec(q)
      if (min) matches = layoutWidth >= Number(min[1])
    }
    return { matches, media: q, addEventListener: noop, removeEventListener: noop } as unknown as MediaQueryList
  })
  vi.stubGlobal('screen', { width: w, height: h })
}

const PHONE = { touch: true, screen: [390, 844] as [number, number], layoutWidth: 390 }
const PHONE_DESKTOP = { ...PHONE, layoutWidth: 1280 }

let meta: HTMLMetaElement
beforeEach(() => {
  meta = document.createElement('meta')
  meta.name = 'viewport'
  meta.content = PHONE_VIEWPORT
  document.head.appendChild(meta)
  // jsdom can't reload; record the call instead.
  vi.stubGlobal('location', { ...window.location, reload: vi.fn(), search: window.location.search })
})
afterEach(() => {
  meta.remove()
  vi.unstubAllGlobals()
})

describe('B-61 desktop layout on a phone', () => {
  it('rule 1: mobile is the default, with a "Desktop layout" button', () => {
    device(PHONE)
    applyLayoutChoice()
    expect(meta.content).toBe(PHONE_VIEWPORT)
    render(<CornerControls onSettings={noop} settingsOpen={false} onRefresh={noop} />)
    expect(screen.getByRole('button', { name: 'Desktop layout' })).toBeTruthy()
  })

  it('rules 2 and 3: the button stores desktop and the viewport goes 1280 wide, pinch zoom allowed', async () => {
    device(PHONE)
    const user = userEvent.setup()
    render(<CornerControls onSettings={noop} settingsOpen={false} onRefresh={noop} />)
    await user.click(screen.getByRole('button', { name: 'Desktop layout' }))
    expect(localStorage.getItem(LAYOUT_KEY)).toBe('desktop')
    expect(meta.content).toBe(DESKTOP_VIEWPORT)
    expect(meta.content).toContain('width=1280')
    expect(meta.content).not.toMatch(/initial-scale|user-scalable|maximum-scale/)
    expect(window.location.reload).toHaveBeenCalled()
    // After the reload (and turning sideways: the long side is the same)
    device({ ...PHONE_DESKTOP, screen: [844, 390] })
    applyLayoutChoice()
    expect(meta.content).toBe(DESKTOP_VIEWPORT)
  })

  it('rule 2 / B-62: on desktop the button says "Mobile layout" and is chip-sized', () => {
    device(PHONE_DESKTOP)
    setLayoutChoice('desktop')
    render(<CornerControls onSettings={noop} settingsOpen={true} onRefresh={noop} />)
    const btn = screen.getByRole('button', { name: 'Mobile layout' })
    // Normal size, like the "demo data" chip: no inline scaling, chip size classes.
    expect(btn.getAttribute('style')).toBeNull()
    for (const c of ['text-xs', 'px-2', 'py-0.5']) expect(btn.classList.contains(c)).toBe(true)
    expect(btn.className).not.toMatch(/min-h-/)
    expect(screen.queryByRole('note')).toBeNull()
  })

  it('rule 4: demo and real calendars share the choice', () => {
    device(PHONE)
    setLayoutChoice('desktop')
    window.history.replaceState(null, '', '/?mock=1')
    initMockMode()
    window.history.replaceState(null, '', '/?mock=0')
    initMockMode()
    expect(getLayoutChoice()).toBe('desktop')
    // And it stays out of the settings export.
    expect(exportSettings()).not.toContain(LAYOUT_KEY)
  })

  it('rule 5: "Mobile layout" goes back, and it sticks', async () => {
    device(PHONE_DESKTOP)
    setLayoutChoice('desktop')
    applyLayoutChoice()
    const user = userEvent.setup()
    render(<CornerControls onSettings={noop} settingsOpen={false} onRefresh={noop} />)
    await user.click(screen.getByRole('button', { name: 'Mobile layout' }))
    expect(localStorage.getItem(LAYOUT_KEY)).toBeNull()
    expect(meta.content).toBe(PHONE_VIEWPORT)
    applyLayoutChoice()
    expect(meta.content).toBe(PHONE_VIEWPORT)
  })

  it('rule 6: computers get no button, and a stored choice does nothing', () => {
    setLayoutChoice('desktop')
    for (const d of [
      { touch: false, screen: [1600, 1000] as [number, number], layoutWidth: 1600 },
      { touch: false, screen: [1920, 1080] as [number, number], layoutWidth: 1000 },
    ]) {
      device(d)
      expect(canSwitchLayout()).toBe(false)
      applyLayoutChoice()
      expect(meta.content).toBe(PHONE_VIEWPORT)
      const { unmount } = render(<CornerControls onSettings={noop} settingsOpen={false} onRefresh={noop} />)
      expect(screen.queryByRole('button', { name: /layout/ })).toBeNull()
      unmount()
    }
  })

  it('rule 7: desktop chosen but still narrow -> a note about "Desktop site"', () => {
    device({ ...PHONE, layoutWidth: 980 })
    setLayoutChoice('desktop')
    render(<CornerControls onSettings={noop} settingsOpen={false} onRefresh={noop} />)
    expect(screen.getByRole('note').textContent).toMatch(/turn off your browser's "Desktop site" option/)
  })
})
