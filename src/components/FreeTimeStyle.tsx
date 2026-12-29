import { Toggle } from '@/components/ui/toggle'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  DAYLIGHT_PRESETS,
  DEFAULT_DAYLIGHT,
  FREE_TINTS,
  freeBackground,
  freeShadow,
  skyFrost,
  skyGradient,
  skySlice,
  type SkyStops,
} from '../lib/freeFill'
import type { FreeFinish, Settings } from '../store/settings'

/** The finishes on offer, with the mockup's notes (B-99, B-100). */
const FINISHES: { key: FreeFinish; label: string; note: string }[] = [
  { key: 'milky', label: 'Milky', note: 'Default. Soft and quiet' },
  { key: 'glass', label: 'Glass', note: 'Crisp, with a sheen' },
  { key: 'daylight', label: 'Daylight', note: 'Sky colors, busy time frosted over' },
]

const STOP_LABELS = ['Morning', 'Midday', 'Afternoon', 'Evening'] as const

/** The preview's day: busy until 5pm, free 5–10pm (as in the mockup). */
const PREVIEW_FREE = { start: 9 / 14, end: 1 }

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
  const daylight = settings.freeFinish === 'daylight'
  // Only this theme's sky changes here; the other theme keeps its own (B-100).
  const sky = settings.daylightStops[theme]
  const setSky = (stops: SkyStops) => update({ daylightStops: { ...settings.daylightStops, [theme]: stops } })
  const slice = skySlice(PREVIEW_FREE.start, PREVIEW_FREE.end)
  // backgroundImage, not the `background` shorthand: the Daylight swatch also
  // sets size/position longhands, and React warns when the two are mixed.
  const swatch = (key: FreeFinish) =>
    key === 'daylight'
      ? {
          backgroundImage: skyGradient(sky, theme),
          backgroundSize: slice.size,
          backgroundPosition: slice.position,
          backgroundRepeat: 'no-repeat',
        }
      : { backgroundImage: freeBackground(key, tint, theme), boxShadow: freeShadow(key, theme) }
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
              <span
                aria-hidden="true"
                className="relative h-14 w-12 shrink-0 overflow-hidden rounded-md"
                style={f.key === 'daylight' ? { background: skyFrost(sky) } : undefined}
              >
                <span
                  className={cn('absolute inset-x-0 bottom-0 h-5', f.key === 'daylight' ? '' : 'rounded-[5px]')}
                  style={swatch(f.key)}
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

      {daylight ? (
        <div data-daylight-gradient>
          <h3 className="mb-2.5 text-sm font-semibold">Gradient</h3>
          <div role="group" aria-label="Gradient presets" className="grid grid-cols-3 gap-2">
            {DAYLIGHT_PRESETS.map((p) => {
              const on = p.stops[theme].join() === sky.join()
              return (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSky(p.stops[theme])}
                  className={cn(
                    'flex flex-col items-stretch gap-1.5 rounded-lg border bg-card p-1.5 text-xs font-medium',
                    on ? 'border-foreground ring-1 ring-foreground' : 'border-border',
                  )}
                >
                  <span aria-hidden="true" className="h-5 rounded" style={{ background: skyGradient(p.stops[theme], theme, 90) }} />
                  {p.label}
                </button>
              )
            })}
          </div>
          <div className="mt-3.5 space-y-2">
            {STOP_LABELS.map((label, i) => (
              <label key={label} className="flex items-center justify-between text-sm font-medium">
                <span>
                  {label}
                  <span className="ml-2 font-normal text-muted-foreground">{sky[i]}</span>
                </span>
                <Input
                  type="color"
                  aria-label={`${label} color`}
                  value={sky[i]}
                  onChange={(e) =>
                    HEX.test(e.target.value) &&
                    setSky(sky.map((c, j) => (j === i ? e.target.value.toLowerCase() : c)) as SkyStops)
                  }
                  className="h-8 w-11 cursor-pointer p-0.5"
                />
              </label>
            ))}
          </div>
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setSky(DEFAULT_DAYLIGHT[theme])}>
            Reset
          </Button>
        </div>
      ) : (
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
      )}
    </div>
  )
}
