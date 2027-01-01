import { fireEvent, screen, waitFor, within } from '@testing-library/react'

/**
 * The trip cards list (B-141). Over one month (or 3 trips or fewer) that's the
 * flat "Trip options" list; otherwise the first month row with trips is opened
 * (if no row is open yet) and its "Trips in …" list is returned.
 */
/** The trip list on screen now: an open month's list, else the flat one. */
export const shownTrips = (): HTMLElement =>
  screen.queryByRole('list', { name: /^Trips in / }) ?? screen.getByRole('list', { name: 'Trip options' })

export async function tripList(opts: { timeout?: number; min?: number } = {}): Promise<HTMLElement> {
  const min = opts.min ?? 1
  const count = (b: HTMLElement) => Number(/(\d+) trips?$/.exec(b.textContent ?? '')?.[1] ?? 0)
  return waitFor(
    () => {
      const month = screen.queryByRole('region', { name: 'By month' })
      if (!month) return screen.getByRole('list', { name: 'Trip options' })
      const open = screen.queryByRole('list', { name: /^Trips in / })
      if (open) return open
      const row = within(month)
        .getAllByRole('button')
        .find((b) => b.getAttribute('aria-expanded') === 'false' && count(b) >= min)
      if (!row) throw new Error('no month row with trips')
      fireEvent.click(row)
      return screen.getByRole('list', { name: /^Trips in / })
    },
    { timeout: opts.timeout ?? 3000 },
  )
}
