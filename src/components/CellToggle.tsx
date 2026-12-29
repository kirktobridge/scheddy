import { Toggle } from '@/components/ui/toggle'

export default function CellToggle({
  active,
  disabled,
  onToggle,
  label,
}: {
  active: boolean
  disabled?: boolean
  onToggle: () => void
  label: string
}) {
  return (
    <Toggle
      variant="outline"
      size="sm"
      pressed={active}
      onPressedChange={() => onToggle()}
      disabled={disabled}
      aria-label={label}
      className="h-6 min-w-6 w-6 px-0 font-bold text-transparent hover:text-transparent dark:text-transparent data-[state=on]:text-primary-foreground dark:data-[state=on]:text-primary-foreground disabled:opacity-40"
    >
      ✓
    </Toggle>
  )
}
