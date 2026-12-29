import type { GCalendar } from '../../api/calendar'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { SelectField } from '@/components/SelectField'
import HelpLabel from '../../components/HelpLabel'
import MetricIconPicker from '../../components/MetricIconPicker'
import Section from '../../components/Section'
import SliderField from '../../components/SliderField'
import { getColor } from '../../lib/designTokens'
import { normalizeRankOrder, resolveDateRule } from '../../lib/relationship'
import type { Cadence, DateRankFactor, MetricRule, Settings } from '../../store/settings'
import { INPUT, INPUT_NESTED, type Update } from './shared'

/** Hover explainers for each keyword rule's settings (B-53 / Plan 23). */
const RULE_HELP = {
  alwaysBusy:
    'Timed events this rule finds count as busy, even ones Google shows as Free. All-day events follow the setting below.',
  allDay: 'Whether all-day events this rule finds make that day busy or leave it free.',
  rhythm: "How often you want this, like 3 times a week. Scheddy shows how you're doing and suggests a free time.",
}

/** Hover explainer for the date-rule picker (B-72). */
const DATE_RULE_HELP =
  "Which rule's events count as dates. Its keyword and calendars decide what matches (edit them under Metric keywords)."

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
  const partner = settings.partnerName || 'partner'
  const dateRule = resolveDateRule(settings.metricRules, settings.dateRuleId)

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
      <Section title="Metric keywords" className="xl:col-span-2">
        {settings.metricRules.map((rule) => (
          <div key={rule.id} className="space-y-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
            <div className="flex gap-2">
              {/* B-118: the date rule always draws the filled heart, so it has no icon to pick. */}
              {!(rel && dateRule?.id === rule.id) && (
                <MetricIconPicker value={rule.icon} onChange={(icon) => updateRule(rule.id, { icon })} />
              )}
              <Input
                type="text"
                value={rule.name}
                onChange={(e) => updateRule(rule.id, { name: e.target.value })}
                placeholder="Metric name"
                className={`flex-1 px-2 py-1 text-sm ${INPUT_NESTED}`}
              />
              {rel && dateRule?.id === rule.id && (
                <span
                  data-date-rule-tag
                  className="self-center whitespace-nowrap rounded-full bg-pink-500/15 px-2 py-0.5 text-xs text-pink-700 dark:text-pink-300"
                >
                  Planned dates
                </span>
              )}
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => update({ metricRules: settings.metricRules.filter((r) => r.id !== rule.id) })}
                className="text-rose-600 hover:text-rose-700 dark:text-rose-300 dark:hover:text-rose-200"
                aria-label={`Delete ${rule.name}`}
              >
                ✕
              </Button>
            </div>
            <div className="flex items-center gap-3">
              <Input
                type="text"
                value={rule.keyword}
                onChange={(e) => updateRule(rule.id, { keyword: e.target.value })}
                placeholder="Keywords (comma-separated)"
                className={`flex-1 px-2 py-1 text-sm ${INPUT_NESTED}`}
              />
              <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Switch
                  checked={rule.matchDescription}
                  onCheckedChange={(checked) => updateRule(rule.id, { matchDescription: checked })}
                />
                + description
              </label>
            </div>
            <RuleScope
              rule={rule}
              calendars={blockingCalendars}
              settings={settings}
              onChange={(calendarIds) => updateRule(rule.id, { calendarIds })}
            />
            <RuleRhythm rule={rule} onChange={(cadence) => updateRule(rule.id, { cadence })} />
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Switch
                aria-label={`${rule.name || 'Rule'}: Always busy`}
                checked={!!rule.blocking}
                onCheckedChange={(checked) => updateRule(rule.id, { blocking: checked })}
              />
              <HelpLabel help={RULE_HELP.alwaysBusy}>Always busy</HelpLabel>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <HelpLabel help={RULE_HELP.allDay}>All-day events</HelpLabel>
              <SelectField
                aria-label={`${rule.name || 'Rule'}: All-day events`}
                value={rule.allDay ?? 'inherit'}
                onValueChange={(v) =>
                  updateRule(rule.id, {
                    allDay: v === 'inherit' ? undefined : (v as 'block' | 'free'),
                  })
                }
                className={`px-2 py-1 ${INPUT_NESTED}`}
              >
                <option value="inherit">Use my all-day setting</option>
                <option value="block">Busy</option>
                <option value="free">Free</option>
              </SelectField>
            </div>
          </div>
        ))}
        <Button
          variant="outline"
          onClick={() =>
            update({
              metricRules: [
                ...settings.metricRules,
                { id: crypto.randomUUID(), name: '', keyword: '', icon: 'tag', matchDescription: false },
              ],
            })
          }
          className="w-full border-dashed font-normal text-slate-500 dark:text-slate-400"
        >
          + Add metric
        </Button>
      </Section>

      <div className="xl:col-span-2">
        <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200">Advanced metrics</h2>
        <p className="text-xs text-slate-500">
          Non-keyword metrics: the ★ Top free-day picks{rel ? ', ⇄ overlap and ❤️ date candidates' : ''}.
        </p>
      </div>

      <Section title="Top picks">
        <SliderField
          label="Top days to highlight"
          value={settings.freeSlotCount}
          min={0}
          max={10}
          format={(v) => String(v)}
          onChange={(v) => update({ freeSlotCount: v })}
        />
        <SliderField
          label="Top picks this week"
          value={settings.freeSlotCountWeek}
          min={0}
          max={7}
          format={(v) => String(v)}
          onChange={(v) => update({ freeSlotCountWeek: v })}
        />
        <SliderField
          label="Spacing window"
          value={settings.isolationWindowDays}
          min={0}
          max={7}
          format={(v) => `± ${v} day${v === 1 ? '' : 's'}`}
          onChange={(v) => update({ isolationWindowDays: v })}
        />
        <label className="flex items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-300">
          Favor weekends
          <Switch checked={settings.favorWeekends} onCheckedChange={(checked) => update({ favorWeekends: checked })} />
        </label>
        <p className="text-xs text-slate-500">
          Picks prefer days with the most empty calendar within ± this many days, then the most free time, then
          weekends.
        </p>
      </Section>

      {rel && (
        <Section title="Overlap">
          <label className="flex items-center justify-between text-sm text-slate-700 dark:text-slate-300">
            Overlap threshold (hours)
            <Input
              type="number"
              min={0}
              max={24}
              value={settings.overlapMinHours}
              onChange={(e) => update({ overlapMinHours: Math.min(24, Math.max(0, Number(e.target.value) || 0)) })}
              className={`w-20 px-2 py-1 text-right ${INPUT}`}
            />
          </label>
          <p className="text-xs text-slate-500">Minimum shared free time for a day to count toward the "Our Overlap" highlight.</p>
        </Section>
      )}

      {rel && (
        <Section title="Date picking">
          <p className="text-xs text-slate-500">How the ❤️ date candidates are chosen and ranked.</p>
          <div className="flex items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-300">
            <HelpLabel help={DATE_RULE_HELP}>"Date" events come from</HelpLabel>
            <SelectField
              aria-label={'"Date" events come from'}
              value={dateRule?.id ?? ''}
              onValueChange={(v) => update({ dateRuleId: v })}
              className={`px-2 py-1 ${INPUT}`}
            >
              <option value="">None</option>
              {settings.metricRules.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name || r.keyword || r.id}
                </option>
              ))}
            </SelectField>
          </div>
          <label className="flex items-center justify-between text-sm text-slate-700 dark:text-slate-300">
            Minimum date length (hours)
            <Input
              type="number"
              min={0}
              max={24}
              value={settings.dateMinHours}
              onChange={(e) => update({ dateMinHours: Math.min(24, Math.max(0, Number(e.target.value) || 0)) })}
              className={`w-20 px-2 py-1 text-right ${INPUT}`}
            />
          </label>
          <label className="flex items-center justify-between text-sm text-slate-700 dark:text-slate-300">
            Date candidates to show
            <Input
              type="number"
              min={1}
              max={10}
              value={settings.dateCandidateCount}
              onChange={(e) => update({ dateCandidateCount: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })}
              className={`w-20 px-2 py-1 text-right ${INPUT}`}
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-300">
            Prefer days {partner} is off work
            <Switch
              checked={settings.dateFavorPartnerOff}
              onCheckedChange={(checked) => update({ dateFavorPartnerOff: checked })}
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-300">
            Favor times {partner} is busy for my Top picks
            <Switch
              checked={settings.freeFavorPartnerBusy}
              onCheckedChange={(checked) => update({ freeFavorPartnerBusy: checked })}
            />
          </label>
          <p className="text-xs text-slate-500">
            Nudges the ★ Top free-day picks toward windows {partner} is already busy, so your shared-free time stays
            open. Soft tiebreaker — it never overrides a clearly more open day.
          </p>
          <label className="flex items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-300">
            Day preference
            <SelectField
              value={settings.datePreference}
              onValueChange={(v) => update({ datePreference: v as Settings['datePreference'] })}
              className={`px-2 py-1 ${INPUT}`}
            >
              <option value="weekend">Prefer weekends</option>
              <option value="weekday">Prefer weekdays</option>
              <option value="either">No preference</option>
            </SelectField>
          </label>
          <RankPriority settings={settings} update={update} />
          <p className="text-xs text-slate-500">
            Candidates are ranked by the priority above (drag-free reorder with the arrows), one per week, never
            back-to-back. A week that already has a matching event is skipped (edit keyword rules above).
          </p>
          <p className="text-xs text-slate-500">
            How often you'd like a date is that rule's <strong>Rhythm</strong> above (e.g. every 14 days).
          </p>
        </Section>
      )}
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
    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
      <HelpLabel help={RULE_HELP.rhythm}>Rhythm</HelpLabel>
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
          className="h-auto w-12 px-1 py-0.5 text-xs md:text-xs"
        />
      )}
      <SelectField
        value={mode}
        aria-label={`${rule.name || 'Rule'} rhythm`}
        onValueChange={(v) => {
          setDraft(null)
          onChange(toCadence(v as RhythmMode, n))
        }}
        className="rounded border border-slate-300 bg-transparent px-1 py-0.5 text-slate-700 dark:border-slate-600 dark:text-slate-300"
      >
        <option value="none">none</option>
        <option value="perWeek">times a week</option>
        <option value="everyWeeks">every … weeks</option>
        <option value="everyDays">every … days</option>
      </SelectField>
    </div>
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
    <details className="text-xs">
      <summary className="cursor-pointer text-slate-500 dark:text-slate-400">
        Scope: <span className="text-slate-700 dark:text-slate-300">{summary}</span>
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
function RankPriority({ settings, update }: { settings: Settings; update: Update }) {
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
