import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

/**
 * Helpers for the shadcn Select (`SelectField`, B-96), which replaced native
 * `<select>`s. The trigger is a `combobox` button carrying `data-value`; the options
 * live in a portal while it is open, each with `data-value` too.
 */

/** The picked value of a SelectField trigger. */
export const selectValue = (trigger: HTMLElement) => trigger.getAttribute('data-value')

/** The text shown on the trigger (the picked option's label). */
export const selectText = (trigger: HTMLElement) => trigger.textContent?.trim() ?? ''

async function open(user: UserEvent, trigger: HTMLElement) {
  await user.click(trigger)
  return screen.findByRole('listbox')
}

/** Open the Select and pick the option whose value is `value`. */
export async function pickOption(user: UserEvent, trigger: HTMLElement, value: string) {
  const list = await open(user, trigger)
  const opt = options(list).find((o) => o.getAttribute('data-value') === value)
  if (!opt) throw new Error(`No option with value ${JSON.stringify(value)}`)
  await user.click(opt)
}

const options = (list: HTMLElement) => Array.from(list.querySelectorAll<HTMLElement>('[role="option"]'))

/**
 * Open the Select, read its option labels, and close it again by re-picking the
 * current option (Escape would also reach the page's own Escape handling).
 */
export async function optionTexts(user: UserEvent, trigger: HTMLElement) {
  const list = await open(user, trigger)
  const opts = options(list)
  const texts = opts.map((o) => o.textContent ?? '')
  const current = opts.find((o) => o.getAttribute('aria-selected') === 'true') ?? opts[0]
  await user.click(current)
  return texts
}
