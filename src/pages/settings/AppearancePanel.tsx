import { Button } from '@/components/ui/button'
import { Toggle } from '@/components/ui/toggle'
import Section from '../../components/Section'
import TokenField from '../../components/TokenField'
import FreeTimeStyle from '../../components/FreeTimeStyle'
import { TOKEN_GROUPS, getToken } from '../../lib/designTokens'
import { LAYER_GRAY } from '../../components/LayersLegend'
import { resolveDateRule } from '../../lib/relationship'
import type { Settings } from '../../store/settings'
import type { Update } from './shared'

/** Quiet underlined text action ("Reset group"). */
const LINK = 'h-auto px-0 font-normal text-slate-500 underline dark:text-slate-400'

export default function AppearancePanel({ settings, update }: { settings: Settings; update: Update }) {
  const setToken = (key: string, value: string) =>
    update({ tokens: { ...settings.tokens, [key]: value } })
  const metricDefault = getToken(settings, 'metric.default')
  // Per-metric highlight colors (the toggles' calendar tint). Moved here from the
  // Metrics panel (B-25); keys mirror the metric overlay keys in useMetrics.
  // B-119: the date rule takes the You & Partner colour (B-118), so it isn't listed
  // in relationship mode; tracked metrics' unset colour is the gray their icons draw.
  const dateRule = settings.relationshipMode ? resolveDateRule(settings.metricRules, settings.dateRuleId) : undefined
  const metricEntries = [
    { key: 'evenings', label: 'Unbooked evenings', fallback: metricDefault },
    { key: 'weekend', label: 'Free weekend days', fallback: metricDefault },
    ...settings.metricRules
      .filter((r) => r.id !== dateRule?.id)
      .map((r) => ({ key: `rule:${r.id}`, label: r.name, fallback: LAYER_GRAY })),
  ]
  const setMetricColor = (key: string, value: string) =>
    update({ metricColors: { ...settings.metricColors, [key]: value } })
  const resetMetricColor = (key: string) => {
    const { [key]: _, ...rest } = settings.metricColors
    update({ metricColors: rest })
  }
  const metricHasOverrides = metricEntries.some((m) => m.key in settings.metricColors)
  const resetMetricGroup = () => {
    const rest = { ...settings.metricColors }
    for (const m of metricEntries) delete rest[m.key]
    update({ metricColors: rest })
  }
  const resetToken = (key: string) => {
    const { [key]: _, ...rest } = settings.tokens
    update({ tokens: rest })
  }
  const resetGroup = (keys: string[]) => {
    const rest = { ...settings.tokens }
    for (const k of keys) delete rest[k]
    update({ tokens: rest })
  }
  const groupHasOverrides = (keys: string[]) => keys.some((k) => k in settings.tokens)
  const hasOverrides = Object.keys(settings.tokens).length > 0

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
      <Section title="Appearance" className="xl:col-span-2">
        <div className="flex gap-2">
          {(['light', 'dark'] as const).map((mode) => (
            <Toggle
              key={mode}
              variant="outline"
              pressed={settings.theme === mode}
              onPressedChange={() => update({ theme: mode })}
              className="flex-1 capitalize"
            >
              {mode === 'light' ? '☀️ Light' : '🌙 Dark'}
            </Toggle>
          ))}
        </div>
      </Section>

      {/* B-99: the same finish and tint choices as the quick panel beside the calendar. */}
      <Section title="Free time">
        <p className="text-xs text-slate-500 dark:text-slate-400">How free time looks on the calendar.</p>
        <FreeTimeStyle settings={settings} update={update} />
      </Section>

      <div className="flex items-center justify-between gap-3 xl:col-span-2">
        <div>
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            Design tokens
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live controls for every CSS variable the app theme is built from.
          </p>
        </div>
        {hasOverrides && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => update({ tokens: {} })}
            className="text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300"
          >
            Reset all
          </Button>
        )}
      </div>

      {TOKEN_GROUPS.map((group) => {
        const keys = group.entries.map((e) => e.key)
        return (
          <Section
            key={group.id}
            title={group.title}
            action={
              groupHasOverrides(keys) && (
                <Button variant="link" size="xs" onClick={() => resetGroup(keys)} className={LINK}>
                  Reset group
                </Button>
              )
            }
          >
            {group.description && (
              <p className="text-xs text-slate-500 dark:text-slate-400">{group.description}</p>
            )}
            <div className="rounded-lg bg-slate-50 px-3 py-1 dark:bg-slate-900">
              {group.entries.map((entry) => (
                <TokenField
                  key={entry.key}
                  entry={entry}
                  value={getToken(settings, entry.key)}
                  onChange={(value) => setToken(entry.key, value)}
                  onReset={() => resetToken(entry.key)}
                />
              ))}
            </div>
          </Section>
        )
      })}

      <Section
        title="Metric highlight colors"
        action={
          metricHasOverrides && (
            <Button variant="link" size="xs" onClick={resetMetricGroup} className={LINK}>
              Reset group
            </Button>
          )
        }
      >
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Per-metric calendar colors; a tracked metric&rsquo;s icons take its color. Unset tracked metrics are gray.
        </p>
        <div className="rounded-lg bg-slate-50 px-3 py-1 dark:bg-slate-900">
          {metricEntries.map((m) => (
            <TokenField
              key={m.key}
              entry={{ key: m.key, label: m.label, default: m.fallback, type: 'color' }}
              value={settings.metricColors[m.key] ?? m.fallback}
              onChange={(value) => setMetricColor(m.key, value)}
              onReset={() => resetMetricColor(m.key)}
            />
          ))}
        </div>
      </Section>
    </div>
  )
}
