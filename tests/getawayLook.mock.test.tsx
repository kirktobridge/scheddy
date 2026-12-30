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
  await waitFor(() => expect(screen.getByText('When are we free?')).toBeTruthy(), { timeout: 3000 })
  await user.click(screen.getByRole('button', { name: /Getaway/ }))
  const list = await screen.findByRole('list', { name: 'Getaway options' })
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
    const panel = list.parentElement!.closest('.space-y-3')!
    expect(panel.querySelector('svg[data-icon="getaway"]')).not.toBeNull()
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

  it('gives the search row icons and token colours', async () => {
    await openGetaway()
    const ignore = screen.getByRole('button', { name: /Ignore short events/ })
    expect(ignore.querySelector('svg')).not.toBeNull()
    const row = ignore.parentElement!
    expect(ownHtml(row)).not.toMatch(/\bslate-\d/)
    expect(screen.getByLabelText('Search ahead')).toBeTruthy()
  })
})
