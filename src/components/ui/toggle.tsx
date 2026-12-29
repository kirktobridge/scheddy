import * as React from 'react'
import * as TogglePrimitive from '@radix-ui/react-toggle'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

/**
 * shadcn/ui Toggle (new-york), on the bridged colour variables (B-95).
 *
 * The app's filters are pills inside a card. Two rules from earlier fixes:
 * - Off still looks like a button (B-80): the `outline` variant has a visible
 *   border and a muted fill that differs from the card in both themes.
 * - On is clearly the stronger one: on is the solid primary fill with its own
 *   readable text color, off is the quiet secondary fill.
 * Off text is slate-600 / dark slate-300, not `muted-foreground`, which is
 * under 4.5:1 on the secondary fill in both themes.
 */
const toggleVariants = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-[color,box-shadow,background-color] outline-none disabled:pointer-events-none disabled:opacity-50 focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0 whitespace-nowrap",
  {
    variants: {
      variant: {
        default:
          'bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground data-[state=on]:bg-primary data-[state=on]:text-primary-foreground',
        outline:
          'border border-input bg-secondary text-slate-600 shadow-xs hover:text-foreground dark:text-slate-300 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground',
      },
      size: {
        default: 'h-9 px-2 min-w-9',
        sm: 'h-7 px-2.5 min-w-7 text-xs',
        lg: 'h-10 px-2.5 min-w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

function Toggle({
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<typeof TogglePrimitive.Root> & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive.Root data-slot="toggle" className={cn(toggleVariants({ variant, size, className }))} {...props} />
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export { Toggle, toggleVariants }
