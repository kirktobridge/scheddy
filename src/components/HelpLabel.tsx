import { useId, useState } from 'react'

/**
 * A setting label with a hover/focus explainer (B-47 / Plan 18). The label
 * gets a dotted underline and the help cursor (arrow with a question mark);
 * hovering or focusing it (it's in the tab order) shows a small popover.
 * The popover is linked with aria-describedby, so it never leaks into the
 * accessible name of the control next to it.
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
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <span className={`relative inline-block ${className}`}>
      <span
        tabIndex={0}
        aria-describedby={id}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        className="cursor-help underline decoration-slate-400 decoration-dotted underline-offset-4 focus:outline-none focus-visible:rounded focus-visible:ring-2 focus-visible:ring-emerald-500 dark:decoration-slate-500"
      >
        {children}
      </span>
      <span
        id={id}
        role="tooltip"
        hidden={!open}
        className="absolute top-full left-0 z-50 mt-1.5 w-64 rounded-lg bg-slate-900 px-3 py-2 text-xs leading-snug font-normal tracking-normal normal-case text-slate-100 shadow-lg dark:bg-slate-700"
      >
        {help}
      </span>
    </span>
  )
}
