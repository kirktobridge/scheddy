import { Button } from '@/components/ui/button'
import { ColorWheel } from '@/components/ui/color-wheel'
import { SelectField } from '@/components/SelectField'
import FreeTimeStyle from '../../components/FreeTimeStyle'
import { SANS_FONTS, getToken, tokenDefault } from '../../lib/designTokens'
import {
  CORNERS,
  SPACINGS,
  TEXT_SIZES,
  cornerTokens,
  currentCorners,
  currentSpacing,
  currentText,
  spacingTokens,
  textTokens,
} from '../../lib/appearanceChoices'
import { markerColor } from '../../lib/markerColors'
import { resolveDateRule } from '../../lib/relationship'
import type { Settings } from '../../store/settings'
import { SettingRow, SettingsCard, Segment } from './SettingsCard'
import { INPUT, type Update } from './shared'

const HEX = /^#[0-9a-f]{6}$/i

/** Quiet text action ("Reset", "Reset all colors"). */
const RESET = 'h-auto px-1.5 py-0.5 text-xs font-normal text-muted-foreground hover:text-foreground'

/**
 * One marker colour: where it's stored, and its built-in value. Most live in
 * `metricColors`; You & [partner] and Getaway windows keep their design tokens.
 */
type Marker = { id: string; label: string } & ({ metric: string } | { token: string })

/**
 * Settings → Appearance (B-107), after the mockup: Free time on top (the same
 * component and settings as the quick panel), then Theme and Text and spacing
 * on the left, Marker colors on the right. Sizes are three choices each.
 */
export default function AppearancePanel({ settings, update }: { settings: Settings; update: Update }) {
  const tokens = settings.tokens
  const setTokens = (keys: string[], next: Record<string, string>) => {
    const rest = { ...tokens }
    for (const k of keys) delete rest[k]
    update({ tokens: { ...rest, ...next } })
  }
  const resetToken = (key: string) => setTokens([key], {})

  const partner = settings.partnerName || 'Partner'
  // B-118 / B-119: the date rule takes the You & [partner] colour, so it has no row in relationship mode.
  const dateRule = settings.relationshipMode ? resolveDateRule(settings.metricRules, settings.dateRuleId) : undefined
  const markers: Marker[] = [
    { id: 'picks', label: 'Top picks', metric: 'picks' },
    { id: 'budget-days', label: 'Days to protect', metric: 'budget-days' },
    { id: 'partner', label: `You and ${partner}`, token: 'relationship.dateMarker' },
    { id: 'evenings', label: 'Unbooked evenings', metric: 'evenings' },
    { id: 'weekend', label: 'Free weekend days', metric: 'weekend' },
    { id: 'getaway', label: 'Getaway windows', token: 'getaway.window' },
    { id: 'overlap', label: 'Our overlap', token: 'relationship.overlap' },
    ...settings.metricRules
      .filter((r) => r.id !== dateRule?.id)
      .map((r) => ({ id: `rule:${r.id}`, label: r.name, metric: `rule:${r.id}` })),
  ]
  const valueOf = (m: Marker) => ('metric' in m ? markerColor(settings, m.metric) : getToken(settings, m.token))
  const isSet = (m: Marker) => ('metric' in m ? m.metric in settings.metricColors : m.token in tokens)
  const setMarker = (m: Marker, hex: string) =>
    'metric' in m
      ? update({ metricColors: { ...settings.metricColors, [m.metric]: hex } })
      : update({ tokens: { ...tokens, [m.token]: hex } })
  const resetMarker = (m: Marker) => {
    if ('token' in m) return resetToken(m.token)
    const { [m.metric]: _, ...rest } = settings.metricColors
    update({ metricColors: rest })
  }
  const anyMarkerSet = markers.some(isSet)
  const resetAllMarkers = () => {
    const colors = { ...settings.metricColors }
    const nextTokens = { ...tokens }
    for (const m of markers) {
      if ('metric' in m) delete colors[m.metric]
      else delete nextTokens[m.token]
    }
    update({ metricColors: colors, tokens: nextTokens })
  }

  // Built in, the accent is dark grey in light and white in dark (B-57); show the one in use.
  const accent = tokens['accent.primary'] ?? (settings.theme === 'dark' ? '#ffffff' : tokenDefault('accent.primary'))
  const font = getToken(settings, 'font.sans')
  const knownFont = SANS_FONTS.some((f) => f.value === font)
  const text = currentText(tokens)
  const spacing = currentSpacing(tokens)
  const corners = currentCorners(tokens)

  return (
    <div className="grid max-w-[49rem] grid-cols-1 items-start gap-5 xl:grid-cols-2">
      {/* B-99: the same finish and tint choices as the quick panel beside the calendar. */}
      <SettingsCard title="Free time" description="How open time looks on the calendar" className="xl:col-span-2">
        <div className="pt-3">
          <FreeTimeStyle settings={settings} update={update} />
        </div>
      </SettingsCard>

      <div className="grid gap-5">
        <SettingsCard title="Theme">
          <SettingRow label="Mode">
            <div role="group" aria-label="Mode" className="flex rounded-lg bg-muted p-0.5">
              <Segment pressed={settings.theme === 'light'} onPress={() => update({ theme: 'light' })}>
                Light
              </Segment>
              <Segment pressed={settings.theme === 'dark'} onPress={() => update({ theme: 'dark' })}>
                Dark
              </Segment>
            </div>
          </SettingRow>
          <SettingRow
            label="Buttons and highlights"
            help="Built in: dark grey in the light theme, white in the dark theme. A custom color applies to both."
          >
            {'accent.primary' in tokens && (
              <Button variant="ghost" size="xs" className={RESET} onClick={() => resetToken('accent.primary')} aria-label="Reset Buttons and highlights">
                Reset
              </Button>
            )}
            <ColorWheel
              label="Buttons and highlights color"
              value={HEX.test(accent) ? accent.toLowerCase() : tokenDefault('accent.primary')}
              onChange={(hex) => update({ tokens: { ...tokens, 'accent.primary': hex } })}
            />
          </SettingRow>
        </SettingsCard>

        <SettingsCard title="Text and spacing">
          <SettingRow label="Font">
            <SelectField
              value={font}
              onValueChange={(v) => update({ tokens: { ...tokens, 'font.sans': v } })}
              style={{ fontFamily: font }}
              className={`w-40 px-2 py-1.5 text-sm ${INPUT}`}
              aria-label="Font"
            >
              {!knownFont && <option value={font}>Custom</option>}
              {SANS_FONTS.map((f) => (
                <option key={f.label} value={f.value} style={{ fontFamily: f.value }}>
                  {f.label}
                </option>
              ))}
            </SelectField>
          </SettingRow>
          <SettingRow label="Text size">
            <div role="group" aria-label="Text size" className="flex rounded-lg bg-muted p-0.5">
              {TEXT_SIZES.map((c) => (
                <Segment key={c.label} pressed={text === c.value} onPress={() => setTokens(['text.base'], textTokens(c.value))}>
                  {c.label}
                </Segment>
              ))}
            </div>
          </SettingRow>
          <SettingRow label="Spacing">
            <div role="group" aria-label="Spacing" className="flex rounded-lg bg-muted p-0.5">
              {SPACINGS.map((c) => (
                <Segment key={c.label} pressed={spacing === c.value} onPress={() => setTokens(['spacing.base'], spacingTokens(c.value))}>
                  {c.label}
                </Segment>
              ))}
            </div>
          </SettingRow>
          <SettingRow label="Corners">
            <div role="group" aria-label="Corners" className="flex rounded-lg bg-muted p-0.5">
              {CORNERS.map((c) => (
                <Segment
                  key={c.label}
                  pressed={corners === c.value}
                  onPress={() => setTokens(['radius.md', 'radius.lg', 'radius.xl'], cornerTokens(c.value))}
                >
                  {c.label}
                </Segment>
              ))}
            </div>
          </SettingRow>
        </SettingsCard>
      </div>

      <SettingsCard
        title={
          <span className="flex items-center justify-between gap-2">
            Marker colors
            {anyMarkerSet && (
              <Button variant="ghost" size="xs" className={RESET} onClick={resetAllMarkers}>
                Reset all colors
              </Button>
            )}
          </span>
        }
        description="Icons on the calendar and in Layers"
      >
        {markers.map((m) => (
          <SettingRow key={m.id} label={m.label}>
            {isSet(m) && (
              <Button variant="ghost" size="xs" className={RESET} onClick={() => resetMarker(m)} aria-label={`Reset ${m.label}`}>
                Reset
              </Button>
            )}
            <ColorWheel label={`${m.label} color`} value={valueOf(m).toLowerCase()} onChange={(hex) => setMarker(m, hex)} />
          </SettingRow>
        ))}
      </SettingsCard>
    </div>
  )
}
