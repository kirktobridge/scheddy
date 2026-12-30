import type { GCalendar } from '../../api/calendar'
import { useState } from 'react'
import { Heart, Minus, Plus, Star, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { SelectField } from '@/components/SelectField'
import MetricIcon from '../../components/MetricIcon'
import MetricIconPicker from '../../components/MetricIconPicker'
import { getColor } from '../../lib/designTokens'
import { normalizeRankOrder, resolveDateRule } from '../../lib/relationship'
import type { Cadence, DateRankFactor, MetricRule, Settings } from '../../store/settings'
import { SettingRow, SettingsCard } from './SettingsCard'
import { INPUT, PANEL_GRID, type Update } from './shared'

/** Hover explainers for each keyword rule's settings (B-53 / Plan 23). */
const RULE_HELP = {
  alwaysBusy:
    'Timed events this rule finds count as busy, even ones Google shows as Free. All-day events follow the setting below.',
  allDay: 'Whether all-day events this rule finds make that day busy or leave it free.',
  rhythm: "How often you want this, like 3 times a week. Scheddy shows how you're doing and suggests a free time.",
  keywords: 'Words that mark an event as this metric, split by commas. Matching ignores case.',
  spacing: 'Picks prefer days with the most empty calendar within ± this many days, then the most free time, then weekends.',
}

/** The grey line under a metric's name (B-106): its rhythm in words. */
export function rhythmSummary(c: Cadence | undefined): string {
  if (!c) return 'Counted, with no target'
  if (c.count !== undefined) return `${c.count} time${c.count === 1 ? '' : 's'} a week`
  const unit = c.unit === 'weeks' ? 'week' : 'day'
  return c.every === 1 ? `Every ${unit}` : `Every ${c.every} ${unit}s`
}

/** A − n + stepper (B-106), as on the Budgets page. */
function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (v: number) => void
}) {
  return (
    <div role="group" aria-label={label} className={`flex items-center ${INPUT}`}>
      <Button variant="ghost" size="icon-sm" aria-label="Fewer" disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Minus aria-hidden="true" />
      </Button>
      <span className="min-w-8 text-center tabular-nums">{value}</span>
      <Button variant="ghost" size="icon-sm" aria-label="More" disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Plus aria-hidden="true" />
      </Button>
    </div>
  )
}

export default function MetricsPanel({
  settings,
  update,
  blockingCalendars,
}: {
  settings: Settings
  update: Update
  blockingCalendars: GCalendar[] | null
}) {
  const updateRule = (id: string, patch: Partial<MetricRule>) =>
    update({ metricRules: settings.metricRules.map((r) => (r.id === id ? { ...r, ...patch } : r)) })
  const rel = settings.relationshipMode
  const dateRule = resolveDateRule(settings.metricRules, settings.dateRuleId)
  const add = () =>
    update({
      metricRules: [
        ...settings.metricRules,
        { id: crypto.randomUUID(), name: '', keyword: '', icon: 'tag', matchDescription: false },
      ],
    })

  // B-106: the picture's layout: a card per keyword metric, then Top picks, two columns.
  return (
    <div className={PANEL_GRID}>
      <div className="flex items-center justify-between gap-3 xl:col-span-2">
        <p className="text-sm text-muted-foreground">
          Things to count by keyword, and how top picks are chosen.
          {rel ? ` Overlap and date picking are under You and ${settings.partnerName || 'partner'}.` : ''}
        </p>
        <Button variant="outline" size="sm" onClick={add}>
          <Plus aria-hidden="true" />
          Add metric
        </Button>
      </div>
      {settings.metricRules.map((rule) => {
        const isDate = rel && dateRule?.id === rule.id
        const who = rule.name || 'Rule'
        return (
          <Card asChild key={rule.id} className="block p-5">
            <section data-settings-card="" data-metric-rule={rule.id}>
              <div className="flex items-start gap-2.5">
                {isDate ? (
                  <Heart aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 fill-pink-500 text-pink-500" />
                ) : (
                  <MetricIcon name={rule.icon} className="mt-0.5 size-4.5 shrink-0 text-card-foreground" />
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-base font-semibold text-card-foreground">{rule.name || 'New metric'}</h2>
                  <p className="text-sm text-muted-foreground">{rhythmSummary(rule.cadence)}</p>
                </div>
                {isDate && (
                  <span
                    data-date-rule-tag
                    className="self-center whitespace-nowrap rounded-full bg-pink-500/15 px-2 py-0.5 text-xs text-pink-700 dark:text-pink-300"
                  >
                    Planned dates
                  </span>
                )}
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => update({ metricRules: settings.metricRules.filter((r) => r.id !== rule.id) })}
                  className="text-muted-foreground hover:text-rose-600 dark:hover:text-rose-300"
                  aria-label={`Delete ${rule.name}`}
                  title="Delete metric"
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
              <div className="mt-3 divide-y divide-border">
                <SettingRow label="Name">
                  <Input
                    type="text"
                    value={rule.name}
                    onChange={(e) => updateRule(rule.id, { name: e.target.value })}
                    placeholder="Metric name"
                    aria-label="Metric name"
                    className={`w-44 px-2 py-1 ${INPUT}`}
                  />
                </SettingRow>
                {/* B-118: the date rule always draws the filled heart, so it has no icon to pick. */}
                {!isDate && (
                  <SettingRow label="Icon">
                    <MetricIconPicker value={rule.icon} onChange={(icon) => updateRule(rule.id, { icon })} />
                  </SettingRow>
                )}
                <SettingRow label="Keywords" help={RULE_HELP.keywords}>
                  <Input
                    type="text"
                    value={rule.keyword}
                    onChange={(e) => updateRule(rule.id, { keyword: e.target.value })}
                    placeholder="Comma-separated"
                    aria-label={`${who}: Keywords`}
                    className={`w-44 px-2 py-1 ${INPUT}`}
                  />
                </SettingRow>
                <SettingRow label="Search descriptions too">
                  <Switch
                    aria-label={`${who}: Search descriptions too`}
                    checked={rule.matchDescription}
                    onCheckedChange={(checked) => updateRule(rule.id, { matchDescription: checked })}
                  />
                </SettingRow>
                <div className="py-2">
                  <RuleScope
                    rule={rule}
                    calendars={blockingCalendars}
                    settings={settings}
                    onChange={(calendarIds) => updateRule(rule.id, { calendarIds })}
                  />
                </div>
                <RuleRhythm rule={rule} onChange={(cadence) => updateRule(rule.id, { cadence })} />
                <SettingRow label="Always busy" help={RULE_HELP.alwaysBusy}>
                  <Switch
                    aria-label={`${who}: Always busy`}
                    checked={!!rule.blocking}
                    onCheckedChange={(checked) => updateRule(rule.id, { blocking: checked })}
                  />
                </SettingRow>
                <SettingRow label="All-day events" help={RULE_HELP.allDay}>
                  <SelectField
                    aria-label={`${who}: All-day events`}
                    value={rule.allDay ?? 'inherit'}
                    onValueChange={(v) =>
                      updateRule(rule.id, {
                        allDay: v === 'inherit' ? undefined : (v as 'block' | 'free'),
                      })
                    }
                    className={`px-2 py-1 ${INPUT}`}
                  >
                    <option value="inherit">Use my all-day setting</option>
                    <option value="block">Busy</option>
                    <option value="free">Free</option>
                  </SelectField>
                </SettingRow>
              </div>
            </section>
          </Card>
        )
      })}

      <SettingsCard
        title={
          <span className="flex items-center gap-2.5">
            <Star aria-hidden="true" className="size-4.5 text-amber-500" />
            Top picks
          </span>
        }
        description="The starred days worth keeping open"
      >
        <SettingRow label="Days to star">
          <Stepper label="Days to star" value={settings.freeSlotCount} min={0} max={10} onChange={(v) => update({ freeSlotCount: v })} />
        </SettingRow>
        <SettingRow label="Picks this week">
          <Stepper
            label="Picks this week"
            value={settings.freeSlotCountWeek}
            min={0}
            max={7}
            onChange={(v) => update({ freeSlotCountWeek: v })}
          />
        </SettingRow>
        <SettingRow label="Spacing, in days" help={RULE_HELP.spacing}>
          <Stepper
            label="Spacing, in days"
            value={settings.isolationWindowDays}
            min={0}
            max={7}
            onChange={(v) => update({ isolationWindowDays: v })}
          />
        </SettingRow>
        <SettingRow label="Favor weekends">
          <Switch
            aria-label="Favor weekends"
            checked={settings.favorWeekends}
            onCheckedChange={(checked) => update({ favorWeekends: checked })}
          />
        </SettingRow>
      </SettingsCard>
    </div>
  )
}

type RhythmMode = 'none' | 'perWeek' | 'everyWeeks' | 'everyDays'

const rhythmMode = (c: Cadence | undefined): RhythmMode =>
  !c ? 'none' : c.count !== undefined && c.unit === 'weeks' ? 'perWeek' : c.unit === 'weeks' ? 'everyWeeks' : 'everyDays'

/** Largest number each rhythm mode accepts (B-73): 10 a week, 52 weeks, 365 days. */
const RHYTHM_MAX: Record<Exclude<RhythmMode, 'none'>, number> = { perWeek: 10, everyWeeks: 52, everyDays: 365 }

const toCadence = (mode: RhythmMode, n: number): Cadence | undefined => {
  if (mode === 'none') return undefined
  const v = Math.min(RHYTHM_MAX[mode], Math.max(1, n))
  return mode === 'perWeek' ? { every: 1, unit: 'weeks', count: v } : { every: v, unit: mode === 'everyWeeks' ? 'weeks' : 'days' }
}

/** Whole number ≥ 1 from the box's text, or null when empty or not a number. */
const parseRhythm = (text: string): number | null => {
  if (text.trim() === '') return null
  const v = Math.floor(Number(text))
  return Number.isFinite(v) && v >= 1 ? v : null
}

/**
 * Per-rule rhythm (B-20): "3 times a week" first, or "every N weeks/days".
 * Shows a soft "1 of 3 this week" row on the Free view — never a streak.
 * The number box keeps its own text while typing so it can be emptied (B-73):
 * a valid number saves at once, a too-big one caps at the max on blur, and an
 * empty box on blur goes back to the saved value.
 */
function RuleRhythm({ rule, onChange }: { rule: MetricRule; onChange: (c: Cadence | undefined) => void }) {
  const mode = rhythmMode(rule.cadence)
  const n = rule.cadence ? (mode === 'perWeek' ? rule.cadence.count! : rule.cadence.every) : 3
  const max = mode === 'none' ? 1 : RHYTHM_MAX[mode]
  // null = not editing, so the box shows the saved number.
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft === null) return
    const v = parseRhythm(draft)
    if (v !== null && v !== n) onChange(toCadence(mode, v))
    setDraft(null)
  }
  return (
    <SettingRow label="Rhythm" help={RULE_HELP.rhythm}>
      {mode !== 'none' && (
        <Input
          type="number"
          min={1}
          max={max}
          value={draft ?? String(n)}
          aria-label={`${rule.name || 'Rule'} rhythm number`}
          onChange={(e) => {
            setDraft(e.target.value)
            const v = parseRhythm(e.target.value)
            if (v !== null && v <= max) onChange(toCadence(mode, v))
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit()
          }}
          className={`w-14 px-2 py-1 ${INPUT}`}
        />
      )}
      <SelectField
        value={mode}
        aria-label={`${rule.name || 'Rule'} rhythm`}
        onValueChange={(v) => {
          setDraft(null)
          onChange(toCadence(v as RhythmMode, n))
        }}
        className={`px-2 py-1 ${INPUT}`}
      >
        <option value="none">No rhythm</option>
        <option value="perWeek">times a week</option>
        <option value="everyWeeks">every … weeks</option>
        <option value="everyDays">every … days</option>
      </SelectField>
    </SettingRow>
  )
}

/** Per-rule "scope" disclosure: which calendars the rule counts on (empty = all). */
function RuleScope({
  rule,
  calendars,
  settings,
  onChange,
}: {
  rule: MetricRule
  calendars: GCalendar[] | null
  settings: Settings
  onChange: (calendarIds: string[] | undefined) => void
}) {
  const selected = rule.calendarIds ?? []
  const all = selected.length === 0
  const summary = all
    ? 'All calendars'
    : `${selected.length} calendar${selected.length === 1 ? '' : 's'}`

  const toggle = (id: string) => {
    const next = selected.includes(id) ? selected.filter((c) => c !== id) : [...selected, id]
    onChange(next.length ? next : undefined)
  }

  return (
    <details className="text-sm">
      <summary className="flex cursor-pointer items-center justify-between font-medium text-card-foreground">
        Calendars <span className="font-normal text-muted-foreground">{summary}</span>
      </summary>
      <div className="mt-1 space-y-1 pl-1">
        {calendars === null ? (
          <p className="text-slate-500">Loading calendars…</p>
        ) : calendars.length === 0 ? (
          <p className="text-slate-500">Check a blocking calendar on the Calendars page first.</p>
        ) : (
          <>
            <label className="flex items-center gap-2 py-0.5">
              <input
                type="checkbox"
                checked={all}
                onChange={() => onChange(undefined)}
                className="h-3.5 w-3.5 accent-emerald-500"
              />
              <span className="text-slate-700 dark:text-slate-300">All calendars</span>
            </label>
            {calendars.map((cal) => (
              <label key={cal.id} className="flex items-center gap-2 py-0.5">
                <input
                  type="checkbox"
                  checked={selected.includes(cal.id)}
                  onChange={() => toggle(cal.id)}
                  className="h-3.5 w-3.5 accent-emerald-500"
                />
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: cal.backgroundColor ?? getColor(settings, 'calendar.fallback') }}
                />
                <span className="text-slate-700 dark:text-slate-300">{cal.summary}</span>
              </label>
            ))}
          </>
        )}
      </div>
    </details>
  )
}

/** Reorderable list that sets the date-ranking factor precedence. */
export function RankPriority({ settings, update }: { settings: Settings; update: Update }) {
  const order = normalizeRankOrder(settings.dateRankOrder)
  const partner = settings.partnerName || 'Partner'
  const labels: Record<DateRankFactor, string> = {
    partnerOff: `${partner}'s days off`,
    isolation: 'Most open calendar (spacing)',
    dayType: 'Day preference',
    overlap: 'Most shared free time',
  }
  // Factors whose own control is currently off contribute nothing wherever they sit.
  const inactive: Record<DateRankFactor, boolean> = {
    partnerOff: !settings.dateFavorPartnerOff,
    isolation: settings.isolationWindowDays <= 0,
    dayType: settings.datePreference === 'either',
    overlap: false,
  }
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= order.length) return
    const next = [...order]
    ;[next[i], next[j]] = [next[j], next[i]]
    update({ dateRankOrder: next })
  }
  return (
    <div className="space-y-1">
      <span className="text-sm text-slate-700 dark:text-slate-300">Ranking priority</span>
      {order.map((f, i) => (
        <div
          key={f}
          className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-sm dark:bg-slate-900"
        >
          <span className="w-4 text-center text-xs text-slate-400">{i + 1}</span>
          <span className="flex-1 text-slate-700 dark:text-slate-300">
            {labels[f]}
            {inactive[f] && <span className="ml-1 text-xs text-slate-400">· off</span>}
          </span>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => move(i, -1)}
            disabled={i === 0}
            aria-label={`Move ${labels[f]} up`}
            className="text-slate-500 disabled:opacity-30 dark:text-slate-400"
          >
            ↑
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => move(i, 1)}
            disabled={i === order.length - 1}
            aria-label={`Move ${labels[f]} down`}
            className="text-slate-500 disabled:opacity-30 dark:text-slate-400"
          >
            ↓
          </Button>
        </div>
      ))}
    </div>
  )
}
