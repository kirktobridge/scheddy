import { useRef, useState } from 'react'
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
import Section from '../../components/Section'
import { getSnapshotStore } from '../../api/snapshotStore'
import { newMonthlyRecords } from '../../lib/snapshots'
import { exportSettings, importSettings, type Settings } from '../../store/settings'
import { INPUT, type Update } from './shared'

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
  return (
    <>
      <Section title="Google account" className="max-w-xl">
        <label className="block text-sm text-slate-600 dark:text-slate-400">
          OAuth Client ID
          <Input
            type="text"
            value={settings.clientId}
            onChange={(e) => update({ clientId: e.target.value.trim() })}
            placeholder="xxxxx.apps.googleusercontent.com"
            className="mt-1"
          />
        </label>
        {signedIn ? (
          <Button variant="secondary" onClick={onSignOut} className="w-full">
            Sign out
          </Button>
        ) : (
          <>
            <Button
              onClick={onSignIn}
              disabled={busy || !settings.clientId}
              aria-describedby={settings.clientId ? undefined : 'signin-needs-client-id'}
              className="w-full"
            >
              {busy ? 'Signing in…' : 'Sign in with Google'}
            </Button>
            {/* B-39: say why the button is greyed out instead of leaving it a mystery. */}
            {!settings.clientId && (
              <p id="signin-needs-client-id" className="text-sm text-slate-600 dark:text-slate-400">
                Paste your OAuth Client ID above to turn on sign-in. You create one in the Google
                Cloud Console under APIs &amp; Services → Credentials (type: Web application).
              </p>
            )}
          </>
        )}
      </Section>
      <BackupSection />
    </>
  )
}

const monthCount = (n: number) => `${n} month${n === 1 ? '' : 's'}`

type Note = { kind: 'ok' | 'error'; text: string } | null

/**
 * Settings export/import (B-04): move every preference to another device or
 * browser as one JSON file. Export downloads or copies it; import takes a file
 * or pasted text and replaces all settings after a confirm. Sign-in is per device
 * and never travels in the file.
 */
function BackupSection() {
  const [pasted, setPasted] = useState('')
  const [note, setNote] = useState<Note>(null)
  const fileRef = useRef<HTMLInputElement>(null)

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
    <Section title="Back up & restore" className="max-w-xl">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Move your settings to another device or browser. The file holds every preference and
        your monthly metric history (counts only), but not your sign-in, so you’ll sign in with
        Google again there.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => void download()}>
          Download settings
        </Button>
        <Button variant="secondary" onClick={copy}>
          Copy to clipboard
        </Button>
        <Button variant="secondary" onClick={() => fileRef.current?.click()}>
          Import from file…
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          onChange={onFile}
          aria-label="Settings file"
          className="hidden"
        />
      </div>
      <label className="block text-sm text-slate-600 dark:text-slate-400">
        Or paste exported settings
        <textarea
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          rows={3}
          spellCheck={false}
          className={`mt-1 w-full px-3 py-2 font-mono text-xs ${INPUT}`}
        />
      </label>
      <Button onClick={() => apply(pasted)} disabled={!pasted.trim()} className="w-full">
        Import pasted settings
      </Button>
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
      {note && (
        <p
          role={note.kind === 'error' ? 'alert' : 'status'}
          className={`text-sm ${note.kind === 'error' ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}
        >
          {note.text}
        </p>
      )}
    </Section>
  )
}
