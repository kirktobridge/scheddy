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
    <section
      aria-labelledby="welcome-heading"
      className="mx-auto mt-12 max-w-lg space-y-4 rounded-xl bg-white p-6 shadow-sm dark:bg-slate-800 dark:shadow-none"
    >
      <div className="space-y-1">
        <h2 id="welcome-heading" className="text-lg font-semibold text-slate-800 dark:text-slate-100">
          {signedIn ? 'Almost there' : 'Welcome to scheddy'}
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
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
                  ? 'bg-emerald-500 text-emerald-950'
                  : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
              }`}
            >
              {step.done ? '✓' : i + 1}
            </span>
            <span className={step.done ? 'text-slate-400 line-through dark:text-slate-500' : 'text-slate-700 dark:text-slate-200'}>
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
  )
}
