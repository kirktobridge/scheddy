import { useState } from 'react'
import { ChevronDown, ChevronRight, Info } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { SelectField } from '@/components/SelectField'
import type { GCalendar } from '../../api/calendar'
import HelpLabel from '../../components/HelpLabel'
import Section from '../../components/Section'
import {
  CALENDAR_GROUPS,
  allDayOn,
  blocksAny,
  calendarGroup,
  calendarRoleNames,
  partnerLabel,
  toggleAllDay,
  toggleBlocking,
  toggleDayEvents,
  toggleDayOff,
  toggleHoliday,
  toggleHorizon,
  toggleJoint,
  togglePartnerBlocking,
  togglePartnerWork,
  toggleWork,
  type CalendarGroup,
} from '../../lib/calendarRoles'
import { BUILTIN_CALENDARS, isBuiltinCalendar } from '../../lib/builtinCalendars'
import { getColor } from '../../lib/designTokens'
import type { Settings } from '../../store/settings'
import { INPUT, PANEL_GRID, type Update } from './shared'

/** One role switch in the details panel. */
type Role = {
  key: string
  label: string
  help: string
  active: (id: string) => boolean
  disabled: (id: string) => boolean
  toggle: (id: string) => void
}

/** A built-in calendar's events are never busy time, so only these apply (B-50). */
const BUILTIN_ROLES = new Set(['holiday', 'dayOff'])

/** The partner group's tint (B-105): rare, deliberate color, readable text on it in both themes. */
export const PARTNER_GROUP = 'rounded-lg bg-rose-50 dark:bg-rose-950/40'
export const PARTNER_HEADING = 'text-rose-700 dark:text-rose-300'

/**
 * B-105: Settings → Calendars as a list with details. The list is grouped by
 * what each calendar does (calendarGroup), names its roles under its name,
 * and has a search box above it. Clicking a row shows its switches beside the
 * list. Replaces B-79's table.
 */
export default function CalendarsPanel({
  signedIn,
  calendars,
  settings,
  update,
}: {
  signedIn: boolean
  calendars: GCalendar[] | null
  settings: Settings
  update: Update
}) {
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // "Not used" starts closed. Ephemeral (not persisted).
  const [unusedOpen, setUnusedOpen] = useState(false)

  if (!signedIn) {
    return <p className="text-sm text-ash-500">Sign in on the Account page first to pick calendars.</p>
  }
  if (!calendars) return <p className="text-sm text-ash-500">Loading calendars…</p>

  const rel = settings.relationshipMode
  const partner = partnerLabel(settings)
  const has = (
    field:
      | 'blockingCalendarIds'
      | 'workCalendarIds'
      | 'holidayCalendarIds'
      | 'dayOffCalendarIds'
      | 'dayEventCalendarIds'
      | 'horizonCalendarIds'
      | 'partnerBlockingCalendarIds'
      | 'partnerWorkCalendarIds'
      | 'jointCalendarIds',
    id: string,
  ) => settings[field].includes(id)

  const youRoles: Role[] = [
    {
      key: 'blocking',
      label: 'Blocks time',
      help: 'Events here mark you busy.',
      active: (id) => has('blockingCalendarIds', id),
      disabled: () => false,
      toggle: (id) => update(toggleBlocking(settings, id)),
    },
    {
      key: 'work',
      label: 'Work',
      help: 'Still busy, but evenings with only work read "free after work" on the calendar. Needs Blocks time.',
      active: (id) => has('workCalendarIds', id),
      disabled: (id) => !has('blockingCalendarIds', id),
      toggle: (id) => update(toggleWork(settings, id)),
    },
    {
      key: 'holiday',
      label: 'Holiday',
      help: 'Adds notes like "2 days before Memorial Day". Tip: subscribe to "Holidays in United States" in Google Calendar.',
      active: (id) => has('holidayCalendarIds', id),
      disabled: () => false,
      toggle: (id) => update(toggleHoliday(settings, id)),
    },
    {
      key: 'dayOff',
      label: 'Day off',
      help: "Its all-day events are days you don't work; Getaway doesn't count them as PTO.",
      active: (id) => has('dayOffCalendarIds', id),
      disabled: () => false,
      toggle: (id) => update(toggleDayOff(settings, id)),
    },
    {
      key: 'dayEvents',
      label: 'Show events',
      help: "Lists this calendar's events in the selected day's schedule.",
      active: (id) => has('dayEventCalendarIds', id),
      disabled: () => false,
      toggle: (id) => update(toggleDayEvents(settings, id)),
    },
    {
      key: 'horizon',
      label: 'Sets the horizon',
      help: 'The latest event here sets how far ahead the calendar looks, within the min and max in Availability.',
      active: (id) => has('horizonCalendarIds', id),
      disabled: () => false,
      toggle: (id) => update(toggleHorizon(settings, id)),
    },
    {
      key: 'allDay',
      label: 'All-day events block',
      help: 'Counts this calendar’s all-day events as busy (e.g. a "Vacation" day), even with the global all-day setting off. Needs a role that blocks time.',
      active: (id) => allDayOn(settings, id),
      disabled: (id) => settings.blockAllDayEvents || !blocksAny(settings, id),
      toggle: (id) => update(toggleAllDay(settings, id)),
    },
  ]
  const partnerRoles: Role[] = [
    {
      key: 'pBlocking',
      label: `${partner} is busy`,
      help: `${partner}'s calendars; used to find time you're both free and to space out date picks.`,
      active: (id) => has('partnerBlockingCalendarIds', id),
      disabled: () => false,
      toggle: (id) => update(togglePartnerBlocking(settings, id)),
    },
    {
      key: 'pWork',
      label: `${partner}'s work`,
      help: `Drives the "off work" layer on the calendar. Needs ${partner} is busy.`,
      active: (id) => has('partnerWorkCalendarIds', id),
      disabled: (id) => !has('partnerBlockingCalendarIds', id),
      toggle: (id) => update(togglePartnerWork(settings, id)),
    },
    {
      key: 'joint',
      label: 'Joint',
      help: 'Shared events that block both of you (e.g. a couples calendar).',
      active: (id) => has('jointCalendarIds', id),
      disabled: () => false,
      toggle: (id) => update(toggleJoint(settings, id)),
    },
  ]

  const groupLabel: Record<CalendarGroup, string> = {
    yours: 'Yours',
    partner: `You and ${partner}`,
    holidays: 'Holidays and days off',
    unused: 'Not used',
  }

  const q = query.trim().toLowerCase()
  // Built-in calendars (B-50) are rows like any other, after the Google ones.
  const all = [...calendars, ...BUILTIN_CALENDARS]
  const shown = q ? all.filter((c) => c.summary.toLowerCase().includes(q)) : all
  const groups = CALENDAR_GROUPS.map((key) => ({
    key,
    cals: shown.filter((c) => calendarGroup(settings, c.id) === key),
  })).filter((g) => g.cals.length > 0)
  const ordered = groups.flatMap((g) => g.cals)
  // The picked row stays picked when a switch moves it to another group; when
  // the search hides it, the details follow the first match instead.
  const selected = ordered.find((c) => c.id === selectedId) ?? ordered[0] ?? null

  // Quick-block holds (B-07) go to a calendar you can write to.
  const writable = calendars.filter((c) => c.accessRole === 'owner' || c.accessRole === 'writer')
  const holdFallback = settings.blockingCalendarIds.find((id) => writable.some((c) => c.id === id)) ?? writable[0]?.id ?? ''

  const row = (cal: GCalendar) => {
    const roles = calendarRoleNames(settings, cal.id)
    const isSel = selected?.id === cal.id
    return (
      <li key={cal.id}>
        <button
          type="button"
          data-calendar-row={cal.id}
          aria-pressed={isSel}
          onClick={() => setSelectedId(cal.id)}
          className={`flex w-full items-start gap-3 rounded-md px-3 py-2 text-left transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none ${
            // bg-accent, not bg-muted: muted is the card's own grey in the dark theme.
            isSel ? 'bg-accent' : 'hover:bg-accent/60'
          }`}
        >
          <span
            aria-hidden
            className="mt-1.5 size-2.5 shrink-0 rounded-sm"
            style={{ backgroundColor: cal.backgroundColor ?? getColor(settings, 'calendar.fallback') }}
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-foreground">{cal.summary}</span>
            <span className="block text-xs text-muted-foreground">{roles.length ? roles.join(', ') : 'No roles'}</span>
          </span>
          <ChevronRight aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground" />
        </button>
      </li>
    )
  }

  const switchRow = (cal: GCalendar, r: Role) => (
    <div key={r.key} className="flex items-center justify-between gap-3 border-b border-border py-2.5 last:border-b-0">
      <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
        {r.label}
        <HelpLabel help={r.help} className="leading-none">
          <Info aria-label={`About ${r.label}`} className="size-3.5 text-muted-foreground" />
        </HelpLabel>
      </span>
      <Switch
        aria-label={`${cal.summary} — ${r.label}`}
        checked={r.active(cal.id)}
        disabled={r.disabled(cal.id)}
        onCheckedChange={() => r.toggle(cal.id)}
      />
    </div>
  )

  const builtin = selected ? isBuiltinCalendar(selected.id) : false

  return (
    <div className={PANEL_GRID}>
      <div className="space-y-5">
        <Section title="Calendars">
          <Input
            type="text"
            aria-label="Search calendars"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search calendars…"
            className={`w-full px-3 py-2 text-sm ${INPUT}`}
          />
          {shown.length === 0 ? (
            <p className="text-sm text-muted-foreground">No calendars match "{query}".</p>
          ) : (
            <div className="space-y-3" data-testid="calendar-list">
              {groups.map((g) => {
                // A search opens every group, so a match in "Not used" shows too.
                const open = g.key !== 'unused' || unusedOpen || q !== ''
                const headingId = `cal-group-${g.key}`
                return (
                  <div
                    key={g.key}
                    role="group"
                    aria-labelledby={headingId}
                    data-group={g.key}
                    className={g.key === 'partner' ? `${PARTNER_GROUP} p-1` : ''}
                  >
                    {g.key === 'unused' ? (
                      <button
                        id={headingId}
                        type="button"
                        aria-expanded={open}
                        onClick={() => setUnusedOpen((v) => !v)}
                        className="flex items-center gap-1 rounded px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                      >
                        {open ? <ChevronDown aria-hidden className="size-3.5" /> : <ChevronRight aria-hidden className="size-3.5" />}
                        {groupLabel[g.key]} ({g.cals.length})
                      </button>
                    ) : (
                      <h3
                        id={headingId}
                        className={`px-3 py-1 text-xs font-medium ${g.key === 'partner' ? PARTNER_HEADING : 'text-muted-foreground'}`}
                      >
                        {groupLabel[g.key]}
                      </h3>
                    )}
                    {open && <ul>{g.cals.map(row)}</ul>}
                  </div>
                )
              })}
            </div>
          )}
        </Section>

        <Section title="Holds">
          <label className="flex items-center justify-between gap-2 text-sm text-ash-700 dark:text-ash-300">
            Add holds to
            <SelectField
              value={settings.holdTargetCalendarId || holdFallback}
              onValueChange={(v) => update({ holdTargetCalendarId: v })}
              className={`max-w-[60%] truncate px-2 py-1 ${INPUT}`}
            >
              {writable.length === 0 && <option value="">(no writable calendars)</option>}
              {writable.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.summary}
                </option>
              ))}
            </SelectField>
          </label>
          <label className="flex items-center justify-between gap-2 text-sm text-ash-700 dark:text-ash-300">
            Hold title
            <Input
              type="text"
              value={settings.holdEventTitle}
              onChange={(e) => update({ holdEventTitle: e.target.value })}
              placeholder="Hold"
              className={`w-44 px-2 py-1 text-sm ${INPUT}`}
            />
          </label>
          <p className="text-xs text-ash-500">
            "Hold" on a free slot in the day card blocks that time on your calendar. You can change the title, calendar
            and times before saving. Holds count as busy so the time stays protected.
          </p>
        </Section>
      </div>

      {selected && (
        <Section
          title={selected.summary}
          // B-121: sticks below the fixed top bar (h-14) while the window scrolls; a panel
          // taller than the window scrolls inside itself.
          className="xl:sticky xl:top-[4.5rem] xl:max-h-[calc(100dvh-5.5rem)] xl:overflow-y-auto"
          action={
            <p className="text-xs text-muted-foreground">
              {builtin ? 'Built into Scheddy: only Holiday and Day off apply' : 'From your Google account'}
            </p>
          }
        >
          <div role="group" aria-label={`${selected.summary} roles`}>
            {youRoles.filter((r) => !builtin || BUILTIN_ROLES.has(r.key)).map((r) => switchRow(selected, r))}
            {rel && !builtin && (
              <>
                <h3 className={`border-b border-border pt-4 pb-2 text-xs font-medium ${PARTNER_HEADING}`}>
                  {groupLabel.partner}
                </h3>
                {partnerRoles.map((r) => switchRow(selected, r))}
              </>
            )}
          </div>
        </Section>
      )}
    </div>
  )
}
