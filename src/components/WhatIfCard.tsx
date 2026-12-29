import type { WhatIfLine } from '../lib/whatIf'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import ActionButton from './ActionButton'
import { GOOD_TEXT } from './tones'

/** The what-if form's raw field values (B-22). */
export interface WhatIfDraft {
  title: string
  /** yyyy-MM-dd */
  date: string
  /** HH:mm */
  start: string
  /** HH:mm */
  end: string
}

interface Props {
  draft: WhatIfDraft
  onChange: (draft: WhatIfDraft) => void
  /** Selectable date range (yyyy-MM-dd): today through the horizon. */
  minDate: string
  maxDate: string
  /** The diff in words, or null while the draft is invalid. */
  lines: WhatIfLine[] | null
  /** Why the draft can't be simulated (shown in place of the lines). */
  problem?: string
  onClear: () => void
}

// B-96: shadcn Input, kept compact for the card.
const field = 'h-auto px-2 py-1 text-xs md:text-xs bg-background'

const toneClass: Record<WhatIfLine['tone'], string> = {
  loss: 'text-rose-700 dark:text-rose-300',
  gain: 'text-amber-700 dark:text-amber-300',
  ok: GOOD_TEXT,
}

/**
 * Left-rail card for the what-if preview (B-22): sketch one tentative event and
 * read what saying yes would cost. Ghost mode on the canvas mirrors it. Never
 * writes anything.
 */
export default function WhatIfCard({ draft, onChange, minDate, maxDate, lines, problem, onClear }: Props) {
  const set = (patch: Partial<WhatIfDraft>) => onChange({ ...draft, ...patch })
  return (
    <Card asChild className="block space-y-3 rounded-2xl">
    <section aria-label="What if">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">What if I say yes?</h2>
        <ActionButton variant="ghost" onClick={onClear}>
          Clear
        </ActionButton>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="text"
          aria-label="What if title"
          placeholder="Dinner with Alex"
          value={draft.title}
          onChange={(e) => set({ title: e.target.value })}
          className={`${field} w-full`}
        />
        <Input
          type="date"
          aria-label="What if date"
          min={minDate}
          max={maxDate}
          value={draft.date}
          onChange={(e) => set({ date: e.target.value })}
          className={`${field} flex-1`}
        />
        <span className="flex items-center gap-1.5">
          <Input
            type="time"
            aria-label="What if start"
            step={900}
            value={draft.start}
            onChange={(e) => set({ start: e.target.value })}
            className={field}
          />
          <span className="text-xs text-slate-400">–</span>
          <Input
            type="time"
            aria-label="What if end"
            step={900}
            value={draft.end}
            onChange={(e) => set({ end: e.target.value })}
            className={field}
          />
        </span>
      </div>

      {problem ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">{problem}</p>
      ) : lines ? (
        <ul aria-label="What it costs" className="space-y-1.5">
          {lines.map((l) => (
            <li key={l.key} className={`flex items-start gap-2 text-sm leading-snug ${toneClass[l.tone]}`}>
              <span aria-hidden className="w-4 shrink-0 text-center">
                {l.icon}
              </span>
              <span>{l.text}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="text-[11px] text-slate-400 dark:text-slate-500">
        A preview only: nothing is written to your calendar. Esc clears it.
      </p>
    </section>
    </Card>
  )
}
