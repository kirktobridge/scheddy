// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import { pickOption, selectText } from './helpers/select'
import AppearancePanel from '../src/pages/settings/AppearancePanel'
import ActionButton from '../src/components/ActionButton'
import { applyTokenVars, getToken } from '../src/lib/designTokens'
import { resolveDateRule } from '../src/lib/relationship'
import { getSettings, useSettings } from '../src/store/settings'

// AppearancePanel is prop-driven; feed it the live store so a control change
// (which calls updateSettings) re-renders against the new state.
function Panel() {
  const [settings, update] = useSettings()
  return <AppearancePanel settings={settings} update={update} />
}

const renderPanel = () => renderMock(<Panel />)

const card = (title: string) =>
  screen.getAllByRole('heading', { name: new RegExp(`^${title}`) })[0].closest('section') as HTMLElement

/** Open a ColorWheel by its label and type a hex into it. */
async function pickColor(user: ReturnType<typeof userEvent.setup>, label: string, hex: string) {
  await user.click(screen.getByRole('button', { name: label }))
  const input = (await screen.findByLabelText(`${label}: hex`)) as HTMLInputElement
  fireEvent.change(input, { target: { value: hex } })
  await user.keyboard('{Escape}')
}

describe('Appearance page (B-107)', () => {
  it('Free time on top, then Theme, Marker colors, and Text and spacing', () => {
    renderPanel()
    const titles = Array.from(document.querySelectorAll('[data-settings-card] > h2')).map((h) => h.textContent)
    expect(titles[0]).toBe('Free time')
    expect(titles).toContain('Theme')
    expect(titles).toContain('Text and spacing')
    expect(titles.some((t) => t?.startsWith('Marker colors'))).toBe(true)
    // No sliders and no monospace font left.
    expect(document.querySelector('input[type="range"]')).toBeNull()
    expect(screen.queryByText(/Monospace/)).toBeNull()
  })

  it('Mode switches the theme', async () => {
    const user = userEvent.setup()
    renderPanel()
    const mode = within(screen.getByRole('group', { name: 'Mode' }))
    await user.click(mode.getByRole('button', { name: 'Dark' }))
    expect(getSettings().theme).toBe('dark')
    await user.click(mode.getByRole('button', { name: 'Light' }))
    expect(getSettings().theme).toBe('light')
  })

  it('Buttons and highlights sets the accent, and can be reset', async () => {
    const user = userEvent.setup()
    renderPanel()
    await pickColor(user, 'Buttons and highlights color', '#fde047')
    expect(getToken(getSettings(), 'accent.primary')).toBe('#fde047')
    await user.click(screen.getByRole('button', { name: 'Reset Buttons and highlights' }))
    expect('accent.primary' in getSettings().tokens).toBe(false)
  })

  it('the built-in accent swatch shows the colour in use: white in dark, dark grey in light', () => {
    const swatch = () =>
      (screen.getByRole('button', { name: 'Buttons and highlights color' }).querySelector('span') as HTMLElement).style.background
    const { unmount } = renderMock(<Panel />, { theme: 'dark' })
    expect(swatch()).toBe('rgb(255, 255, 255)')
    unmount()
    renderMock(<Panel />, { theme: 'light' })
    expect(swatch()).toBe('rgb(64, 64, 64)')
  })

  it('three choices each for text size, spacing and corners', async () => {
    const user = userEvent.setup()
    renderPanel()
    const pressed = (group: string) =>
      within(screen.getByRole('group', { name: group }))
        .getAllByRole('button')
        .filter((b) => b.getAttribute('aria-pressed') === 'true')
        .map((b) => b.textContent)
    // Never changed → the middle ones, and Round.
    expect(pressed('Text size')).toEqual(['Medium'])
    expect(pressed('Spacing')).toEqual(['Normal'])
    expect(pressed('Corners')).toEqual(['Round'])
    for (const [group, labels] of [
      ['Text size', ['Small', 'Medium', 'Large']],
      ['Spacing', ['Tight', 'Normal', 'Roomy']],
      ['Corners', ['Square', 'Soft', 'Round']],
    ] as const) {
      expect(within(screen.getByRole('group', { name: group })).getAllByRole('button').map((b) => b.textContent)).toEqual(labels)
    }

    await user.click(within(screen.getByRole('group', { name: 'Text size' })).getByRole('button', { name: 'Large' }))
    await user.click(within(screen.getByRole('group', { name: 'Spacing' })).getByRole('button', { name: 'Tight' }))
    await user.click(within(screen.getByRole('group', { name: 'Corners' })).getByRole('button', { name: 'Soft' }))
    expect(getSettings().tokens).toMatchObject({
      'text.base': '1.15rem',
      'spacing.base': '0.21rem',
      'radius.md': '0.1875rem',
      'radius.lg': '0.25rem',
      'radius.xl': '0.375rem',
    })
    expect(pressed('Text size')).toEqual(['Large'])

    // Back to the middle choices → no overrides.
    await user.click(within(screen.getByRole('group', { name: 'Text size' })).getByRole('button', { name: 'Medium' }))
    await user.click(within(screen.getByRole('group', { name: 'Spacing' })).getByRole('button', { name: 'Normal' }))
    await user.click(within(screen.getByRole('group', { name: 'Corners' })).getByRole('button', { name: 'Round' }))
    expect(getSettings().tokens).toEqual({})
  })

  it('a saved value between choices shows as the nearest one', () => {
    renderMock(<Panel />, { tokens: { 'text.base': '1.1rem' } })
    const large = within(screen.getByRole('group', { name: 'Text size' })).getByRole('button', { name: 'Large' })
    expect(large.getAttribute('aria-pressed')).toBe('true')
  })

  it('the font is a dropdown whose choice persists', async () => {
    const user = userEvent.setup()
    renderPanel()
    const select = screen.getByRole('combobox', { name: 'Font' })
    expect(selectText(select)).toBe('Geist')
    await pickOption(user, select, 'Verdana, Geneva, Tahoma, sans-serif')
    expect(getSettings().tokens['font.sans']).toBe('Verdana, Geneva, Tahoma, sans-serif')
    expect(selectText(select)).toBe('Verdana')
  })

  it('marker colors list the plan’s rows, then each tracked metric', () => {
    renderPanel()
    const rows = Array.from(card('Marker colors').querySelectorAll('[data-settings-card] > div > div > span')).map(
      (s) => s.textContent,
    )
    expect(rows.slice(0, 6)).toEqual([
      'Top picks',
      'Days to protect',
      `You and ${getSettings().partnerName || 'Partner'}`,
      'Unbooked evenings',
      'Free weekend days',
      'Getaway windows',
    ])
    // In relationship mode the date rule uses the You and [partner] colour (B-118), so it has no row.
    const s = getSettings()
    const dateRule = s.relationshipMode ? resolveDateRule(s.metricRules, s.dateRuleId) : undefined
    for (const r of s.metricRules) {
      if (r.id === dateRule?.id) expect(rows).not.toContain(r.name)
      else expect(rows).toContain(r.name)
    }
  })

  it('each marker color saves, resets alone, and Reset all colors clears them', async () => {
    const user = userEvent.setup()
    renderPanel()
    await pickColor(user, 'Top picks color', '#00ff00')
    await pickColor(user, 'Unbooked evenings color', '#0000ff')
    await pickColor(user, 'Getaway windows color', '#ff0000')
    expect(getSettings().metricColors).toMatchObject({ picks: '#00ff00', evenings: '#0000ff' })
    expect(getSettings().tokens['getaway.window']).toBe('#ff0000')

    await user.click(screen.getByRole('button', { name: 'Reset Top picks' }))
    expect('picks' in getSettings().metricColors).toBe(false)
    expect(getSettings().metricColors.evenings).toBe('#0000ff')

    await user.click(screen.getByRole('button', { name: 'Reset all colors' }))
    expect(getSettings().metricColors).toEqual({})
    expect('getaway.window' in getSettings().tokens).toBe(false)
  })

  it('applyTokenVars writes overrides to :root and clears them on reset', () => {
    const root = document.documentElement
    applyTokenVars({ ...getSettings(), tokens: { 'accent.primary': '#abcdef', 'radius.lg': '1rem' } })
    expect(root.style.getPropertyValue('--color-emerald-500')).toBe('#abcdef')
    expect(root.style.getPropertyValue('--radius-lg')).toBe('1rem')

    applyTokenVars({ ...getSettings(), tokens: {} })
    expect(root.style.getPropertyValue('--color-emerald-500')).toBe('')
    expect(root.style.getPropertyValue('--radius-lg')).toBe('')
  })

  it('a custom accent picks dark text when light and white when dark (B-86)', () => {
    const root = document.documentElement
    const onAccent = () => root.style.getPropertyValue('--color-emerald-950')

    applyTokenVars({ ...getSettings(), tokens: { 'accent.primary': '#fde68a' } }) // light yellow
    expect(onAccent()).toBe('#000000')
    applyTokenVars({ ...getSettings(), tokens: { 'accent.primary': '#1e3a8a' } }) // dark blue
    expect(onAccent()).toBe('#ffffff')

    // Default accent: no inline override, so each theme's stylesheet value
    // (white in light, near-black on the dark theme's white accent) applies.
    applyTokenVars({ ...getSettings(), tokens: {} })
    expect(onAccent()).toBe('')
  })

  it('primary buttons draw their text in the on-accent color', () => {
    renderMock(<ActionButton variant="primary">Book</ActionButton>)
    const cls = screen.getByRole('button', { name: 'Book' }).className
    // B-95: shadcn Button; `primary` / `primary-foreground` are bridged to
    // emerald-500 / emerald-950 (tests/shadcnBridge.test.ts).
    expect(cls).toContain('bg-primary')
    expect(cls).toContain('text-primary-foreground')
  })
})
