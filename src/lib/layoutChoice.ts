/**
 * B-61: a phone can opt into the full desktop layout, so UATs (which judge the
 * desktop layout) can be done from a phone. The choice lives under its own
 * localStorage key, outside Settings: mock mode swaps Settings and export copies
 * them, but this belongs to the browser.
 *
 * It works by changing the viewport meta tag to `width=1280`, so the existing
 * `xl:` classes and `useMediaQuery('(min-width: 1280px)')` checks follow on their
 * own; the layout code isn't forked.
 */
export const LAYOUT_KEY = 'scheddy.layout'
/** The layout width the desktop experience needs (Tailwind `xl`). */
export const DESKTOP_WIDTH = 1280
export const PHONE_VIEWPORT = 'width=device-width, initial-scale=1.0, viewport-fit=cover'
export const DESKTOP_VIEWPORT = `width=${DESKTOP_WIDTH}, viewport-fit=cover`

export type LayoutChoice = 'desktop' | 'mobile'

export function getLayoutChoice(): LayoutChoice {
  try {
    return localStorage.getItem(LAYOUT_KEY) === 'desktop' ? 'desktop' : 'mobile'
  } catch {
    return 'mobile'
  }
}

export function setLayoutChoice(choice: LayoutChoice): void {
  try {
    if (choice === 'desktop') localStorage.setItem(LAYOUT_KEY, 'desktop')
    else localStorage.removeItem(LAYOUT_KEY)
  } catch {
    // localStorage unavailable — the choice just won't stick.
  }
}

/**
 * A touch device whose screen is too small for the desktop layout — a phone, or
 * a small tablet. Decided by input and physical screen size, not viewport width,
 * because the width reads 1280 once the desktop layout is on. Computers (a fine
 * pointer, or a big screen) never qualify, so a narrow window there is unchanged.
 */
export function canSwitchLayout(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  const touch = window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(pointer: fine)').matches
  const s = window.screen
  const longSide = Math.max(s?.width ?? 0, s?.height ?? 0)
  return touch && longSide > 0 && longSide < DESKTOP_WIDTH
}

/** True when the stored choice is desktop and this device can use it. */
export function desktopLayoutActive(): boolean {
  return canSwitchLayout() && getLayoutChoice() === 'desktop'
}

/** Point the viewport meta tag at the layout for the current choice. */
export function applyLayoutChoice(): void {
  if (typeof document === 'undefined') return
  const meta = document.querySelector('meta[name="viewport"]')
  if (!meta) return
  meta.setAttribute('content', desktopLayoutActive() ? DESKTOP_VIEWPORT : PHONE_VIEWPORT)
}

/**
 * Desktop is on but the page is still narrower than 1280px — usually the
 * browser's own "Desktop site" option overriding the viewport tag (rule 7).
 */
export function desktopLayoutBlocked(): boolean {
  // A media query reads the layout width (innerWidth can follow pinch zoom on iOS).
  return desktopLayoutActive() && !window.matchMedia(`(min-width: ${DESKTOP_WIDTH}px)`).matches
}

/**
 * The tap-target size (CSS px) for the switch while the desktop layout is on: a
 * phone shows the 1280px page shrunk to fit (about 30% held upright), so the
 * button grows to stay about 44px on the real screen. Uses the short side so it
 * is big enough upright too.
 */
export function desktopTapSize(): number {
  const s = window.screen
  const shortSide = Math.min(s?.width || DESKTOP_WIDTH, s?.height || DESKTOP_WIDTH)
  return Math.ceil((44 * DESKTOP_WIDTH) / Math.max(shortSide, 1))
}
