import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { METRIC_ICONS, METRIC_ICON_LABELS, toMetricIcon, type MetricIconName } from '@/lib/metricIcons'
import { cn } from '@/lib/utils'
import MetricIcon from './MetricIcon'

/**
 * Pick a metric's line icon (B-97): a button showing the current icon that
 * opens a grid of the whole set. Replaces the old emoji text box.
 */
export default function MetricIconPicker({
  value,
  onChange,
  className,
}: {
  value: string
  onChange: (icon: MetricIconName) => void
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const current = toMetricIcon(value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={`Icon: ${METRIC_ICON_LABELS[current]}`}
          className={cn('shrink-0', className)}
        >
          <MetricIcon name={current} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <div role="group" aria-label="Icons" className="grid grid-cols-6 gap-1">
          {METRIC_ICONS.map((icon) => (
            <Button
              key={icon}
              type="button"
              variant={icon === current ? 'secondary' : 'ghost'}
              size="icon-sm"
              aria-label={METRIC_ICON_LABELS[icon]}
              aria-pressed={icon === current}
              title={METRIC_ICON_LABELS[icon]}
              onClick={() => {
                onChange(icon)
                setOpen(false)
              }}
            >
              <MetricIcon name={icon} />
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
