// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FreePage from '../src/pages/FreePage'
import { renderMock } from './helpers/mockApp'

/** B-108: Getaway search, cards and calendar windows on the new components. */
async function openGetaway() {
  const user = userEvent.setup()
  renderMock(<FreePage />)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Plan Vacation' })).toBeTruthy(), { timeout: 3000 })
  await user.click(screen.getByRole('button', { name: 'Plan Vacation' }))
  // B-141: over several months the trips sit in month rows; open the first one.
  const month = await screen.findByRole('region', { name: 'By month' })
  const row = within(month).getAllByRole('button').find((b) => !(b as HTMLButtonElement).disabled)!
  await user.click(row)
  const list = await screen.findByRole('list', { name: /^Trips in / })
  return { user, list }
}

/** The element's own markup, minus shared shadcn parts (their old remaps are B-110's). */
function ownHtml(el: Element): string {
  const copy = el.cloneNode(true) as Element
  copy.querySelectorAll('[data-slot="toggle"], [data-slot="button"], [data-slot="select-trigger"]').forEach((n) => n.removeAttribute('class'))
  return copy.innerHTML
}

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('Getaway in the new look (B-108)', () => {
  it('draws each trip as a shadcn Card with lucide icons and no old characters or slate classes', async () => {
    const { list } = await openGetaway()
    const items = within(list).getAllByRole('listitem')
    expect(items.length).toBeGreaterThan(0)
    for (const li of items) expect(li.querySelector('[data-slot="card"]')).not.toBeNull()
    const panel = list.closest('[data-travel-planner]')!
    expect(panel.querySelector('svg[data-icon="travel-planner"]')).not.toBeNull()
    expect(panel.textContent).not.toMatch(/[▼✕]/)
    expect(ownHtml(panel)).not.toMatch(/\b(slate|emerald)-\d/)
    // A card that costs PTO shows the arrow icon, and still says the same words.
    const pto = [...list.querySelectorAll('[data-stat]')].find((s) => /PTO/.test(s.textContent!) && !/No PTO/.test(s.textContent!))
    if (pto) {
      expect(pto.querySelector('svg[data-icon="pto-down"]')).not.toBeNull()
      expect(pto.textContent).toMatch(/^ \d+ days? of PTO/)
    }
  })

  it('keeps the math pop-up on popover colours: hover opens it, a click closes it', async () => {
    const { user, list } = await openGetaway()
    const stat = list.querySelector<HTMLElement>('[data-stat]')!
    fireEvent.mouseEnter(stat)
    const tip = await screen.findByRole('tooltip')
    expect(tip.className).toContain('bg-popover')
    expect(tip.textContent).toContain('In hours')
    fireEvent.mouseLeave(stat)
    await user.click(within(list).getAllByRole('button')[0])
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('gives the planner card its rows and token colours (B-130)', async () => {
    await openGetaway()
    const panel = screen.getByRole('region', { name: 'Plan Vacation' })
    expect(within(panel).getByRole('group', { name: 'Duration' })).toBeTruthy()
    expect(within(panel).getByRole('button', { name: /^When: / })).toBeTruthy()
    expect(within(panel).getByRole('switch', { name: 'Ignore short events' })).toBeTruthy()
    expect(ownHtml(panel)).not.toMatch(/\bslate-\d/)
  })

  it('draws the Who switcher as one outlined box, the size of the Duration box (B-130)', async () => {
    await openGetaway()
    const panel = screen.getByRole('region', { name: 'Plan Vacation' })
    const who = within(panel).getByRole('tablist', { name: 'Who' })
    const duration = within(panel).getByRole('group', { name: 'Duration' })
    const when = within(panel).getByRole('button', { name: /^When: / })
    for (const c of ['h-8', 'w-40', 'border', 'shadow-xs', 'rounded-md']) {
      expect(who.classList).toContain(c)
      expect(duration.classList).toContain(c)
      // B-131: the When range button is the same box.
      expect(when.classList).toContain(c)
    }
    // The muted fill alone vanished on the dark card; the outline carries it now.
    expect(who.classList).not.toContain('bg-muted')
  })

  it('writes Together in the relationship colour, picked or not (B-130)', async () => {
    const user = userEvent.setup()
    renderMock(<FreePage />, { tokens: { 'relationship.dateMarker': '#123456' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Plan Vacation' })).toBeTruthy(), { timeout: 3000 })
    await user.click(screen.getByRole('button', { name: 'Plan Vacation' }))
    const panel = await screen.findByRole('region', { name: 'Plan Vacation' })
    const together = within(panel).getByRole('tab', { name: 'Together' })
    expect(together.style.color).toBe('rgb(18, 52, 86)')
    await user.click(together)
    await waitFor(() => expect(together.getAttribute('aria-selected')).toBe('true'))
    expect(together.style.color).toBe('rgb(18, 52, 86)')
    expect(within(panel).getByRole('tab', { name: 'Solo' }).style.color).toBe('')
  })

  it('fills the picked Who option solid and fades the other (B-130)', async () => {
    await openGetaway()
    const panel = screen.getByRole('region', { name: 'Plan Vacation' })
    for (const name of ['Solo', 'Together']) {
      const tab = within(panel).getByRole('tab', { name })
      // Active-only fill, so the unpicked tab stays quiet; the fade is lifted when picked.
      for (const c of ['data-[state=active]:bg-foreground', 'data-[state=active]:text-background', 'opacity-60', 'data-[state=active]:opacity-100']) {
        expect(tab.classList).toContain(c)
      }
    }
  })
})
