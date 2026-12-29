import { Paintbrush, RefreshCw, Settings, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { isMockMode } from '../api/mock'
import { canSwitchLayout, desktopLayoutActive } from '../lib/layoutChoice'
import LayoutSwitch from './LayoutSwitch'

/**
 * The app's only chrome (B-27): a quiet icon cluster in the top-right corner.
 * With Check dissolved into the canvas query layer there are no tabs left to
 * navigate — just the canvas, a way into Settings, and a manual refresh that
 * doubles as the staleness indicator. In mock mode it also carries a
 * "DEMO" chip (B-14, B-89) so fixtures are never mistaken for real calendars.
 *
 * B-89: the cluster is pinned to the viewport's top-right corner (fixed, at the
 * spot `<main>`'s padding used to put it), so the DEMO chip stays on screen when
 * the page scrolls. The outer row keeps the cluster's height so nothing moves.
 */
export default function CornerControls({
  onSettings,
  settingsOpen,
  onRefresh,
  busy = false,
  onAppearance,
  appearanceOpen = false,
}: {
  onSettings: () => void
  /** Toggles the quick Appearance panel (B-99); the gear still goes straight to Settings. */
  onAppearance?: () => void
  appearanceOpen?: boolean
  settingsOpen: boolean
  onRefresh: () => void
  /** Data is loading or being revalidated — the refresh icon glows instead of a banner. */
  busy?: boolean
}) {
  // B-95: shadcn icon buttons (ghost) with lucide icons instead of ↻ / ⚙️ / ×.
  const btn = 'text-slate-500 dark:text-slate-400'
  // Mock mode is decided before first render (main.tsx), so read it once here.
  const mock = isMockMode()
  // The (frozen) mobile layout's switch button is ~44px tall; otherwise ~24px.
  const rowHeight = canSwitchLayout() && !desktopLayoutActive() ? 'h-11' : 'h-6'
  return (
    <div className={rowHeight}>
      <div
        data-corner-controls=""
        className="fixed top-2 right-4 z-40 flex items-center justify-end gap-0.5 rounded-lg bg-slate-100/90 lg:top-3 lg:right-8 dark:bg-slate-900/90"
      >
        {mock && (
          <Badge
            data-demo-badge=""
            title="Showing bundled demo data, not your calendars. Load with ?mock=0 to turn it off."
            className="mr-1 border-transparent bg-amber-100 font-semibold tracking-wide text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
          >
            DEMO
          </Badge>
        )}
        <LayoutSwitch />
        {!settingsOpen && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onRefresh}
            title={busy ? 'Updating calendars…' : 'Reload calendars'}
            aria-label={busy ? 'Updating calendars' : 'Reload calendars'}
            className={`${btn} ${busy ? 'animate-pulse text-amber-500 dark:text-amber-400' : ''}`}
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
          </Button>
        )}
        {!settingsOpen && onAppearance && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onAppearance}
            title="Appearance"
            aria-label="Appearance"
            aria-expanded={appearanceOpen}
            className={btn}
          >
            <Paintbrush aria-hidden="true" className="size-3.5" />
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={onSettings}
          title={settingsOpen ? 'Back to the calendar' : 'Settings'}
          aria-label={settingsOpen ? 'Back to the calendar' : 'Settings'}
          className={btn}
        >
          {settingsOpen ? <X aria-hidden="true" /> : <Settings aria-hidden="true" className="size-3.5" />}
        </Button>
      </div>
    </div>
  )
}
