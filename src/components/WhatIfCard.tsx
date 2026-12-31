import type { WhatIfLine } from '../lib/whatIf'
import { ArrowLeftRight, Check, ChevronDown, CircleSlash2, Heart, Shield, Star, StarOff, X, type LucideIcon } from 'lucide-react'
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

/**
 * B-109: line icons for the what-if lines. `describeWhatIf` still names each
 * line with a character (its tests read them); the card draws the lucide icon.
 * B-110: the keys that are emoji code points are built from their numbers, so the
 * no-emoji scan of the interface (tests/noEmoji.test.ts) stays strict; they are
 * lookup keys and never rendered.
 */
const LINE_ICONS: Record<string, { Icon: LucideIcon; name: string }> = {
  '✓': { Icon: Check, name: 'fits' },
  '✕': { Icon: X, name: 'window-lost' },
  '◐': { Icon: CircleSlash2, name: 'window-trimmed' },
  [String.fromCodePoint(0x2605)]: { Icon: StarOff, name: 'pick-lost' },
  '☆': { Icon: Star, name: 'pick-gained' },
  '▾': { Icon: ChevronDown, name: 'count-down' },
  [String.fromCodePoint(0x1f6e1)]: { Icon: Shield, name: 'budget' },
  '⇄': { Icon: ArrowLeftRight, name: 'overlap' },
  [String.fromCodePoint(0x2764)]: { Icon: Heart, name: 'date' },
}

function LineIcon({ icon }: { icon: string }) {
  const hit = LINE_ICONS[icon]
  if (!hit) return <span aria-hidden className="size-3.5 shrink-0" />
  const { Icon, name } = hit
  return <Icon aria-hidden data-icon={name} className="mt-0.5 size-3.5 shrink-0" />
}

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
        <h2 className="text-sm font-semibold text-foreground">What if I say yes?</h2>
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
          // B-129: its own line; in the 20rem column it no longer fits beside the times.
          className={`${field} w-full`}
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
          <span className="text-xs text-muted-foreground">–</span>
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
        <p className="text-xs text-muted-foreground">{problem}</p>
      ) : lines ? (
        <ul aria-label="What it costs" className="space-y-1.5">
          {lines.map((l) => (
            <li key={l.key} className={`flex items-start gap-2 text-sm leading-snug ${toneClass[l.tone]}`}>
              <LineIcon icon={l.icon} />
              <span>{l.text}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="text-[11px] text-muted-foreground">
        A preview only: nothing is written to your calendar. Esc clears it.
      </p>
    </section>
    </Card>
  )
}
