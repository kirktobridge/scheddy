// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import SettingsPage, { relationshipLabel } from '../src/pages/SettingsPage'
import { parseHash } from '../src/lib/hashRoute'

// B-104 / Plan 31: Settings menu in three groups, "You and [partner]" holds
// every relationship setting, Work and PTO is its own page.
const nav = () => screen.getByRole('navigation', { name: 'Settings' })
const groupItems = (name: string) =>
  within(within(nav()).getByRole('group', { name })).getAllByRole('button').map((b) => b.textContent)
// The frozen mobile drill-down renders too (hidden by CSS); query the desktop frame only.
const pane = () => within(screen.getByTestId('settings-frame'))
const pageTitle = () => screen.getByTestId('settings-frame').querySelector(':scope > div > h2')!.textContent

describe('Settings menu (B-104)', () => {
  it('has three groups in the planned order', () => {
    renderMock(<SettingsPage />, { relationshipMode: true, partnerName: 'Robin' })
    expect(groupItems('Your time')).toEqual(['Calendars', 'Availability', 'Work and PTO'])
    expect(groupItems('What matters to you')).toEqual(['Budgets', 'Metrics', 'You and Robin'])
    expect(groupItems('App')).toEqual(['Appearance', 'Account and backup'])
  })

  it('says "Relationship" with relationship mode off, and shows only its switch', async () => {
    const user = userEvent.setup()
    renderMock(<SettingsPage />, { relationshipMode: false })
    expect(groupItems('What matters to you')).toEqual(['Budgets', 'Metrics', 'Relationship'])
    await user.click(within(nav()).getByRole('button', { name: 'Relationship' }))
    expect(pane().getAllByRole('switch')).toHaveLength(1)
    expect(pane().queryByText('Overlap')).toBeNull()
    expect(pane().queryByText('Date picking')).toBeNull()
  })

  it('puts Overlap and Date picking on You and [partner], not on Metrics', async () => {
    const user = userEvent.setup()
    renderMock(<SettingsPage />, { relationshipMode: true, partnerName: 'Robin' })
    await user.click(within(nav()).getByRole('button', { name: 'Metrics' }))
    expect(pane().queryByRole('heading', { name: 'Overlap' })).toBeNull()
    expect(pane().queryByRole('heading', { name: 'Date picking' })).toBeNull()
    await user.click(within(nav()).getByRole('button', { name: 'You and Robin' }))
    expect(pageTitle()).toBe('You and Robin')
    for (const t of ['Relationship mode', 'Overlap', 'Book a date', 'Date picking']) {
      expect(pane().getByRole('heading', { name: t })).toBeTruthy()
    }
    expect(pane().getByRole('combobox', { name: '"Date" events come from' })).toBeTruthy()
  })

  it('moves Work location and PTO from Availability to Work and PTO', async () => {
    const user = userEvent.setup()
    renderMock(<SettingsPage />)
    await user.click(within(nav()).getByRole('button', { name: 'Availability' }))
    // B-106: the panels carry the picture's names.
    expect(pane().queryByRole('heading', { name: 'Where you work' })).toBeNull()
    expect(pane().queryByRole('heading', { name: 'PTO balance' })).toBeNull()
    await user.click(within(nav()).getByRole('button', { name: 'Work and PTO' }))
    expect(pane().getByRole('heading', { name: 'Where you work' })).toBeTruthy()
    expect(pane().getByRole('heading', { name: 'PTO balance' })).toBeTruthy()
  })

  it('opens on Calendars', () => {
    renderMock(<SettingsPage />)
    expect(pageTitle()).toBe('Calendars')
    expect(within(nav()).getByRole('button', { name: 'Calendars' }).getAttribute('aria-current')).toBe('page')
  })

  it('opens on Account and backup when not signed in yet (no demo data)', () => {
    render(<SettingsPage />)
    expect(pageTitle()).toBe('Account and backup')
  })

  it('keeps old links: relationship → You and [partner], account → Account and backup', () => {
    expect(parseHash('#/settings/relationship').tab).toBe('relationship')
    expect(parseHash('#/settings/account').tab).toBe('account')
    expect(parseHash('#/settings/work').tab).toBe('work')
    renderMock(<SettingsPage tab="relationship" onTab={() => {}} />, { relationshipMode: true, partnerName: 'Robin' })
    expect(pageTitle()).toBe('You and Robin')
  })

  it('names the relationship page from the partner name', () => {
    expect(relationshipLabel(true, 'Robin')).toBe('You and Robin')
    expect(relationshipLabel(true, '  ')).toBe('You and partner')
    expect(relationshipLabel(false, 'Robin')).toBe('Relationship')
  })

  it('puts the menu at the left edge; 24rem panels, up to three columns as they fit (B-123)', async () => {
    const user = userEvent.setup()
    renderMock(<SettingsPage />)
    const frame = screen.getByTestId('settings-frame')
    expect(frame.className).not.toMatch(/mx-auto|w-fit/)
    // The pane is the container the panel grid measures, not the window.
    expect(screen.getByTestId('settings-pane').className).toContain('@container')
    await user.click(within(nav()).getByRole('button', { name: 'Budgets' }))
    const grid = pane().getByTestId('budgets-panels')
    expect(grid.className).toContain('@min-[49.25rem]:grid-cols-[repeat(2,minmax(0,24rem))]')
    expect(grid.className).toContain('@min-[74.5rem]:grid-cols-[repeat(3,minmax(0,24rem))]')
    // The heading row spans however many columns there are.
    // The heading row spans the columns that hold cards: the demo's two
    // budgets, so Add budget doesn't float over an empty third column.
    expect(grid.firstElementChild!.className).toContain('col-span-full')
    expect(grid.firstElementChild!.className).toContain('@min-[74.5rem]:max-w-[calc(48rem+1.25rem)]')
  })
})
