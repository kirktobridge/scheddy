import type * as React from 'react'
import { Toaster as Sonner, type ToasterProps } from 'sonner'

/**
 * shadcn/ui Sonner (B-96): booked, held and protected messages, bottom right,
 * each with a close button. Colours come from the bridged popover variables,
 * so both themes follow on their own. Errors stay until closed (lib/notify.ts).
 */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      className="toaster group"
      position="bottom-right"
      closeButton
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
