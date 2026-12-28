import type { DayKind } from '../lib/leave'

/** What each trip day costs, as named in the card's day list (B-41). */
export const KIND_LABEL: Record<DayKind, string> = { leave: 'PTO', home: 'Home day', weekend: 'Weekend', holiday: 'Holiday' }

/** Day-list chip colours: the key to the focused window's calendar shading (B-51). */
export const KIND_CHIP: Record<DayKind, string> = {
  leave: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  home: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200',
  weekend: 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200',
  // `green`, not `emerald`: emerald is the remapped monochrome accent (B-57).
  holiday: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200',
}

/**
 * Calendar shade per kind for the focused window (B-51): the chip's hue, fully
 * opaque so the cell's own availability fill can't mix into it and shift the
 * hue toward another kind's (green free fill + amber read as Holiday green).
 */
export const KIND_SHADE: Record<DayKind, string> = {
  leave: 'bg-amber-300 dark:bg-amber-700',
  home: 'bg-sky-300 dark:bg-sky-700',
  weekend: 'bg-violet-300 dark:bg-violet-700',
  holiday: 'bg-green-300 dark:bg-green-700',
}

/**
 * Solid calendar tag per kind (B-58): the "PTO" tag on each day a Getaway
 * window costs PTO. White text on the kind's hue, a step darker than the shade
 * so it still stands out on Show days. Tag, chip and shade must keep the same
 * hue per kind (a test checks it), so changing a kind's colour moves all three.
 */
export const KIND_TAG: Record<DayKind, string> = {
  leave: 'bg-amber-600 text-white',
  home: 'bg-sky-600 text-white',
  weekend: 'bg-violet-600 text-white',
  holiday: 'bg-green-600 text-white',
}
