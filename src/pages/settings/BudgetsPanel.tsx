import { Minus, Plus, Shield, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SelectField } from '@/components/SelectField'
import { windowKeys } from '../../lib/availability'
import { budgetNoun, isBudgetTargetValid, type Budget, type BudgetPer, type BudgetTarget } from '../../lib/budgets'
import type { Settings } from '../../store/settings'
import { Segment, SettingRow } from './SettingsCard'
import { Card } from '@/components/ui/card'
import { INPUT, PANEL_GRID, type Update } from './shared'

/** Most units a period can hold, so the floor can't ask for the impossible. */
function maxFor(target: BudgetTarget, per: BudgetPer): number {
  if (target === 'clear-weekend') return per === 'week' ? 1 : 5
  if (target === 'weekend-day') return per === 'week' ? 2 : 10
  return per === 'week' ? 7 : 31
}

/**
 * Settings → Budgets (B-15): free-time floors the Free view defends. Each one
 * becomes a defense-rail row; Protect places a hold with the Calendars → Holds
 * title and calendar, and only after a confirm click.
 *
 * B-106: one card per budget, as in the picture: shield, name and "At least 3
 * free evenings a week" on top, then Name, Count, an At least stepper and a
 * week / month choice.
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

  // B-123: the heading and footnote take a row of their own but are only as
  // wide as the cards under them, so Add budget doesn't float over an empty
  // third column.
  const span = budgets.length >= 3 ? 'col-span-full' : 'col-span-full @min-[74.5rem]:max-w-[calc(48rem+1.25rem)]'

  return (
    <div data-testid="budgets-panels" className={PANEL_GRID}>
      {/* The page heading above already says "Budgets". */}
      <div className={`flex items-center justify-between gap-3 ${span}`}>
        <p className="text-sm text-muted-foreground">Floors for your free time. Each one gets a row in Defense</p>
        <Button variant="outline" size="sm" onClick={add}>
          <Plus aria-hidden="true" />
          Add budget
        </Button>
      </div>
      {budgets.length === 0 && <p className="text-sm text-muted-foreground col-span-full">No budgets yet.</p>}
      {budgets.map((b) => {
        const valid = isBudgetTargetValid(b.window, settings.windows)
        const max = maxFor(b.window, b.per)
        const title = b.name || `${budgetNoun(b.window, 2)[0].toUpperCase()}${budgetNoun(b.window, 2).slice(1)}`
        return (
          <Card asChild key={b.id} className="block p-5">
            <section data-testid="budget" data-settings-card="">
              <div className="flex items-start gap-2.5">
                <Shield aria-hidden="true" className="mt-0.5 h-4.5 w-4.5 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-base font-semibold text-card-foreground">{title}</h3>
                  <p className="text-sm text-muted-foreground">
                    At least {b.min} {budgetNoun(b.window, b.min)} a {b.per}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => update({ budgets: budgets.filter((x) => x.id !== b.id) })}
                  className="text-muted-foreground hover:text-rose-600 dark:hover:text-rose-300"
                  aria-label={`Delete budget ${b.name || budgetNoun(b.window, 2)}`}
                  title="Delete budget"
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
              <div className="mt-3 divide-y divide-border">
                <SettingRow label="Name">
                  <Input
                    type="text"
                    value={b.name}
                    onChange={(e) => set(b.id, { name: e.target.value })}
                    placeholder="Optional"
                    aria-label="Budget name"
                    className={`w-44 px-2 py-1 ${INPUT}`}
                  />
                </SettingRow>
                <SettingRow label="Count">
                  <SelectField
                    value={b.window}
                    onValueChange={(v) => set(b.id, { window: v })}
                    aria-label="Budget counts"
                    className={`w-44 px-2 py-1 ${INPUT}`}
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
                </SettingRow>
                <SettingRow label="At least">
                  <div role="group" aria-label="At least" className={`flex items-center ${INPUT}`}>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Fewer"
                      disabled={b.min <= 1}
                      onClick={() => set(b.id, { min: b.min - 1 })}
                    >
                      <Minus aria-hidden="true" />
                    </Button>
                    <span data-testid="budget-min" className="min-w-8 text-center tabular-nums">
                      {b.min}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="More"
                      disabled={b.min >= max}
                      onClick={() => set(b.id, { min: b.min + 1 })}
                    >
                      <Plus aria-hidden="true" />
                    </Button>
                  </div>
                </SettingRow>
                <SettingRow label="Per">
                  <div role="group" aria-label="Budget period" className="flex gap-0.5 rounded-lg bg-muted p-0.5">
                    <Segment pressed={b.per === 'week'} onPress={() => set(b.id, { per: 'week' })}>
                      week
                    </Segment>
                    <Segment pressed={b.per === 'month'} onPress={() => set(b.id, { per: 'month' })}>
                      month
                    </Segment>
                  </div>
                </SettingRow>
              </div>
              {!valid && (
                <p className="pt-2 text-xs text-rose-600 dark:text-rose-300">
                  The “{b.window}” window no longer exists, so this budget is paused. Pick what it counts again.
                </p>
              )}
            </section>
          </Card>
        )
      })}
      <p className={`text-xs text-muted-foreground ${span}`}>
        Defense shows each budget green with room to spare, amber when every remaining free day is needed, red when it
        falls short; days already passed this week or month count. Protect on an amber or red row holds the best
        remaining day, using the title and calendar from Calendars → Holds. It asks you to confirm first and never
        writes on its own.
      </p>
    </div>
  )
}
