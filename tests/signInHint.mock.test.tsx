// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import AccountPanel from '../src/pages/settings/AccountPanel'
import { useSettings } from '../src/store/settings'

function Panel({ signedIn = false }: { signedIn?: boolean }) {
  const [settings, update] = useSettings()
  return (
    <AccountPanel
      settings={settings}
      update={update}
      signedIn={signedIn}
      busy={false}
      onSignIn={() => {}}
      onSignOut={() => {}}
    />
  )
}

const signIn = () => screen.getByRole('button', { name: 'Sign in with Google' }) as HTMLButtonElement

describe('AccountPanel — sign-in needs a client ID (B-39)', () => {
  it('explains the greyed-out button when no client ID is set', () => {
    renderMock(<Panel />, { clientId: '' })
    expect(signIn().disabled).toBe(true)
    expect(signIn().getAttribute('aria-describedby')).toBe('signin-needs-client-id')
    expect(document.getElementById('signin-needs-client-id')?.textContent).toMatch(/Client ID above/)
  })

  it('drops the hint and enables the button once a client ID is entered', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />, { clientId: '' })
    await user.type(screen.getByLabelText('OAuth client ID'), 'abc.apps.googleusercontent.com')
    expect(signIn().disabled).toBe(false)
    expect(signIn().hasAttribute('aria-describedby')).toBe(false)
    expect(screen.queryByText(/Client ID above/)).toBeNull()
  })

  it('shows no hint when signed in', () => {
    renderMock(<Panel signedIn />, { clientId: '' })
    expect(screen.queryByText(/Client ID above/)).toBeNull()
  })
})
