import { Component, type ErrorInfo, type ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/**
 * App-level error boundary. A render crash anywhere below it swaps the page
 * content for a recovery panel instead of a white screen. Mounted inside
 * `<main>` in App.tsx so the nav survives and the user can still reach other
 * tabs. React still requires a class component for `componentDidCatch`.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info.componentStack)
  }

  resetSettings = (): void => {
    // Corrupted settings are the most common self-inflicted crash class; clear
    // them and reload so loadSettings falls back to DEFAULT_SETTINGS.
    if (!confirm('Reset all scheddy settings? This clears your calendar picks and preferences.')) return
    localStorage.removeItem('scheddy.settings')
    location.reload()
  }

  render(): ReactNode {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <div
        data-slot="crash"
        className="mx-auto max-w-lg rounded-2xl border border-rose-400/60 bg-rose-500/10 px-4 py-4 text-sm text-rose-700 shadow-sm dark:border-rose-500/40 dark:text-rose-300"
      >
        <p className="flex items-center gap-2 font-bold">
          <TriangleAlert aria-hidden data-icon="crash" className="size-4 shrink-0" />
          Something broke.
        </p>
        <p className="mt-1 break-words">{error.message || 'An unexpected error occurred.'}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="destructive" onClick={() => location.reload()} className="font-bold">
            Reload app
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={this.resetSettings}
            className="border-rose-400/60 font-bold text-rose-700 hover:bg-rose-500/10 hover:text-rose-700 dark:border-rose-400/60 dark:text-rose-300 dark:hover:text-rose-300"
          >
            Reset settings
          </Button>
        </div>
      </div>
    )
  }
}
