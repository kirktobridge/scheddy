import { useId, useState } from 'react'

/**
 * A setting label with an explainer (B-47 / Plan 18). The label gets a dotted
 * underline and the help cursor (arrow with a question mark); hovering or
 * focusing it (it's in the tab order) shows a small popover.
 *
 * B-96: it also opens on click and by keyboard (Enter or Space), and then
 * stays open until clicked again, Escape, or focus leaves, so it works without
 * a mouse. The popover is always in the DOM (hidden while closed) and linked
 * with aria-describedby, so screen readers get it and it never leaks into the
 * accessible name of the control next to it. Its colours are the shadcn
 * popover variables.
 */
export default function HelpLabel({
  children,
  help,
  className = '',
}: {
  children: React.ReactNode
  help: React.ReactNode
  className?: string
}) {
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  // Opened on purpose (click / Enter / Space); null = follow hover and focus.
  const [pinned, setPinned] = useState<boolean | null>(null)
  const open = pinned ?? (hover || focus)
  const id = useId()
  const toggle = () => setPinned(!pinned)
  return (
    <span className={`relative inline-block ${className}`}>
      <span
        tabIndex={0}
        role="button"
        aria-expanded={open}
        aria-describedby={id}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => {
          setHover(false)
          if (pinned === false) setPinned(null)
        }}
        onFocus={() => setFocus(true)}
        onBlur={() => {
          setFocus(false)
          setPinned(null)
        }}
        // Click (or tap) pins it open, the next click closes it.
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setPinned(false)
          else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            toggle()
          }
        }}
        className="cursor-help underline decoration-slate-400 decoration-dotted underline-offset-4 focus:outline-none focus-visible:rounded focus-visible:ring-2 focus-visible:ring-emerald-500 dark:decoration-slate-500"
      >
        {children}
      </span>
      <span
        id={id}
        role="tooltip"
        hidden={!open}
        className="absolute top-full left-0 z-50 mt-1.5 w-64 rounded-lg border border-border bg-popover px-3 py-2 text-xs leading-snug font-normal tracking-normal normal-case text-popover-foreground shadow-lg"
      >
        {help}
      </span>
    </span>
  )
}
