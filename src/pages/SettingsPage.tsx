import { useEffect, useState } from 'react'
import { Briefcase, CalendarDays, CircleDot, Clock, Heart, Paintbrush, Shield, User, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { hasEverSignedIn, signIn, signOut } from '../auth/google'
import { listCalendars, type GCalendar } from '../api/calendar'
import { isMockMode } from '../api/mock'
import { useSettings } from '../store/settings'
import { ErrorBanner } from '../components/Banner'
import AccountPanel from './settings/AccountPanel'
import AppearancePanel from './settings/AppearancePanel'
import CalendarsPanel from './settings/CalendarsPanel'
import AvailabilityPanel, { WorkPanel } from './settings/AvailabilityPanel'
import MetricsPanel from './settings/MetricsPanel'
import RelationshipPanel from './settings/RelationshipPanel'
import BudgetsPanel from './settings/BudgetsPanel'
import type { SettingsTab } from '../lib/hashRoute'

type CatKey = SettingsTab

/** B-104: the menu in three groups, lucide icons instead of emoji. */
const GROUPS: { title: string; items: { key: CatKey; label: string; Icon: LucideIcon }[] }[] = [
  {
    title: 'Your time',
    items: [
      { key: 'calendars', label: 'Calendars', Icon: CalendarDays },
      { key: 'availability', label: 'Availability', Icon: Clock },
      { key: 'work', label: 'Work and PTO', Icon: Briefcase },
    ],
  },
  {
    title: 'What matters to you',
    items: [
      { key: 'budgets', label: 'Budgets', Icon: Shield },
      { key: 'metrics', label: 'Metrics', Icon: CircleDot },
      { key: 'relationship', label: 'Relationship', Icon: Heart },
    ],
  },
  {
    title: 'App',
    items: [
      { key: 'appearance', label: 'Appearance', Icon: Paintbrush },
      { key: 'account', label: 'Account and backup', Icon: User },
    ],
  },
]

/** "You and Robin" with relationship mode on; plain "Relationship" when off. */
export function relationshipLabel(on: boolean, partnerName: string): string {
  return on ? `You and ${partnerName.trim() || 'partner'}` : 'Relationship'
}

interface Props {
  /** The open tab, from `#/settings/<tab>` (B-43). Null = none picked yet. */
  tab?: CatKey | null
  /** Switch tab; App keeps the URL in step. Omitted = local state only. */
  onTab?: (tab: CatKey | null) => void
}

export default function SettingsPage({ tab, onTab }: Props = {}) {
  const [settings, update] = useSettings()
  const [signedIn, setSignedIn] = useState(hasEverSignedIn())
  const [calendars, setCalendars] = useState<GCalendar[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [localActive, setLocalActive] = useState<CatKey | null>(null)
  const controlled = onTab !== undefined
  const active = controlled ? (tab ?? null) : localActive
  const setActive = controlled ? onTab : setLocalActive

  const loadCalendars = async () => {
    try {
      setCalendars(await listCalendars())
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  // Demo data needs no Google account, so the calendar matrix shows its mock
  // calendars (and the built-in one, B-50) without signing in.
  const mock = isMockMode()
  const hasCalendars = signedIn || mock

  useEffect(() => {
    if (hasCalendars) void loadCalendars()
  }, [hasCalendars])

  const handleSignIn = async () => {
    setBusy(true)
    setError(null)
    try {
      await signIn()
      setSignedIn(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const handleSignOut = async () => {
    await signOut()
    setSignedIn(false)
    setCalendars(null)
  }

  const blockingCalendars = calendars?.filter((c) => settings.blockingCalendarIds.includes(c.id)) ?? null

  const renderPanel = (key: CatKey) => {
    switch (key) {
      case 'account':
        return (
          <AccountPanel
            settings={settings}
            update={update}
            signedIn={signedIn}
            busy={busy}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
          />
        )
      case 'appearance':
        return <AppearancePanel settings={settings} update={update} />
      case 'calendars':
        return (
          <CalendarsPanel signedIn={hasCalendars} calendars={calendars} settings={settings} update={update} />
        )
      case 'availability':
        return <AvailabilityPanel settings={settings} update={update} />
      case 'work':
        return <WorkPanel settings={settings} update={update} />
      case 'metrics':
        return <MetricsPanel settings={settings} update={update} blockingCalendars={blockingCalendars} />
      case 'budgets':
        return <BudgetsPanel settings={settings} update={update} />
      case 'relationship':
        return <RelationshipPanel settings={settings} update={update} calendars={calendars} />
    }
  }

  // B-104: opens on Calendars; before the first sign-in (and outside demo mode), on Account and backup.
  const desktopActive = active ?? (hasCalendars ? 'calendars' : 'account')
  const relLabel = relationshipLabel(settings.relationshipMode, settings.partnerName)
  const CATEGORIES = GROUPS.flatMap((g) => g.items).map((c) =>
    c.key === 'relationship' ? { ...c, label: relLabel } : c,
  )
  const groups = GROUPS.map((g) => ({
    ...g,
    items: g.items.map((c) => (c.key === 'relationship' ? { ...c, label: relLabel } : c)),
  }))

  return (
    <div>
      {/* Mobile: drill-down list → subpage */}
      <div className="lg:hidden">
        {active === null ? (
          <>
            <h1 className="mb-4 text-xl font-bold">Settings</h1>
            <div className="space-y-1">
              {CATEGORIES.map((c) => (
                <Button
                  key={c.key}
                  variant="ghost"
                  onClick={() => setActive(c.key)}
                  className="h-auto w-full justify-start gap-3 rounded-lg bg-white px-4 py-3 text-left font-normal shadow-sm dark:bg-slate-800 dark:shadow-none"
                >
                  <c.Icon aria-hidden className="size-5" />
                  <span className="font-medium text-slate-800 dark:text-slate-200">{c.label}</span>
                  <span className="ml-auto text-slate-400">›</span>
                </Button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="mb-4 flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setActive(null)}
                className="-ml-1 px-2 font-normal text-emerald-600 dark:text-emerald-400"
              >
                ‹ Back
              </Button>
              <h1 className="text-xl font-bold">{CATEGORIES.find((c) => c.key === active)?.label}</h1>
            </div>
            {error && <div className="mb-4"><ErrorBanner message={error} /></div>}
            {renderPanel(active)}
          </>
        )}
      </div>

      {/* Desktop: sub-nav + detail pane */}
      {/* B-104: menu and panels centered as one group; panels cap at two ~380px columns. */}
      <div data-testid="settings-frame" className="hidden lg:mx-auto lg:flex lg:w-fit lg:max-w-full lg:gap-8">
        <nav aria-label="Settings" className="w-56 shrink-0">
          <h1 className="mb-4 text-xl font-bold">Settings</h1>
          {groups.map((g) => (
            <div key={g.title} role="group" aria-label={g.title} className="mb-4 space-y-1">
              <h2 className="px-3 pb-1 text-xs font-medium text-muted-foreground">{g.title}</h2>
              {g.items.map((c) => (
                <Button
                  key={c.key}
                  variant="ghost"
                  aria-current={desktopActive === c.key ? 'page' : undefined}
                  onClick={() => setActive(c.key)}
                  className={`h-auto w-full justify-start gap-3 rounded-lg px-3 py-2 text-left ${
                    desktopActive === c.key ? 'bg-muted font-medium text-foreground' : 'font-normal text-muted-foreground'
                  }`}
                >
                  <c.Icon aria-hidden className={`size-4 ${c.key === 'relationship' && desktopActive === c.key ? 'text-rose-600 dark:text-rose-400' : ''}`} />
                  {c.label}
                </Button>
              ))}
            </div>
          ))}
        </nav>
        <div className="min-w-0 flex-1 space-y-5 xl:min-w-[calc(48rem+1.25rem)]">
          <h2 className="text-xl font-semibold">{CATEGORIES.find((c) => c.key === desktopActive)?.label}</h2>
          {error && <ErrorBanner message={error} />}
          {renderPanel(desktopActive)}
        </div>
      </div>
    </div>
  )
}
