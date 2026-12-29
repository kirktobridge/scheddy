import { Card, CardHeader } from '@/components/ui/card'

/** A titled panel: a shadcn/ui Card (B-95) with the app's small-caps heading. */
export default function Section({
  title,
  action,
  children,
  className = '',
}: {
  title: React.ReactNode
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    // Block with space-y, not the Card's flex column, so inline children
    // (buttons, chips) keep their own width as before.
    <Card asChild className={`block space-y-3 ${className}`}>
      <section>
        <CardHeader>
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">{title}</h2>
          {action}
        </CardHeader>
        {children}
      </section>
    </Card>
  )
}
