import type { GCalendar } from '../../api/calendar'
import HelpLabel from '../../components/HelpLabel'
import Section from '../../components/Section'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { SelectField } from '@/components/SelectField'
import { resolveDateRule } from '../../lib/relationship'
import type { Settings } from '../../store/settings'
import { RankPriority } from './MetricsPanel'
import { INPUT, PANEL_GRID, type Update } from './shared'

const DATE_RULE_HELP =
  "Which rule's events count as dates. Its keyword and calendars decide what matches (edit them under Metrics → Metric keywords)."

/**
 * You and [partner] (B-104): every relationship setting on one page. Overlap
 * and Date picking moved here from Metrics. Mode off → only its switch.
 */
export default function RelationshipPanel({
  settings,
  update,
  calendars,
}: {
  settings: Settings
  update: Update
  calendars: GCalendar[] | null
}) {
  // Calendars a date can be written to (you must be able to edit them).
  const writable = (calendars ?? []).filter((c) => c.accessRole === 'owner' || c.accessRole === 'writer')
  const targetFallback = settings.jointCalendarIds[0] ?? settings.blockingCalendarIds[0] ?? ''
  const rel = settings.relationshipMode
  const partner = settings.partnerName || 'partner'
  const dateRule = resolveDateRule(settings.metricRules, settings.dateRuleId)
  return (
    <div className={PANEL_GRID}>
      <Section title="Relationship mode">
        <label className="flex items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-300">
          Enable relationship mode
          <Switch
            checked={settings.relationshipMode}
            onCheckedChange={(checked) => update({ relationshipMode: checked })}
          />
        </label>
        <p className="text-xs text-slate-500">
          Adds "off days", "overlap", and "date" overlays to the calendar, plus a partner/joint calendar section on
          the Calendars page.
        </p>
        {rel && (
          <label className="flex items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-300">
            Partner name
            <Input
              type="text"
              value={settings.partnerName}
              onChange={(e) => update({ partnerName: e.target.value })}
              placeholder="Partner"
              className={`w-40 px-2 py-1 text-sm ${INPUT}`}
            />
          </label>
        )}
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
        <Section title="Book a date">
          <label className="flex items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-300">
            Add dates to
            <SelectField
              value={settings.dateTargetCalendarId || targetFallback}
              onValueChange={(v) => update({ dateTargetCalendarId: v })}
              className={`max-w-[60%] truncate px-2 py-1 ${INPUT}`}
            >
              {writable.length === 0 && <option value="">(sign in to pick a calendar)</option>}
              {writable.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.summary}
                </option>
              ))}
            </SelectField>
          </label>
          <label className="flex items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-300">
            Event title
            <Input
              type="text"
              value={settings.dateEventTitle}
              onChange={(e) => update({ dateEventTitle: e.target.value })}
              placeholder="Date"
              className={`w-44 px-2 py-1 text-sm ${INPUT}`}
            />
          </label>
          <p className="text-xs text-slate-500">
            "Plan date" on a day creates a {settings.dateMinHours}h event in your shared free window. Keep a date keyword
            in the title so that week stops being suggested. Booking needs calendar write access — if it fails, sign out
            and back in on the Account page to grant it.
          </p>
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
            back-to-back. A week that already has a matching event is skipped (edit keyword rules under Metrics).
          </p>
          <p className="text-xs text-slate-500">
            How often you'd like a date is that rule's <strong>Rhythm</strong> under Metrics (e.g. every 14 days).
          </p>
        </Section>
      )}
    </div>
  )
}
