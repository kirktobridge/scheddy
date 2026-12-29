/**
 * B-87: "Green for good news, grey for everything else." Text that means
 * "fine" ("No PTO", a balance that holds, what-if "fits", a booking that went
 * through) is green in both themes. It must be `green-*`, never `emerald-*`:
 * emerald is the monochrome accent, remapped to greys (B-57, src/index.css).
 * Warnings stay amber and rose.
 */

/** Good-news text on a card (white / dark slate-800) or the page. */
export const GOOD_TEXT = 'text-green-700 dark:text-green-400'

/** Good-news banner ("Booked …", "Held …"): light green fill, darker text. */
export const GOOD_BANNER = 'bg-green-50 text-green-800 dark:bg-green-500/15 dark:text-green-300'

/** A failed booking/hold reuses the banner spot; it is a warning, not good news. */
export const WARN_BANNER = 'bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300'
