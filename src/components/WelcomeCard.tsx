import { Check } from 'lucide-react'
import { Card } from '@/components/ui/card'
import ActionButton from './ActionButton'

/**
 * First-run state (B-12): shown in place of the canvas until blocking calendars
 * are picked. It replaces the calendar rather than overlaying an empty one —
 * with no blocking calendars every day would paint as free, a false answer.
 */
export default function WelcomeCard({
  signedIn,
  onOpenSettings,
}: {
  /** Has signed in with Google before — step 1 shows as done. */
  signedIn: boolean
  onOpenSettings?: () => void
}) {
  const steps = [
    { label: 'Sign in with Google', done: signedIn },
    { label: 'Pick which calendars block your time', done: false },
  ]
  return (
    <Card asChild className="mx-auto mt-12 block max-w-lg space-y-4 p-6">
    <section aria-labelledby="welcome-heading">
      <div className="space-y-1">
        <h2 id="welcome-heading" className="text-lg font-semibold text-foreground">
          {signedIn ? 'Almost there' : 'Welcome to scheddy'}
        </h2>
        <p className="text-sm text-muted-foreground">
          {signedIn
            ? 'Pick the calendars that block your time, and your free time shows up here.'
            : "See when you're free, and when you're both free, from your Google Calendars."}
        </p>
      </div>
      <ol className="space-y-2 text-sm">
        {steps.map((step, i) => (
          <li key={step.label} className="flex items-center gap-2">
            <span
              aria-hidden
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                step.done
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {step.done ? <Check data-icon="step-done" className="size-3" /> : i + 1}
            </span>
            <span className={step.done ? 'text-muted-foreground line-through' : 'text-foreground'}>
              {step.label}
              {step.done && <span className="sr-only"> (done)</span>}
            </span>
          </li>
        ))}
      </ol>
      {onOpenSettings && (
        <ActionButton variant="primary" onClick={onOpenSettings} className="px-3 py-1.5 text-sm">
          Open Settings
        </ActionButton>
      )}
    </section>
    </Card>
  )
}
