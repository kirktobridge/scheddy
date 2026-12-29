import { CalendarDays, ChevronLeft, Moon, Paintbrush, RefreshCw, Settings, Sun } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { isMockMode } from '../api/mock'
import LayoutSwitch from './LayoutSwitch'

/**
 * The app's top bar (B-103; was the corner icon cluster of B-27). Left: the
 * Scheddy name, or "‹ Calendar" while Settings is open. Right: the DEMO badge
 * (B-14, B-89), refresh (doubles as the staleness indicator), light/dark, the
 * quick Appearance panel (B-99) and the gear, which opens Settings in one click.
 *
 * B-89: the bar is fixed to the top of the viewport, so the DEMO badge stays on
 * screen when the page scrolls. The row it leaves behind keeps its height.
 */
export default function CornerControls({
  onSettings,
  settingsOpen,
  onRefresh,
  busy = false,
  onAppearance,
  appearanceOpen = false,
  theme,
  onToggleTheme,
}: {
  /** The gear on the calendar; "‹ Calendar" in Settings. */
  onSettings: () => void
  /** Toggles the quick Appearance panel (B-99); the gear still goes straight to Settings. */
  onAppearance?: () => void
  appearanceOpen?: boolean
  settingsOpen: boolean
  onRefresh: () => void
  /** Data is loading or being revalidated — the refresh icon glows instead of a banner. */
  busy?: boolean
  theme?: 'light' | 'dark'
  onToggleTheme?: () => void
}) {
  const btn = 'text-slate-500 dark:text-slate-400'
  // Mock mode is decided before first render (main.tsx), so read it once here.
  const mock = isMockMode()
  return (
    <div className="h-14">
      <header
        data-corner-controls=""
        className="fixed inset-x-0 top-0 z-40 flex h-14 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur lg:px-8"
      >
        {settingsOpen ? (
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onSettings}
              aria-label="Back to the calendar"
              title="Back to the calendar"
              className="-ml-2"
            >
              <ChevronLeft aria-hidden="true" />
              Calendar
            </Button>
            <span className="text-xs text-muted-foreground">Changes save as you make them</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-base font-semibold text-foreground">
            <CalendarDays aria-hidden="true" className="size-5" />
            Scheddy
          </div>
        )}
        <div className="ml-auto flex items-center gap-1">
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
              size="icon-sm"
              onClick={onRefresh}
              title={busy ? 'Updating calendars…' : 'Reload calendars'}
              aria-label={busy ? 'Updating calendars' : 'Reload calendars'}
              className={`${btn} ${busy ? 'animate-pulse text-amber-500 dark:text-amber-400' : ''}`}
            >
              <RefreshCw aria-hidden="true" />
            </Button>
          )}
          {onToggleTheme && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              aria-label={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              className={btn}
            >
              {theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
            </Button>
          )}
          {!settingsOpen && onAppearance && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onAppearance}
              title="Appearance"
              aria-label="Appearance"
              aria-expanded={appearanceOpen}
              className={btn}
            >
              <Paintbrush aria-hidden="true" />
            </Button>
          )}
          {!settingsOpen && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onSettings}
              title="Settings"
              aria-label="Settings"
              className={btn}
            >
              <Settings aria-hidden="true" />
            </Button>
          )}
        </div>
      </header>
    </div>
  )
}
