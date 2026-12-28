import {
  applyLayoutChoice,
  canSwitchLayout,
  desktopLayoutActive,
  desktopLayoutBlocked,
  desktopTapSize,
  setLayoutChoice,
} from '../lib/layoutChoice'

/**
 * B-61: on a phone, a button that switches to the full desktop layout (and
 * back), so UATs can be done there. Computers never see it. The page reloads
 * after a switch so the browser lays it out fresh at the new width.
 */
export default function LayoutSwitch() {
  // Device and stored choice are fixed for the life of the page (a switch reloads).
  if (!canSwitchLayout()) return null
  const desktop = desktopLayoutActive()
  const blocked = desktopLayoutBlocked()
  const toggle = () => {
    setLayoutChoice(desktop ? 'mobile' : 'desktop')
    applyLayoutChoice()
    window.location.reload()
  }
  // Shrunk to fit, the desktop page shows at ~30% on an upright phone: grow the
  // button so it stays about 44px on the real screen.
  const size = desktop ? desktopTapSize() : 44
  return (
    <div className="mr-1 flex items-center gap-2">
      {blocked && (
        <span role="note" className="max-w-xs text-amber-700 dark:text-amber-300" style={{ fontSize: Math.round(size * 0.3) }}>
          Still narrow: turn off your browser's "Desktop site" option.
        </span>
      )}
      <button
        type="button"
        onClick={toggle}
        data-layout-switch=""
        className="rounded-lg border border-slate-300 font-medium text-slate-600 dark:border-slate-600 dark:text-slate-300"
        style={{ minHeight: size, fontSize: Math.round(size * 0.36), padding: `0 ${Math.round(size * 0.3)}px` }}
      >
        {desktop ? 'Mobile layout' : 'Desktop layout'}
      </button>
    </div>
  )
}
