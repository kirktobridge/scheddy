// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import { pickOption, selectText } from './helpers/select'
import AppearancePanel from '../src/pages/settings/AppearancePanel'
import ActionButton from '../src/components/ActionButton'
import { applyTokenVars, getToken } from '../src/lib/designTokens'
import { getSettings, useSettings } from '../src/store/settings'

// AppearancePanel is prop-driven; feed it the live store so a control change
// (which calls updateSettings) re-renders against the new state.
function Panel() {
  const [settings, update] = useSettings()
  return <AppearancePanel settings={settings} update={update} />
}

const renderPanel = () => renderMock(<Panel />)

describe('AppearancePanel — design tokens', () => {
  it('groups controls by category', () => {
    renderPanel()
    for (const title of ['Accent', 'Typography', 'Spacing', 'Corner radius']) {
      expect(screen.getByRole('heading', { name: title })).toBeTruthy()
    }
  })

  it('persists a color edit to settings.tokens', async () => {
    const user = userEvent.setup()
    renderPanel()
    const field = screen.getByLabelText('Primary accent value') as HTMLInputElement
    await user.clear(field)
    await user.type(field, '#ff0000')
    await user.tab() // blur commits
    expect(getSettings().tokens['accent.primary']).toBe('#ff0000')
    expect(getToken(getSettings(), 'accent.primary')).toBe('#ff0000')
  })

  it('persists a length-slider edit with its unit', async () => {
    renderPanel()
    const slider = screen.getByLabelText('Spacing unit value') as HTMLInputElement
    // jsdom doesn't drive range drag; fire the change through React's tracker.
    fireEvent.change(slider, { target: { value: '0.3' } })
    expect(getSettings().tokens['spacing.base']).toBe('0.3rem')
  })

  it('fonts are dropdowns whose choice persists', async () => {
    const user = userEvent.setup()
    renderPanel()
    const select = screen.getByRole('combobox', { name: 'UI font value' })
    await pickOption(user, select, 'Verdana, Geneva, Tahoma, sans-serif')
    expect(getSettings().tokens['font.sans']).toBe('Verdana, Geneva, Tahoma, sans-serif')
    expect(selectText(select)).toBe('Verdana')
  })

  it('Reset all clears every override', async () => {
    const user = userEvent.setup()
    renderPanel()
    const field = screen.getByLabelText('Primary accent value') as HTMLInputElement
    await user.clear(field)
    await user.type(field, '#123456')
    await user.tab()
    expect(Object.keys(getSettings().tokens).length).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: 'Reset all' }))
    expect(getSettings().tokens).toEqual({})
  })

  it('hosts per-metric highlight colors (moved from the Metrics panel in B-25)', async () => {
    const user = userEvent.setup()
    renderPanel()
    expect(screen.getByRole('heading', { name: 'Metric highlight colors' })).toBeTruthy()
    const field = screen.getByLabelText('Unbooked evenings value') as HTMLInputElement
    await user.clear(field)
    await user.type(field, '#00ff00')
    await user.tab() // blur commits
    expect(getSettings().metricColors['evenings']).toBe('#00ff00')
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
