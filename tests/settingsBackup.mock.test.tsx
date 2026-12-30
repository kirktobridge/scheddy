// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderMock } from './helpers/mockApp'
import AccountPanel from '../src/pages/settings/AccountPanel'
import { _setSnapshotStore, createMemorySnapshotStore, type SnapshotStore } from '../src/api/snapshotStore'
import type { MonthlyRecord } from '../src/lib/snapshots'
import { getSettings, serializeSettings, useSettings } from '../src/store/settings'

function Panel() {
  const [settings, update] = useSettings()
  return (
    <AccountPanel settings={settings} update={update} signedIn busy={false} onSignIn={() => {}} onSignOut={() => {}} />
  )
}

type User = ReturnType<typeof userEvent.setup>

/** B-96: importing asks first in an Alert Dialog; answer it and return its text. */
async function answerDialog(user: User, answer: 'Replace settings' | 'Cancel') {
  const dialog = await screen.findByRole('alertdialog', { name: 'Replace all your settings?' })
  const text = dialog.textContent ?? ''
  await user.click(within(dialog).getByRole('button', { name: answer }))
  expect(screen.queryByRole('alertdialog')).toBeNull()
  return text
}

afterEach(() => vi.restoreAllMocks())

describe('AccountPanel — back up & restore (B-04)', () => {
  it('shows export and import controls', () => {
    renderMock(<Panel />)
    expect(screen.getByRole('button', { name: 'Download settings' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copy settings' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Choose file' })).toBeTruthy()
    expect(screen.getByLabelText('From copied text')).toBeTruthy()
  })

  it('lays out Google account, Restore and Back up as the picture does (B-106)', () => {
    renderMock(<Panel />)
    const titles = [...document.querySelectorAll('[data-settings-card] h2')].map((h) => h.textContent)
    expect(titles).toEqual(['Google account', 'Restore', 'Back up'])
    expect(screen.getByText('Save a file')).toBeTruthy()
    expect(screen.getByText('Use the copied text')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy()
  })

  it('pasting an export and confirming replaces settings', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />, { partnerName: 'Before', theme: 'dark' })
    const exported = serializeSettings({ ...getSettings(), partnerName: 'Alex', theme: 'light' })

    await user.click(screen.getByLabelText('From copied text'))
    await user.paste(exported)
    await user.click(screen.getByRole('button', { name: 'Restore' }))
    // Nothing changes until the dialog is answered.
    expect(getSettings().partnerName).toBe('Before')
    await answerDialog(user, 'Replace settings')

    await vi.waitFor(() => expect(getSettings().partnerName).toBe('Alex'))
    expect(getSettings().theme).toBe('light')
    expect((await screen.findByRole('status')).textContent).toMatch(/imported/i)
  })

  it('cancelling the dialog leaves settings untouched', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />, { partnerName: 'Before' })
    const exported = serializeSettings({ ...getSettings(), partnerName: 'Alex' })

    await user.click(screen.getByLabelText('From copied text'))
    await user.paste(exported)
    await user.click(screen.getByRole('button', { name: 'Restore' }))
    await answerDialog(user, 'Cancel')

    expect(getSettings().partnerName).toBe('Before')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('a bad paste shows an error and changes nothing', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />, { partnerName: 'Before' })

    await user.click(screen.getByLabelText('From copied text'))
    await user.paste('{ nope')
    await user.click(screen.getByRole('button', { name: 'Restore' }))
    await answerDialog(user, 'Replace settings')

    expect((await screen.findByRole('alert')).textContent).toMatch(/valid JSON/)
    expect(getSettings().partnerName).toBe('Before')
  })

  it('imports from a picked file', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />, { partnerName: 'Before' })
    const json = serializeSettings({ ...getSettings(), partnerName: 'FromFile' })
    const file = new File([json], 'scheddy-settings.json', { type: 'application/json' })

    await user.upload(screen.getByLabelText('Settings file'), file)
    await answerDialog(user, 'Replace settings')

    await vi.waitFor(() => expect(getSettings().partnerName).toBe('FromFile'))
  })
})

describe('AccountPanel — metric history in the backup (B-28)', () => {
  const rec = (month: string, evenings: number): MonthlyRecord => ({
    v: 1, month, perMetric: { evenings }, labels: { evenings: 'Unbooked evenings' }, computedAt: 1, source: 'close',
  })
  let store: SnapshotStore

  beforeEach(async () => {
    store = createMemorySnapshotStore()
    await store.put('monthly', rec('2026-01', 9))
    _setSnapshotStore(store)
  })
  afterEach(() => _setSnapshotStore(null))

  async function importHistory(history: MonthlyRecord[]) {
    const user = userEvent.setup()
    renderMock(<Panel />)
    await user.click(screen.getByLabelText('From copied text'))
    await user.paste(serializeSettings(getSettings(), history))
    await user.click(screen.getByRole('button', { name: 'Restore' }))
    return answerDialog(user, 'Replace settings')
  }

  it('copies the recorded months into the export', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />)
    await user.click(screen.getByRole('button', { name: 'Copy settings' }))
    expect((await screen.findByRole('status')).textContent).toMatch(/copied to the clipboard/)
    expect(JSON.parse(await navigator.clipboard.readText()).history.monthly).toEqual([rec('2026-01', 9)])
  })

  it('adds missing months, keeps existing ones, and says so', async () => {
    const dialogText = await importHistory([rec('2026-01', 1), rec('2026-02', 2)])
    expect((await screen.findByRole('status')).textContent).toBe('Settings imported, plus 1 month of history.')
    expect(dialogText).toMatch(/history.*added.*already have are kept/)
    expect(await store.list('monthly')).toEqual([rec('2026-01', 9), rec('2026-02', 2)])
  })

  it('reports months the store failed to save', async () => {
    vi.spyOn(store, 'put').mockResolvedValue() // a refused write is dropped, not thrown
    await importHistory([rec('2026-02', 2), rec('2026-03', 3)])
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Settings imported, but 2 months of history couldn’t be saved.',
    )
  })
})
