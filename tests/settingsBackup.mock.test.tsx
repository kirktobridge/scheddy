// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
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
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    await user.click(screen.getByLabelText('Or paste exported settings'))
    await user.paste(serializeSettings(getSettings(), history))
    await user.click(screen.getByRole('button', { name: 'Import pasted settings' }))
    return confirm
  }

  it('copies the recorded months into the export', async () => {
    const user = userEvent.setup()
    renderMock(<Panel />)
    await user.click(screen.getByRole('button', { name: 'Copy to clipboard' }))
    await screen.findByText(/copied/i)
    expect(JSON.parse(await navigator.clipboard.readText()).history.monthly).toEqual([rec('2026-01', 9)])
  })

  it('adds missing months, keeps existing ones, and says so', async () => {
    const confirm = await importHistory([rec('2026-01', 1), rec('2026-02', 2)])
    expect((await screen.findByRole('status')).textContent).toBe('Settings imported, plus 1 month of history.')
    expect(confirm.mock.calls[0][0]).toMatch(/history.*added.*already have are kept/)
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
