import { Children, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'

/** Radix Select reserves "" for "nothing picked", so an empty option value is carried as this. */
const EMPTY = '__empty__'
const enc = (v: string) => (v === '' ? EMPTY : v)
const dec = (v: string) => (v === EMPTY ? '' : v)

type OptionProps = { value?: string | number; children?: ReactNode; style?: CSSProperties; disabled?: boolean }

/**
 * A shadcn Select written like a native `<select>` (B-96): its children are plain
 * `<option value>` elements, so call sites keep their option lists. The trigger is a
 * `combobox` with `data-value` set to the picked value, for tests.
 */
export function SelectField({
  value,
  onValueChange,
  children,
  className,
  style,
  size = 'sm',
  'aria-label': ariaLabel,
  'data-state': dataState,
}: {
  value: string | number
  onValueChange: (value: string) => void
  children: ReactNode
  className?: string
  style?: CSSProperties
  size?: 'sm' | 'default'
  'aria-label'?: string
  'data-state'?: string
}) {
  const options: OptionProps[] = []
  Children.forEach(children, (child) => {
    if (isValidElement(child) && child.type === 'option') options.push((child as ReactElement<OptionProps>).props)
  })
  const current = String(value)
  return (
    <Select value={enc(current)} onValueChange={(v) => onValueChange(dec(v))}>
      <SelectTrigger
        size={size}
        aria-label={ariaLabel}
        data-value={current}
        data-state={dataState}
        style={style}
        className={cn('h-auto min-w-0 text-left', className)}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => {
          const v = String(o.value ?? '')
          return (
            <SelectItem key={v} value={enc(v)} data-value={v} style={o.style} disabled={o.disabled}>
              {o.children}
            </SelectItem>
          )
        })}
      </SelectContent>
    </Select>
  )
}
