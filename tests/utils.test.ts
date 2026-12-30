// B-94: shadcn/ui's `cn()` helper and its packages resolve through the `@/` alias.
import { describe, expect, it } from 'vitest'
import { cva } from 'class-variance-authority'
import { CalendarDays } from 'lucide-react'
import { cn } from '@/lib/utils'

describe('cn', () => {
  it('joins conditional class names and drops falsy ones', () => {
    expect(cn('px-2', false && 'hidden', null, undefined, { 'font-bold': true, italic: false })).toBe(
      'px-2 font-bold',
    )
  })

  it('lets the later conflicting Tailwind class win', () => {
    expect(cn('px-2 py-1 bg-ash-100', 'px-4', 'bg-primary')).toBe('py-1 px-4 bg-primary')
    // The app's own scales (B-110) merge as colours, not as text sizes.
    expect(cn('text-ash-500 text-sm', 'text-brand-600')).toBe('text-sm text-brand-600')
  })

  it('keeps non-conflicting classes from both sides', () => {
    expect(cn('text-sm text-muted-foreground', 'rounded-md')).toBe('text-sm text-muted-foreground rounded-md')
  })

  it('merges with class-variance-authority variants like a shadcn component does', () => {
    const button = cva('inline-flex rounded-md', {
      variants: { size: { sm: 'h-8 px-3', lg: 'h-10 px-6' } },
      defaultVariants: { size: 'sm' },
    })
    expect(cn(button({ size: 'lg' }), 'px-2')).toBe('inline-flex rounded-md h-10 px-2')
  })
})

describe('shadcn/ui packages', () => {
  it('lucide-react provides icon components', () => {
    expect(CalendarDays).toBeTruthy()
  })
})
