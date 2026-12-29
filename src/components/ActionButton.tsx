import type { ComponentProps } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'

type Variant = 'primary' | 'accent' | 'ghost'

/**
 * The primary (accent-filled) button's classes, for the few places that style a
 * non-button element (a link, a label) like one. Same as shadcn's default
 * Button, including the visible dark-theme hover (B-85).
 */
export const PRIMARY_BUTTON = buttonVariants({ variant: 'default', size: 'xs' })

const VARIANTS = { primary: 'default', accent: 'date', ghost: 'outline' } as const

/**
 * The app's standard action button, now a shadcn/ui Button (B-95): a clear,
 * text-labelled control (no leading emoji). `variant` picks the emphasis —
 * primary (confirm), accent (date/pink), ghost (secondary/cancel).
 */
export default function ActionButton({
  variant = 'ghost',
  ...props
}: { variant?: Variant } & ComponentProps<'button'>) {
  return <Button variant={VARIANTS[variant]} size="xs" {...props} />
}
