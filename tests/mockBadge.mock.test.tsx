// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'
import CornerControls from '../src/components/CornerControls'
import { initMockMode } from '../src/api/mock'
import { renderMock } from './helpers/mockApp'

const noop = () => {}

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  localStorage.clear()
})

describe('B-14 / B-89 DEMO badge', () => {
  it('reads DEMO in mock mode, on the canvas and in Settings', async () => {
    const user = userEvent.setup()
    renderMock(<App />)
    await screen.findByText(/Top picks/)
    const chip = screen.getByText('DEMO')
    expect(chip.getAttribute('title')).toMatch(/\?mock=0/)
    expect(screen.queryByText('demo data')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Settings' }))
    await screen.findAllByRole('heading', { name: 'Settings' })
    expect(screen.getByText('DEMO')).toBeTruthy()
  })

  it('stays on screen when the page scrolls: in the top bar, fixed to the top', async () => {
    renderMock(<App />)
    await screen.findByText(/Top picks/)
    const cluster = screen.getByText('DEMO').closest('[data-corner-controls]')!
    expect(cluster.className).toMatch(/\bfixed\b/)
    expect(cluster.className).toMatch(/\btop-0\b/)
    expect(cluster.className).toMatch(/\binset-x-0\b/)
    // The row it leaves behind keeps its height, so the page doesn't jump up.
    expect(cluster.parentElement!.className).toMatch(/\bh-\d/)
  })

  it('is absent with no mock flag', () => {
    render(<CornerControls onSettings={noop} settingsOpen={false} onRefresh={noop} />)
    expect(screen.queryByText('DEMO')).toBeNull()
    expect(document.querySelector('[data-demo-badge]')).toBeNull()
  })

  it('is absent with ?mock=0', () => {
    // Turn demo mode on first, then load with ?mock=0 to turn it off again.
    window.history.replaceState(null, '', '/?mock=1')
    initMockMode()
    window.history.replaceState(null, '', '/?mock=0')
    initMockMode()
    render(<CornerControls onSettings={noop} settingsOpen={false} onRefresh={noop} />)
    expect(screen.queryByText('DEMO')).toBeNull()
    expect(document.querySelector('[data-demo-badge]')).toBeNull()
  })
})
