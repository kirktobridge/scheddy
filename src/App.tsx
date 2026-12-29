import { useCallback, useEffect, useRef, useState } from 'react'
import FreePage from './pages/FreePage'
import SettingsPage from './pages/SettingsPage'
import { useSettings } from './store/settings'
import { applyTokenVars } from './lib/designTokens'
import { ErrorBoundary } from './components/ErrorBoundary'
import CornerControls from './components/CornerControls'
import AppearanceSheet from './components/AppearanceSheet'
import { Toaster } from '@/components/ui/sonner'
import { useHashRoute } from './hooks/useHashRoute'

export default function App() {
  // The route lives in the URL hash (B-03): reloads keep it, back/forward step
  // between canvas and Settings, and a canvas query can be linked.
  const { route, params, tab, navigate, replaceParams, replaceTab } = useHashRoute()
  // Remember the canvas query while Settings is open, so closing Settings returns to it.
  const canvasParams = useRef(params)
  useEffect(() => {
    if (route === 'free') canvasParams.current = params
  }, [route, params])
  const [refreshTick, setRefreshTick] = useState(0)
  // Data status published by FreePage, so the corner refresh control can double
  // as the staleness indicator (B-27 replaced the nav that used to host it).
  const [busy, setBusy] = useState(false)
  const handleStatus = useCallback(
    ({ loading, stale }: { loading: boolean; stale: boolean }) => setBusy(loading || stale),
    [],
  )
  const [settings, updateSettings] = useSettings()
  // B-99: the quick Appearance panel beside the calendar.
  const [appearanceOpen, setAppearanceOpen] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark')
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', settings.theme === 'dark' ? '#171717' : '#f1f5f9')
  }, [settings.theme])

  useEffect(() => {
    applyTokenVars(settings)
  }, [settings.tokens])

  return (
    <div className="flex min-h-dvh flex-col">
      <CornerControls
        settingsOpen={route === 'settings'}
        onSettings={() => (route === 'settings' ? navigate('free', canvasParams.current) : navigate('settings'))}
        onRefresh={() => setRefreshTick((t) => t + 1)}
        busy={busy}
        onAppearance={() => setAppearanceOpen((o) => !o)}
        appearanceOpen={appearanceOpen && route === 'free'}
        theme={settings.theme}
        onToggleTheme={() => updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
      />
      <main className="flex-1 overflow-y-auto px-4 pt-4 pb-8 lg:px-8 lg:pt-5">
        <div className="w-full">
          <AppearanceSheet
            open={appearanceOpen && route === 'free'}
            onOpenChange={setAppearanceOpen}
            onAllSettings={() => {
              setAppearanceOpen(false)
              navigate('settings', '', 'appearance')
            }}
          />
          {/* key={route} remounts the boundary on route change, so a crash on one
              route doesn't strand the other — the corner controls are the escape. */}
          <ErrorBoundary key={route}>
            {route === 'free' && (
              <FreePage
                refreshTick={refreshTick}
                onStatus={handleStatus}
                onOpenSettings={() => navigate('settings')}
                queryParams={params}
                onQueryParamsChange={replaceParams}
              />
            )}
            {route === 'settings' && <SettingsPage tab={tab ?? null} onTab={replaceTab} />}
          </ErrorBoundary>
        </div>
      </main>
      <Toaster />
    </div>
  )
}
