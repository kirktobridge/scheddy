import { createLucideIcon } from 'lucide-react'

/**
 * Icons for the You & Partner section (B-118), drawn with Lucide's own helper
 * so they share its size and stroke and can stand in for any `LucideIcon`.
 */

/** "Planned dates": Lucide's heart, filled. "Date options" keeps the outline. */
export const FilledHeart = createLucideIcon('filled-heart', [
  [
    'path',
    {
      d: 'M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5',
      fill: 'currentColor',
      key: 'filled-heart',
    },
  ],
])

/**
 * "[partner] off work": Lucide's briefcase (Lucide has no crossed-out one) with
 * the handle trimmed to the lid so a small X fits across the body.
 */
export const BriefcaseX = createLucideIcon('briefcase-x', [
  ['path', { d: 'M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2', key: 'handle' }],
  ['rect', { width: '20', height: '14', x: '2', y: '6', rx: '2', key: 'body' }],
  ['path', { d: 'm9.5 10.5 5 5', key: 'x1' }],
  ['path', { d: 'm14.5 10.5-5 5', key: 'x2' }],
])
