import { useMemo, useState } from 'react'
import type { WindowKey } from '../lib/availability'
import { composeShareText, dayOptions, shareIcs, type ShareItem } from '../lib/shareText'
import ActionButton from './ActionButton'
import { Button } from '@/components/ui/button'

interface Props {
  items: ShareItem[]
  now: Date
  windowOrder: WindowKey[]
  onRemove: (key: string) => void
  onClear: () => void
}

/**
 * The B-18 "times that work" composer: the basket of picked slots as removable
 * chips, the composed message, and the ways out of the app (copy, the system
 * share sheet when there is one, an .ics of tentative holds). Sits at the top
 * of the left rail whenever the basket isn't empty.
 */
export default function ShareBasket({ items, now, windowOrder, onRemove, onClear }: Props) {
  const text = useMemo(() => composeShareText(items, { now, windowOrder }), [items, now, windowOrder])
  const days = useMemo(() => dayOptions(items, { now, windowOrder }), [items, now, windowOrder])
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopyError(false)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopyError(true)
    }
  }
  const share = async () => {
    try {
      await navigator.share({ text })
    } catch {
      // User dismissed the share sheet — nothing to do.
    }
  }
  const downloadIcs = () => {
    const blob = new Blob([shareIcs(items, { now })], { type: 'text/calendar' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'times-that-work.ics'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section aria-label="Share times" className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3 dark:border-emerald-500/30 dark:bg-emerald-500/5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Times that work</h2>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onClear}
          className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
        >
          Clear
        </Button>
      </div>
      <ul className="mb-2 flex flex-wrap gap-1.5">
        {days.map(({ date, keys, label }) => (
          <li
            key={date}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 shadow-sm dark:bg-slate-800 dark:text-slate-300"
          >
            <span>{label}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => keys.forEach(onRemove)}
              aria-label={`Remove ${label}`}
              className="size-4 rounded-full text-[11px] text-slate-400 hover:bg-transparent hover:text-rose-500 dark:hover:bg-transparent"
            >
              ✕
            </Button>
          </li>
        ))}
      </ul>
      <p data-testid="share-text" className="mb-2 rounded-lg bg-white px-3 py-2 text-sm text-slate-700 select-all dark:bg-slate-800 dark:text-slate-200">
        {text}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <ActionButton variant="primary" onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </ActionButton>
        {canShare && <ActionButton onClick={share}>Share…</ActionButton>}
        <ActionButton onClick={downloadIcs} title="Tentative, non-blocking holds as a calendar file">
          .ics
        </ActionButton>
        {copyError && <span className="text-xs text-rose-600 dark:text-rose-400">Couldn't copy — select the text instead.</span>}
      </div>
    </section>
  )
}
