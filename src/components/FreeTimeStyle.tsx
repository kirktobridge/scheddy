import { Toggle } from '@/components/ui/toggle'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { FREE_TINTS, freeBackground, freeShadow } from '../lib/freeFill'
import type { FreeFinish, Settings } from '../store/settings'

/** The finishes on offer, with the mockup's notes (B-99). B-100 adds Daylight. */
const FINISHES: { key: FreeFinish; label: string; note: string }[] = [
  { key: 'milky', label: 'Milky', note: 'Default. Soft and quiet' },
  { key: 'glass', label: 'Glass', note: 'Crisp, with a sheen' },
]

const HEX = /^#[0-9a-f]{6}$/i

/**
 * Free-time finish and tint choices (B-99). Shown in the quick Appearance
 * panel beside the calendar and in Settings → Appearance; both write the same
 * two settings, `freeFinish` and `freeTint`. The tint colours free time only:
 * the button accent (`accent.primary`) is a separate token.
 */
export default function FreeTimeStyle({
  settings,
  update,
}: {
  settings: Settings
  update: (patch: Partial<Settings>) => void
}) {
  const theme = settings.theme === 'dark' ? 'dark' : 'light'
  const tint = settings.freeTint
  const preset = FREE_TINTS.some((t) => t.color === tint)
  return (
    <div className="space-y-5">
      <div role="group" aria-label="Free-time finish" className="space-y-2">
        {FINISHES.map((f) => {
          const on = settings.freeFinish === f.key
          return (
            <button
              key={f.key}
              type="button"
              aria-pressed={on}
              data-finish-option={f.key}
              onClick={() => update({ freeFinish: f.key })}
              className={cn(
                'flex w-full items-center gap-4 rounded-lg border bg-card p-3 text-left transition-colors hover:bg-accent/40',
                on ? 'border-foreground ring-1 ring-foreground' : 'border-border',
              )}
            >
              <span aria-hidden="true" className="relative h-14 w-12 shrink-0 overflow-hidden rounded-md">
                <span
                  className="absolute inset-x-0 bottom-0 h-5 rounded-[5px]"
                  style={{ background: freeBackground(f.key, tint, theme), boxShadow: freeShadow(f.key, theme) }}
                />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{f.label}</span>
                <span className="block text-xs text-muted-foreground">{f.note}</span>
              </span>
            </button>
          )
        })}
      </div>

      <div>
        <h3 className="mb-2.5 text-sm font-semibold">Color tint</h3>
        <div role="group" aria-label="Color tint" className="flex flex-wrap gap-2">
          {FREE_TINTS.map((t) => {
            const on = tint === t.color
            return (
              <Toggle
                key={t.label}
                variant="outline"
                pressed={on}
                onPressedChange={() => update({ freeTint: t.color })}
                // Selection shows as an outline ring, like the mockup, not a solid fill.
                className={cn(
                  'gap-1.5 bg-card text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground dark:bg-card dark:text-foreground',
                  on ? 'border-foreground ring-1 ring-foreground' : '',
                )}
              >
                <span
                  aria-hidden="true"
                  className="size-3.5 rounded-full border border-border"
                  style={{ background: t.color || 'transparent' }}
                />
                {t.label}
              </Toggle>
            )
          })}
        </div>
        <label className="mt-3.5 flex items-center justify-between text-sm font-medium">
          <span>
            Custom color
            {tint && !preset && <span className="ml-2 font-normal text-muted-foreground">{tint}</span>}
          </span>
          <Input
            type="color"
            aria-label="Custom color"
            value={HEX.test(tint) ? tint : '#888888'}
            onChange={(e) => HEX.test(e.target.value) && update({ freeTint: e.target.value.toLowerCase() })}
            className="h-8 w-11 cursor-pointer p-0.5"
          />
        </label>
      </div>
    </div>
  )
}
