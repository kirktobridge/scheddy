import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SelectField } from '@/components/SelectField'
import Section from '../../components/Section'
import SliderField from '../../components/SliderField'
import { windowKeys } from '../../lib/availability'
import { budgetNoun, isBudgetTargetValid, type Budget, type BudgetPer, type BudgetTarget } from '../../lib/budgets'
import type { Settings } from '../../store/settings'
import { INPUT_NESTED, type Update } from './shared'

/** Most units a period can hold, so the floor slider can't ask for the impossible. */
function maxFor(target: BudgetTarget, per: BudgetPer): number {
  if (target === 'clear-weekend') return per === 'week' ? 1 : 5
  if (target === 'weekend-day') return per === 'week' ? 2 : 10
  return per === 'week' ? 7 : 31
}

/**
 * Settings → Budgets (B-15): free-time floors the Free view defends. Each one
 * becomes a defense-rail row; Protect places a hold with the Calendars → Holds
 * title and calendar, and only after a confirm click.
 */
export default function BudgetsPanel({ settings, update }: { settings: Settings; update: Update }) {
  const budgets = settings.budgets
  const keys = windowKeys(settings.windows)
  const set = (id: string, patch: Partial<Budget>) =>
    update({
      budgets: budgets.map((b) => {
        if (b.id !== id) return b
        const next = { ...b, ...patch }
        return { ...next, min: Math.min(next.min, maxFor(next.window, next.per)) }
      }),
    })
  const add = () =>
    update({
      budgets: [
        ...budgets,
        { id: crypto.randomUUID(), name: '', window: keys.includes('evening') ? 'evening' : (keys[0] ?? 'weekend-day'), min: 2, per: 'week' },
      ],
    })

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
      <Section title="Time budgets" className="xl:col-span-2">
        <p className="text-xs text-slate-500">
          Floors for your free time, like "at least 2 free evenings a week". Each budget gets a row in the Defense rail:
          green with room to spare, amber when every remaining free day is needed, red when it falls short. Days that
          have already passed this week or month count toward the floor.
        </p>
        {budgets.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No budgets yet.</p>}
        {budgets.map((b) => {
          const valid = isBudgetTargetValid(b.window, settings.windows)
          return (
            <div key={b.id} className="space-y-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-900" data-testid="budget">
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <Input
                  type="text"
                  value={b.name}
                  onChange={(e) => set(b.id, { name: e.target.value })}
                  placeholder="Name (optional)"
                  aria-label="Budget name"
                  className={`min-w-0 flex-1 px-2 py-1 ${INPUT_NESTED}`}
                />
                <SelectField
                  value={b.window}
                  onValueChange={(v) => set(b.id, { window: v })}
                  aria-label="Budget counts"
                  className={`px-2 py-1 ${INPUT_NESTED}`}
                >
                  {keys.map((k) => (
                    <option key={k} value={k}>
                      {budgetNoun(k, 2)}
                    </option>
                  ))}
                  <option value="weekend-day">{budgetNoun('weekend-day', 2)}</option>
                  <option value="clear-weekend">{budgetNoun('clear-weekend', 2)}</option>
                  {!valid && <option value={b.window}>{b.window} (window removed)</option>}
                </SelectField>
                <SelectField
                  value={b.per}
                  onValueChange={(v) => set(b.id, { per: v as BudgetPer })}
                  aria-label="Budget period"
                  className={`px-2 py-1 ${INPUT_NESTED}`}
                >
                  <option value="week">per week</option>
                  <option value="month">per month</option>
                </SelectField>
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={() => update({ budgets: budgets.filter((x) => x.id !== b.id) })}
                  className="text-rose-600 hover:text-rose-700 dark:text-rose-300 dark:hover:text-rose-200"
                  aria-label={`Delete budget ${b.name || budgetNoun(b.window, 2)}`}
                >
                  ✕
                </Button>
              </div>
              {maxFor(b.window, b.per) > 1 ? (
                <SliderField
                  label="At least"
                  value={b.min}
                  min={1}
                  max={maxFor(b.window, b.per)}
                  format={(v) => `${v} ${budgetNoun(b.window, v)} a ${b.per}`}
                  onChange={(v) => set(b.id, { min: v })}
                />
              ) : (
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  At least 1 {budgetNoun(b.window, 1)} a {b.per}
                </p>
              )}
              {!valid && (
                <p className="text-xs text-rose-600 dark:text-rose-300">
                  The “{b.window}” window no longer exists, so this budget is paused. Pick what it counts again.
                </p>
              )}
            </div>
          )
        })}
        <Button
          variant="outline"
          onClick={add}
          className="w-full border-dashed font-normal text-slate-500 dark:text-slate-400"
        >
          + Add budget
        </Button>
        <p className="text-xs text-slate-500">
          Protect on an amber or red row holds the best remaining day, using the title and calendar from Calendars →
          Holds. It asks you to confirm first and never writes on its own.
        </p>
      </Section>
    </div>
  )
}
