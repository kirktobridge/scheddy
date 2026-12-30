import { CircleAlert, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function ErrorBanner({ message, onSignIn }: { message: string; onSignIn?: () => void }) {
  return (
    <div
      data-slot="error-banner"
      className="flex items-center justify-between gap-3 rounded-xl border border-rose-400/60 bg-rose-500/10 px-3 py-2 text-sm text-rose-700 dark:border-rose-500/40 dark:text-rose-300"
    >
      <span className="flex items-center gap-2">
        <CircleAlert aria-hidden data-icon="error" className="size-4 shrink-0" />
        <span>{message}</span>
      </span>
      {onSignIn && (
        <Button type="button" variant="destructive" size="sm" onClick={onSignIn} className="shrink-0 font-bold">
          Sign in
        </Button>
      )}
    </div>
  )
}

export function Spinner() {
  return (
    <p className="flex items-center justify-center gap-2 py-8 text-center text-muted-foreground">
      <LoaderCircle aria-hidden data-icon="loading" className="size-4 animate-spin" />
      Loading…
    </p>
  )
}
