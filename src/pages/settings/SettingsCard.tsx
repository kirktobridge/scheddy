import { Card } from '@/components/ui/card'
import { Toggle } from '@/components/ui/toggle'
import HelpLabel from '../../components/HelpLabel'

/**
 * B-106: a Settings panel in the mockups' look: a plain-case title, an
 * optional grey line under it, then rows split by thin rules. Each row keeps
 * its label and control on one line, control on the right.
 */
export function SettingsCard({
  title,
  description,
  children,
  className = '',
}: {
  title: React.ReactNode
  description?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <Card asChild className={`block p-5 ${className}`}>
      <section data-settings-card="">
        <h2 className="text-base font-semibold text-card-foreground">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        <div className="mt-3 divide-y divide-border">{children}</div>
      </section>
    </Card>
  )
}

/**
 * B-106: one choice in a muted segmented box (Onsite / Hybrid / Remote,
 * Month / Two weeks). Picked = card fill and a shadow, as in the pictures;
 * screen readers get a pressed button.
 */
export function Segment({ pressed, onPress, children }: { pressed: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Toggle
      type="button"
      size="sm"
      pressed={pressed}
      onPressedChange={onPress}
      // Off text is slate-600 / dark slate-300: muted-foreground is under 4.5:1 on the muted fill (B-95).
      className="h-7 rounded-md px-2.5 font-normal text-slate-600 hover:text-foreground dark:text-slate-300 data-[state=on]:bg-background data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:shadow-sm"
    >
      {children}
    </Toggle>
  )
}

/** One row of a SettingsCard: label (with an optional explainer) left, control right. */
export function SettingRow({
  label,
  help,
  children,
  className = '',
}: {
  label: React.ReactNode
  help?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={`flex min-h-13 items-center justify-between gap-3 py-2 text-sm font-medium text-card-foreground ${className}`}>
      {help ? <HelpLabel help={help}>{label}</HelpLabel> : <span>{label}</span>}
      <div className="flex shrink-0 items-center gap-2 font-normal">{children}</div>
    </div>
  )
}
