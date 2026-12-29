import * as React from 'react'

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { hexToHsv, hsvToHex, parseHex, pointToHueSat, wheelPoint, type HSV } from '@/lib/colorMix'

const HUES = 'conic-gradient(from 0deg, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)'
const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

/**
 * A colour picker (B-116): a swatch button that opens a popover with a hue/
 * saturation wheel, a brightness slider and a hex field. shadcn/ui has no
 * colour picker, so this is ours, on the same tokens. Changes apply live;
 * closing the popover keeps the colour. Only touched values are re-saved, so
 * a preset colour never drifts by being opened.
 */
export function ColorWheel({
  value,
  onChange,
  label,
  className,
}: {
  /** Lowercase `#rrggbb`. */
  value: string
  onChange: (hex: string) => void
  /** Names the colour, e.g. "Evening color"; used for every control's aria-label. */
  label: string
  className?: string
}) {
  // HSV is kept here, not derived from the hex each render: at zero saturation
  // or brightness the hex forgets the hue, and the handle shouldn't jump.
  const [hsv, setHsv] = React.useState<HSV>(() => hexToHsv(value))
  const [draft, setDraft] = React.useState(value)
  React.useEffect(() => {
    setHsv((cur) => (hsvToHex(cur) === value ? cur : hexToHsv(value)))
    setDraft(value)
  }, [value])

  const emit = (next: HSV) => {
    setHsv(next)
    const hex = hsvToHex(next)
    if (hex !== value) onChange(hex)
  }

  const disc = React.useRef<HTMLDivElement>(null)
  const pickAt = (e: React.PointerEvent) => {
    const r = disc.current!.getBoundingClientRect()
    if (!r.width) return
    const x = ((e.clientX - r.left) / r.width) * 2 - 1
    const y = ((e.clientY - r.top) / r.height) * 2 - 1
    emit({ ...hsv, ...pointToHueSat(x, y) })
  }

  const bar = React.useRef<HTMLDivElement>(null)
  const slideAt = (e: React.PointerEvent) => {
    const r = bar.current!.getBoundingClientRect()
    if (!r.width) return
    emit({ ...hsv, v: clamp01((e.clientX - r.left) / r.width) })
  }

  const drag = (at: (e: React.PointerEvent) => void) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture?.(e.pointerId)
      at(e)
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) at(e)
    },
  })

  const wheelKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 15 : 5
    const sStep = e.shiftKey ? 0.15 : 0.05
    const moves: Record<string, Partial<HSV>> = {
      ArrowLeft: { h: (hsv.h - step + 360) % 360 },
      ArrowRight: { h: (hsv.h + step) % 360 },
      ArrowUp: { s: clamp01(hsv.s + sStep) },
      ArrowDown: { s: clamp01(hsv.s - sStep) },
    }
    if (!moves[e.key]) return
    e.preventDefault()
    emit({ ...hsv, ...moves[e.key] })
  }

  const barKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.15 : 0.05
    const moves: Record<string, number> = {
      ArrowLeft: hsv.v - step,
      ArrowDown: hsv.v - step,
      ArrowRight: hsv.v + step,
      ArrowUp: hsv.v + step,
      Home: 0,
      End: 1,
    }
    if (!(e.key in moves)) return
    e.preventDefault()
    emit({ ...hsv, v: clamp01(moves[e.key]) })
  }

  const pt = wheelPoint(hsv.h, hsv.s)
  const pure = hsvToHex({ ...hsv, v: 1 })

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          data-color-swatch
          className={cn(
            'h-8 w-11 shrink-0 cursor-pointer rounded-md border border-input p-0.5 shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
            className,
          )}
        >
          <span aria-hidden="true" className="block size-full rounded-[4px]" style={{ background: value }} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={8} className="w-60 space-y-3 p-3" data-color-wheel aria-label={label}>
        <div
          ref={disc}
          className="relative mx-auto size-48 touch-none rounded-full select-none"
          style={{ backgroundImage: `radial-gradient(circle closest-side, #ffffff, transparent), ${HUES}` }}
          {...drag(pickAt)}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full bg-black"
            style={{ opacity: 1 - hsv.v }}
          />
          <div
            role="slider"
            tabIndex={0}
            aria-label={`${label}: hue and saturation`}
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={Math.round(hsv.h)}
            aria-valuetext={`hue ${Math.round(hsv.h)}°, saturation ${Math.round(hsv.s * 100)}%`}
            data-wheel-handle
            onKeyDown={wheelKey}
            className="absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.5)] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            style={{ left: `${50 + pt.x * 50}%`, top: `${50 + pt.y * 50}%`, background: value }}
          />
        </div>
        <div
          ref={bar}
          className="relative h-3 touch-none rounded-full border border-input select-none"
          style={{ backgroundImage: `linear-gradient(to right, #000000, ${pure})` }}
          {...drag(slideAt)}
        >
          <div
            role="slider"
            tabIndex={0}
            aria-label={`${label}: brightness`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(hsv.v * 100)}
            data-brightness-handle
            onKeyDown={barKey}
            className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-transparent shadow-[0_0_0_1px_rgba(0,0,0,0.5)] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            style={{ left: `${hsv.v * 100}%` }}
          />
        </div>
        <Input
          aria-label={`${label}: hex`}
          value={draft}
          spellCheck={false}
          onChange={(e) => {
            setDraft(e.target.value)
            const hex = parseHex(e.target.value)
            if (hex) {
              setHsv(hexToHsv(hex))
              if (hex !== value) onChange(hex)
            }
          }}
          onBlur={() => setDraft(value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') setDraft(value)
          }}
          className="h-8 w-full font-mono text-sm"
        />
      </PopoverContent>
    </Popover>
  )
}
