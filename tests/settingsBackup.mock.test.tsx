// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import AccountPanel from '../src/pages/settings/AccountPanel'
import { getSettings, serializeSettings, useSettings } from '../src/store/settings'

function Panel() {
  const [settings, update] = useSettings()
  return (
    <AccountPanel settings={settings} update={update} signedIn busy={false} onSignIn={() => {}} onSignOut={() => {}} />
  )
}

afterEach(() => vi.restoreAllMocks())

describe('AccountPanel — back up & restore (B-04)', () => {
  it('shows export and import controls', () => {
    renderMock(<Panel />)
    expect(screen.getByRole('button', { name: 'Download settings' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copy to clipboard' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Import from file…' })).toBeTruthy()
    expect(screen.getByLabelText('Or paste exported settings')).toBeTruthy()
  })

  it('pasting an export and confirming replaces settings', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />, { partnerName: 'Before', theme: 'dark' })
    const exported = serializeSettings({ ...getSettings(), partnerName: 'Alex', theme: 'light' })
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    await user.click(screen.getByLabelText('Or paste exported settings'))
    await user.paste(exported)
    await user.click(screen.getByRole('button', { name: 'Import pasted settings' }))

    expect(getSettings().partnerName).toBe('Alex')
    expect(getSettings().theme).toBe('light')
    expect(screen.getByRole('status').textContent).toMatch(/imported/i)
  })

  it('cancelling the confirm leaves settings untouched', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />, { partnerName: 'Before' })
    const exported = serializeSettings({ ...getSettings(), partnerName: 'Alex' })
    vi.spyOn(window, 'confirm').mockReturnValue(false)

    await user.click(screen.getByLabelText('Or paste exported settings'))
    await user.paste(exported)
    await user.click(screen.getByRole('button', { name: 'Import pasted settings' }))

    expect(getSettings().partnerName).toBe('Before')
  })

  it('a bad paste shows an error and changes nothing', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />, { partnerName: 'Before' })
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    await user.click(screen.getByLabelText('Or paste exported settings'))
    await user.paste('{ nope')
    await user.click(screen.getByRole('button', { name: 'Import pasted settings' }))

    expect(screen.getByRole('alert').textContent).toMatch(/valid JSON/)
    expect(getSettings().partnerName).toBe('Before')
  })

  it('imports from a picked file', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />, { partnerName: 'Before' })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const json = serializeSettings({ ...getSettings(), partnerName: 'FromFile' })
    const file = new File([json], 'scheddy-settings.json', { type: 'application/json' })

    await user.upload(screen.getByLabelText('Settings file'), file)

    await vi.waitFor(() => expect(getSettings().partnerName).toBe('FromFile'))
  })
})
