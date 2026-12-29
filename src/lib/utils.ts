import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * shadcn/ui's class helper: joins conditional class names (clsx), then lets
 * the last conflicting Tailwind class win (tailwind-merge), so a component's
 * `className` prop can override its defaults.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
