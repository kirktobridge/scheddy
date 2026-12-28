import type { DayKind } from '../lib/leave'

/** What each trip day costs, as named in the card's day list (B-41). */
export const KIND_LABEL: Record<DayKind, string> = { leave: 'Leave', home: 'Home day', weekend: 'Weekend', holiday: 'Holiday' }

/** Day-list chip colours: the key to the focused window's calendar shading (B-51). */
export const KIND_CHIP: Record<DayKind, string> = {
  leave: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  home: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200',
  weekend: 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200',
  holiday: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
}

/**
 * Calendar shade per kind for the focused window (B-51): the chip's hue, solid
 * enough to read at a glance over the availability fill, deeper in dark theme.
 */
export const KIND_SHADE: Record<DayKind, string> = {
  leave: 'bg-amber-300/75 dark:bg-amber-600/75',
  home: 'bg-sky-300/75 dark:bg-sky-600/75',
  weekend: 'bg-violet-300/75 dark:bg-violet-600/75',
  holiday: 'bg-emerald-300/75 dark:bg-emerald-600/75',
}
