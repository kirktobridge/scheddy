// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import MetricSparkline from '../src/components/MetricSparkline'
import { _setSnapshotStore, createMemorySnapshotStore } from '../src/api/snapshotStore'
import { renderMock } from './helpers/mockApp'

afterEach(() => _setSnapshotStore(null))

const defenseSection = () => screen.getByRole('heading', { name: 'Defense' }).parentElement as HTMLElement

describe('B-21 sparklines (seeded mock history)', () => {
  it('defense rows carry a monthly sparkline with a plain-words trend', async () => {
    renderMock(<FreePage />)
    await screen.findByText(/Top picks/)
    // Mock history slides evenings 16,13,12 → 11: down vs. the 3-month average.
    const row = within(defenseSection()).getByText(/^unbooked evenings?$/).closest('.rounded-xl') as HTMLElement
    const spark = await within(row).findByTestId('metric-sparkline')
    expect(within(spark).getByRole('img').getAttribute('aria-label')).toMatch(/unbooked evenings, last 12 months: .*11\./)
    expect(within(spark).getByText('down 20% vs. 3-mo avg')).toBeTruthy()
  })

  it('renders nothing until there are two recorded months', () => {
    const { container } = render(
      <MetricSparkline series={[{ month: '2026-10', value: null }, { month: '2026-11', value: 4 }]} label="x" accent="#000" />,
    )
    expect(container.innerHTML).toBe('')
  })
})

describe('B-21 Year view', () => {
  it('opens from the grey year in the month title, also from the keyboard (B-132)', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await screen.findByText(/Top picks/)
    expect(screen.queryByRole('button', { name: 'Year' })).toBeNull()
    const year = screen.getByRole('button', { name: '2026, year in review' })
    // B-133: the app's own tooltip, not the browser's title popup.
    expect(year.hasAttribute('title')).toBe(false)
    const tip = year.querySelector('[data-year-tooltip]')!
    expect(tip.getAttribute('data-label')).toBe('Year In Review')
    expect(tip.className).toMatch(/after:content-\[attr\(data-label\)\]/)
    expect(tip.getAttribute('aria-hidden')).toBe('true')
    expect(tip.className).toMatch(/\binvisible\b/)
    expect(tip.className).toMatch(/\bgroup-hover:visible\b/)
    expect(tip.className).toMatch(/\bgroup-focus-visible:visible\b/)
    expect(tip.className).toMatch(/\bbg-popover\b/)
    expect(tip.className).not.toMatch(/\bduration-|\bdelay-/)
    // The arrow is inside the button, hidden but holding its space until hover/focus.
    const arrow = year.querySelector('[data-year-arrow]')!
    expect(arrow.getAttribute('aria-hidden')).toBe('true')
    expect(arrow.getAttribute('class')).toMatch(/\bopacity-0\b/)
    expect(arrow.getAttribute('class')).toMatch(/\bgroup-hover:opacity-100\b/)
    expect(arrow.getAttribute('class')).toMatch(/\bgroup-focus-visible:opacity-100\b/)
    expect(year.className).toMatch(/\bgroup\b/)
    // The title clips nothing, so the tooltip can hang below it.
    expect(year.closest('h2')!.className).not.toMatch(/\btruncate\b|\boverflow-hidden\b/)
    expect(year.closest('h2')!.textContent).toBe('December 2026')
    expect(year.className).toMatch(/\btext-ash-500\b/)
    expect(year.className).toMatch(/\bhover:text-brand-500\b/)
    expect(year.className).toMatch(/\bfocus-visible:text-brand-500\b/)
    year.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { name: 'Year in review' })).toBeTruthy()
  })

  it('opens from the month header, shows per-metric totals, toggles a table, and closes', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />)
    await screen.findByText(/Top picks/)
    await user.click(screen.getByRole('button', { name: '2026, year in review' }))

    expect(screen.getByRole('heading', { name: 'Year in review' })).toBeTruthy()
    const evenings = screen.getByRole('article', { name: 'Unbooked evenings' })
    // Fixture evenings sum to 196; high month 21, low 11.
    expect(within(evenings).getByText('196')).toBeTruthy()
    expect(evenings.textContent).toMatch(/Most: \w{3} \d{4} \(21\) · Fewest: \w{3} \d{4} \(11\)/)
    expect(within(evenings).getAllByRole('listitem')).toHaveLength(12)
    const dates = screen.getByRole('article', { name: 'Planned dates' })
    // B-97: a line icon, not an emoji.
    expect(dates.querySelector('[data-metric-icon="heart"]')).toBeTruthy()
    expect(dates.textContent).not.toMatch(/\p{Extended_Pictographic}/u)
    // The fixture year is complete: nothing to backfill.
    expect(screen.queryByRole('button', { name: /Load past year/ })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Table' }))
    const table = screen.getByRole('table')
    expect(within(table).getByRole('rowheader', { name: 'Unbooked evenings' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: '‹ Calendar' }))
    expect(screen.queryByRole('heading', { name: 'Year in review' })).toBeNull()
    expect(screen.getByRole('button', { name: '2026, year in review' })).toBeTruthy()
  })

  it('with little history, offers "Load past year" and fills the year from events', async () => {
    const user = userEvent.setup()
    _setSnapshotStore(createMemorySnapshotStore())
    renderMock(<FreePage />)
    await screen.findByText(/Top picks/)
    await user.click(screen.getByRole('button', { name: '2026, year in review' }))
    // First use closes only last month → 11 missing.
    const load = await screen.findByRole('button', { name: /Load past year \(11 months missing\)/ })
    await user.click(load)
    await waitFor(() => expect(screen.queryByRole('button', { name: /Load past year/ })).toBeNull())
    const evenings = screen.getByRole('article', { name: 'Unbooked evenings' })
    expect(within(evenings).getAllByRole('listitem').every((li) => !/no record/.test(li.getAttribute('aria-label')!))).toBe(true)
  })
})
