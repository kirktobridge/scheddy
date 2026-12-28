import {
  applyLayoutChoice,
  canSwitchLayout,
  desktopLayoutActive,
  desktopLayoutBlocked,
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
  // B-62: with the desktop layout on, the button is computer-sized, like the
  // "demo data" chip beside it. In the (frozen) mobile layout it stays ~44px tall.
  const base = 'border border-slate-300 font-medium text-slate-600 dark:border-slate-600 dark:text-slate-300'
  const sizing = desktop ? 'rounded-full px-2 py-0.5 text-xs' : 'rounded-lg min-h-11 px-3 text-base'
  return (
    <div className="mr-1 flex items-center gap-2">
      {blocked && (
        <span role="note" className="max-w-xs text-xs text-amber-700 dark:text-amber-300">
          Still narrow: turn off your browser's "Desktop site" option.
        </span>
      )}
      <button
        type="button"
        onClick={toggle}
        data-layout-switch=""
        className={`${base} ${sizing}`}
      >
        {desktop ? 'Mobile layout' : 'Desktop layout'}
      </button>
    </div>
  )
}
