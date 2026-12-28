/**
 * Where to put a hover card anchored to a calendar cell so it stays on screen
 * (B-66). Pure: takes the cell's rect, the card's measured size and the
 * viewport size, returns the card's top-left corner in viewport pixels.
 *
 * - Prefers below the cell, centred on it.
 * - Flips above when below would pass the bottom edge and above fits.
 * - When neither side fits, uses the roomier side and shifts the card so it
 *   stays inside the viewport (top edge wins if the card is taller than it).
 * - Horizontally, shifts left (or right) so it never runs past either edge.
 */
export interface Anchor {
  top: number
  bottom: number
  left: number
  width: number
}

export interface Size {
  width: number
  height: number
}

export interface Placement {
  top: number
  left: number
  above: boolean
}

export function placePopover(anchor: Anchor, card: Size, view: Size, gap = 8, margin = 8): Placement {
  const belowTop = anchor.bottom + gap
  const aboveTop = anchor.top - gap - card.height
  const fitsBelow = belowTop + card.height <= view.height - margin
  const fitsAbove = aboveTop >= margin
  const roomBelow = view.height - anchor.bottom
  const roomAbove = anchor.top
  const above = !fitsBelow && (fitsAbove || roomAbove > roomBelow)
  const rawTop = above ? aboveTop : belowTop
  const top = clamp(rawTop, margin, view.height - margin - card.height)

  const rawLeft = anchor.left + anchor.width / 2 - card.width / 2
  const left = clamp(rawLeft, margin, view.width - margin - card.width)
  return { top, left, above }
}

/** Clamp to [lo, hi]; when the range is empty (card larger than the viewport) lo wins. */
function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(v, hi))
}
