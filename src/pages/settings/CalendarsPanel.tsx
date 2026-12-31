import type { GCalendar } from '../../api/calendar'
import type { Settings } from '../../store/settings'
import CalendarGrid from './CalendarGrid'
import type { Update } from './shared'

/**
 * Settings → Calendars. B-122: the "Time-Blocking Calendars" grid (CalendarGrid) with
 * Holds under it. Replaces B-105's list with details.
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
  if (!signedIn) {
    return <p className="text-sm text-ash-500">Sign in on the Account page first to pick calendars.</p>
  }
  if (!calendars) return <p className="text-sm text-ash-500">Loading calendars…</p>
  return <CalendarGrid calendars={calendars} settings={settings} update={update} />
}
