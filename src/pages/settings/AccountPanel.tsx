import { createContext, useContext, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { getSnapshotStore } from '../../api/snapshotStore'
import { newMonthlyRecords } from '../../lib/snapshots'
import { exportSettings, importSettings, type Settings } from '../../store/settings'
import { SettingRow, SettingsCard } from './SettingsCard'
import { PANEL_GRID, type Update } from './shared'

export default function AccountPanel({
  settings,
  update,
  signedIn,
  busy,
  onSignIn,
  onSignOut,
}: {
  settings: Settings
  update: Update
  signedIn: boolean
  busy: boolean
  onSignIn: () => void
  onSignOut: () => void
}) {
  // B-106: the picture's two columns: Google account and Restore left, Back up right.
  return (
    <BackupState>
      <div className={PANEL_GRID}>
        <div className="space-y-5">
          <SettingsCard title="Google account" description="You need this to see your own calendars">
            <SettingRow
              label={<label htmlFor="oauth-client-id">OAuth client ID</label>}
              help="From the Google Cloud Console, under APIs & Services → Credentials (type: Web application). It stays on this device."
            >
              <Input
                id="oauth-client-id"
                type="text"
                value={settings.clientId}
                onChange={(e) => update({ clientId: e.target.value.trim() })}
                placeholder="xxxxx.apps.googleusercontent.com"
                className="w-52"
              />
            </SettingRow>
            {signedIn ? (
              <SettingRow label="Signed in">
                <Button variant="outline" onClick={onSignOut}>
                  Sign out
                </Button>
              </SettingRow>
            ) : (
              <SettingRow label="Not signed in">
                <Button
                  variant="outline"
                  onClick={onSignIn}
                  disabled={busy || !settings.clientId}
                  aria-describedby={settings.clientId ? undefined : 'signin-needs-client-id'}
                >
                  {busy ? 'Signing in…' : 'Sign in with Google'}
                </Button>
              </SettingRow>
            )}
            {/* B-39: say why the button is greyed out instead of leaving it a mystery. */}
            {!signedIn && !settings.clientId && (
              <p id="signin-needs-client-id" className="py-2 text-sm text-muted-foreground">
                Paste your OAuth Client ID above to turn on sign-in. You create one in the Google
                Cloud Console under APIs &amp; Services → Credentials (type: Web application).
              </p>
            )}
          </SettingsCard>
          <RestoreCard />
        </div>
        <BackupCard />
      </div>
    </BackupState>
  )
}

const monthCount = (n: number) => `${n} month${n === 1 ? '' : 's'}`

type Note = { kind: 'ok' | 'error'; text: string } | null

/** The one note the Back up and Restore cards share, shown under whichever card acted last. */
const NoteContext = createContext<{ note: Note; setNote: (n: Note) => void; from: 'backup' | 'restore'; setFrom: (f: 'backup' | 'restore') => void }>({
  note: null,
  setNote: () => {},
  from: 'backup',
  setFrom: () => {},
})

function BackupState({ children }: { children: React.ReactNode }) {
  const [note, setNote] = useState<Note>(null)
  const [from, setFrom] = useState<'backup' | 'restore'>('backup')
  return <NoteContext.Provider value={{ note, setNote, from, setFrom }}>{children}</NoteContext.Provider>
}

function NoteLine({ card }: { card: 'backup' | 'restore' }) {
  const { note, from } = useContext(NoteContext)
  if (!note || from !== card) return null
  return (
    <p
      role={note.kind === 'error' ? 'alert' : 'status'}
      className={`py-2 text-sm ${note.kind === 'error' ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}
    >
      {note.text}
    </p>
  )
}

/**
 * Settings export (B-04): every preference and the monthly metric history as
 * one JSON file, downloaded or copied. Sign-in is per device and never travels.
 */
function BackupCard() {
  const ctx = useContext(NoteContext)
  const setNote = (n: Note) => {
    ctx.setFrom('backup')
    ctx.setNote(n)
  }

  // Settings plus the monthly metric history (B-28); history is best-effort.
  const exportJson = async () =>
    exportSettings(await getSnapshotStore().list('monthly').catch(() => []))

  const download = async () => {
    const json = await exportJson()
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'scheddy-settings.json'
    a.click()
    URL.revokeObjectURL(url)
    setNote({ kind: 'ok', text: 'Downloaded scheddy-settings.json.' })
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(await exportJson())
      setNote({ kind: 'ok', text: 'Settings copied to the clipboard.' })
    } catch {
      setNote({ kind: 'error', text: 'Couldn’t copy. Use Download instead.' })
    }
  }

  return (
    <SettingsCard
      title="Back up"
      description="Every preference and your monthly history, but not your sign-in"
    >
      <SettingRow label="Save a file">
        <Button variant="outline" onClick={() => void download()} aria-label="Download settings">
          Download
        </Button>
      </SettingRow>
      <SettingRow label="Copy as text">
        <Button variant="outline" onClick={copy} aria-label="Copy settings">
          Copy
        </Button>
      </SettingRow>
      <NoteLine card="backup" />
    </SettingsCard>
  )
}

/**
 * Settings import (B-04): a file or pasted text replaces all settings after a
 * confirm (B-96); history in the file is added to what's kept.
 */
function RestoreCard() {
  const [pasted, setPasted] = useState('')
  const ctx = useContext(NoteContext)
  const setNote = (n: Note) => {
    ctx.setFrom('restore')
    ctx.setNote(n)
  }
  const fileRef = useRef<HTMLInputElement>(null)

  // B-96: importing asks first, in an Alert Dialog. Cancel → nothing changes.
  const [pending, setPending] = useState<string | null>(null)
  const apply = (json: string) => setPending(json)

  const doImport = async (json: string) => {
    const result = importSettings(json)
    if (result.ok) {
      setPasted('')
      const store = getSnapshotStore()
      const added = newMonthlyRecords(await store.list('monthly'), result.history)
      for (const r of added) await store.put('monthly', r)
      // The store drops failed writes silently, so read back what was really kept.
      const months = new Set(added.map((r) => r.month))
      const saved = added.length ? (await store.list('monthly')).filter((r) => months.has(r.month)).length : 0
      const failed = months.size - saved
      if (failed) {
        setNote({ kind: 'error', text: `Settings imported, but ${monthCount(failed)} of history couldn’t be saved.` })
      } else {
        setNote({
          kind: 'ok',
          text: saved ? `Settings imported, plus ${monthCount(saved)} of history.` : 'Settings imported.',
        })
      }
    } else {
      setNote({ kind: 'error', text: result.error })
    }
  }

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // let the same file be picked again
    if (file) apply(await file.text())
  }

  return (
    <SettingsCard title="Restore" description="Replaces your current settings">
      <SettingRow label="From a file">
        <Button variant="outline" onClick={() => fileRef.current?.click()}>
          Choose file
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          onChange={onFile}
          aria-label="Settings file"
          className="hidden"
        />
      </SettingRow>
      <SettingRow label={<label htmlFor="restore-pasted">From copied text</label>}>
        <Input
          id="restore-pasted"
          type="text"
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          className="w-52 font-mono text-xs md:text-xs"
        />
      </SettingRow>
      <SettingRow label="Use the copied text">
        <Button variant="outline" onClick={() => apply(pasted)} disabled={!pasted.trim()}>
          Restore
        </Button>
      </SettingRow>
      <AlertDialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace all your settings?</AlertDialogTitle>
            <AlertDialogDescription>
              The imported settings replace your current ones. Any metric history in the file is
              added to yours; months you already have are kept. Calendars from a different Google
              account won’t show events until you pick yours.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const json = pending
                setPending(null)
                if (json !== null) void doImport(json)
              }}
            >
              Replace settings
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <NoteLine card="restore" />
    </SettingsCard>
  )
}
