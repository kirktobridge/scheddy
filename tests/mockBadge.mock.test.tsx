// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'
import CornerControls from '../src/components/CornerControls'
import { renderMock } from './helpers/mockApp'

const noop = () => {}

describe('B-14 demo-data badge', () => {
  it('shows in mock mode, on the canvas and in Settings', async () => {
    const user = userEvent.setup()
    renderMock(<App />)
    await screen.findByText(/Top picks/)
    const chip = screen.getByText('demo data')
    expect(chip.getAttribute('title')).toMatch(/\?mock=0/)

    await user.click(screen.getByRole('button', { name: 'Settings' }))
    await screen.findAllByRole('heading', { name: 'Settings' })
    expect(screen.getByText('demo data')).toBeTruthy()
  })

  it('is absent when mock mode is off', () => {
    render(<CornerControls onSettings={noop} settingsOpen={false} onRefresh={noop} />)
    expect(screen.queryByText('demo data')).toBeNull()
  })
})
