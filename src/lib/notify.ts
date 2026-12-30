import { format } from 'date-fns'
import { toast } from 'sonner'

/**
 * Booked, held and protected messages (B-96), shown by the Sonner `Toaster`
 * bottom right. Good news fades on its own; an error stays until it's closed.
 */

/** "Morning", "Afternoon" or "Evening" for a start time, as in "Evening held". */
export function partOfDay(start: Date): 'Morning' | 'Afternoon' | 'Evening' {
  const h = start.getHours()
  return h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening'
}

/** "Mon 12/21, 6:00–9:00 PM" (or "11:00 AM–1:00 PM" across noon). */
export function spanLabel(start: Date, end: Date): string {
  const samePeriod = format(start, 'a') === format(end, 'a')
  return `${format(start, 'EEE M/d')}, ${format(start, samePeriod ? 'h:mm' : 'h:mm a')}–${format(end, 'h:mm a')}`
}

/** The title and detail line of the message after holding or booking a stretch. */
export function heldMessage(kind: 'held' | 'booked', title: string, start: Date, end: Date) {
  return {
    title: kind === 'held' ? `${partOfDay(start)} held` : `${partOfDay(start)} booked`,
    description: `"${title}" · ${spanLabel(start, end)}`,
  }
}

export function notifyDone(title: string, description?: string) {
  toast.success(title, { description })
}

/** A change with an Undo button (B-122: a calendar placed in the grid). */
export function notifyUndo(title: string, onUndo: () => void) {
  toast(title, { action: { label: 'Undo', onClick: onUndo } })
}

export function notifyError(message: string) {
  toast.error(message, { duration: Infinity })
}
