import { useCallback, useEffect, useState } from 'react'
import { buildHash, parseHash, type HashState, type Route, type SettingsTab } from '../lib/hashRoute'

export interface HashRoute extends HashState {
  /** Go to a route, adding a history entry (back/forward step between routes). */
  navigate: (route: Route, params?: string, tab?: SettingsTab) => void
  /** Rewrite the current route's params in place, with no history entry (query tweaks). */
  replaceParams: (params: string) => void
  /** Settings: switch tab in place (no history entry), so the URL names the open tab. */
  replaceTab: (tab: SettingsTab | null) => void
}

const read = () => parseHash(window.location.hash)

/**
 * The app's route, from `location.hash` (B-03). Route changes push history so
 * back/forward work; param changes on the canvas replace, so back doesn't step
 * through every chip click. Follows `hashchange`, so a pasted or edited link
 * takes effect without a reload.
 */
export function useHashRoute(): HashRoute {
  const [state, setState] = useState<HashState>(read)

  useEffect(() => {
    const onChange = () => setState(read())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  const navigate = useCallback((route: Route, params = '', tab?: SettingsTab) => {
    const hash = buildHash(route, params, tab)
    if (hash === window.location.hash) return
    // Assigning location.hash pushes an entry and fires hashchange, which syncs state.
    window.location.hash = hash
  }, [])

  const replaceParams = useCallback((params: string) => {
    const { route } = read()
    const hash = buildHash(route, params)
    // An empty hash and '#/' both mean the bare canvas: don't add a '#/' nobody asked for.
    const current = window.location.hash
    if (hash === current || (hash === '#/' && (current === '' || current === '#'))) return
    // replaceState fires no hashchange, so update state directly.
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + hash)
    setState({ route, params })
  }, [])

  const replaceTab = useCallback((tab: SettingsTab | null) => {
    const hash = buildHash('settings', '', tab ?? undefined)
    if (hash === window.location.hash) return
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + hash)
    setState({ route: 'settings', params: '', ...(tab ? { tab } : {}) })
  }, [])

  return { ...state, navigate, replaceParams, replaceTab }
}
