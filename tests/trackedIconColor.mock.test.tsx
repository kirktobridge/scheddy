// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import FreePage from '../src/pages/FreePage'
import AppearancePanel from '../src/pages/settings/AppearancePanel'
import { useSettings } from '../src/store/settings'

// B-119 / Plan 35: a tracked metric's icon takes the colour set in Appearance; unset is gray.
const GREEN = /rgb\(18, 171, 52\)|#12ab34/i
const GRAY = /rgb\(113, 113, 122\)|#71717a/i

async function showGym(overrides = {}) {
  const user = userEvent.setup()
  const { container } = renderMock(<FreePage />, overrides)
  await screen.findByText(/Top picks/)
  await user.click(screen.getByRole('tab', { name: 'Layers' }))
  const row = document.querySelector<HTMLElement>('[data-layer-row="rule:gym"]')!
  if (row.getAttribute('aria-pressed') !== 'true') await user.click(row)
  // The mock's "Morning gym" is tomorrow (Dec 18), in the viewed month.
  await waitFor(() => expect(container.querySelector('[data-day-icon="rule:gym"]')).toBeTruthy())
  return {
    day: container.querySelector('[data-day-icon="rule:gym"]')!,
    legend: row.querySelector('[data-metric-icon="dumbbell"]')!,
  }
}

describe('tracked-metric icon colour (B-119)', () => {
  it('the Gym icon on its day and in Layers uses the colour set for it', async () => {
    const { day, legend } = await showGym({ metricColors: { 'rule:gym': '#12ab34' } })
    expect(day.getAttribute('style')).toMatch(GREEN)
    expect(legend.getAttribute('style')).toMatch(GREEN)
  })

  it('unset stays gray', async () => {
    const { day, legend } = await showGym()
    expect(day.getAttribute('style')).toMatch(GRAY)
    expect(legend.getAttribute('style') ?? '').not.toMatch(GREEN)
    expect(legend.getAttribute('class')).toMatch(/text-zinc-500/)
  })
})

function Panel() {
  const [settings, update] = useSettings()
  return <AppearancePanel settings={settings} update={update} />
}

describe('Appearance metric colours (B-119)', () => {
  const section = () => screen.getByRole('heading', { name: 'Metric highlight colors' }).closest('section') ?? document.body

  it('an unset tracked metric shows gray; the free-time rows keep the default highlight', () => {
    renderMock(<Panel />)
    expect((screen.getByLabelText('Gym value') as HTMLInputElement).value.toLowerCase()).toBe('#71717a')
    expect((screen.getByLabelText('Unbooked evenings value') as HTMLInputElement).value.toLowerCase()).not.toBe('#71717a')
    expect(within(section() as HTMLElement).getByText(/Unset tracked metrics are gray\./)).toBeTruthy()
  })

  it('leaves the date rule out in relationship mode (it takes the You & Partner colour)', () => {
    renderMock(<Panel />, { relationshipMode: true })
    expect(screen.queryByLabelText('Planned dates value')).toBeNull()
    expect(screen.getByLabelText('Gym value')).toBeTruthy()
  })
})
