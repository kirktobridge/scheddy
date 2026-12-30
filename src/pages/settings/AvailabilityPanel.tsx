import { useRef, useState } from 'react'
import { format } from 'date-fns'
import { Button } from '@/components/ui/button'
import { Toggle } from '@/components/ui/toggle'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { SelectField } from '@/components/SelectField'
import HelpLabel from '../../components/HelpLabel'
import { CalendarDays, Minus, Plus, X } from 'lucide-react'
import { SettingsCard, SettingRow } from './SettingsCard'
import { DEFAULT_WINDOWS, windowKeys } from '../../lib/availability'
import { balanceAsOf, clearsCarryOver, expiryLabel } from '../../lib/leaveBalance'
import { WORK_LOCATIONS, type Settings, type WorkLocation } from '../../store/settings'
import { INPUT, PANEL_GRID, type Update } from './shared'

/**
 * Hover explainers for every Availability setting (B-47 / Plan 18). They hold
 * what the grey paragraphs under each section used to say, next to the setting
 * each sentence explains.
 */
const HELP = {
  daySegmentation:
    'Splits each day into named parts, like morning and evening. Each part counts as free or busy on its own, and the calendar, free-slot lists and metrics all use these parts.',
  dayStarts:
    'The earliest hour the day timeline shows. Free time before it is never shown, even if a part starts earlier.',
  planningHorizon:
    'How far ahead the Free view shows days: up to the last event on your horizon calendars, kept between the minimum and maximum. Mark horizon calendars in the Calendars tab.',
  minHorizon: 'The Free view always shows at least this many days, even when your horizon calendars end sooner.',
  maxHorizon: 'The Free view never shows more than this many days, however far ahead your horizon calendars go.',
  howOpen:
    'How much of a part of the day must be free for it to count as free. At 75%, an evening with a short call still counts; at 100%, any event makes it busy.',
  allDayBlock:
    "Off by default so bill reminders and birthdays don't book your day. When on, all-day events block even if they're marked Free (Google's default for all-day events). You can also turn it on per calendar with the \"All-day\" pill on the Calendars page, or override single events with keyword rules on the Metrics page.",
  workLocation:
    "Onsite (office), Hybrid (home and office) or Remote (home). Onsite and Remote count every weekday away as a PTO day, unless it's a day off. Hybrid doesn't count your home days, set below.",
  homeDays:
    "Getaway counts each weekday of a trip as a PTO day unless it's a day off (a \"Day off\" calendar on the Calendars page, e.g. the built-in US bank holidays) or a home day. Home days are picked to cost the least PTO, at most this many in each Mon–Sun week. The other weekdays you're in the office; holidays and PTO days count as office days.",
  backToBack:
    'Off: never two home days in a row, Friday to Monday included. A holiday or PTO day between them breaks the run, so Wednesday home, Thursday PTO, Friday home is fine.',
  balanceToday:
    "How many hours of PTO you have as of the start of today, like the \"as of\" balance Workday shows. It's saved with today's date: PTO you take today or later comes out of it, and everything else here counts forward from it. Leave blank to turn tracking off. These numbers stay in this browser.",
  hoursPerDay: 'How many hours of PTO it takes to cover one whole workday away.',
  carriedOver:
    'How many hours of the balance came over from last year. Those hours are used first, since they can expire.',
  accrual: 'How many hours you earn and how often: on the 1st of each month, or every two weeks on payday.',
  payDate: 'Any one payday. Hours accrue on it and every two weeks before and after it.',
  carryLimit: 'The most unused hours that move into a new year. Leave blank for no limit.',
  carryExpiry:
    'When hours carried over from last year run out. Only the month and day count: it repeats every year. They still cover PTO on that day.',
  leaveWords:
    "Future events on your own and joint calendars whose title has one of these words count as planned PTO, costed with the home-day rules. Getaway shows each trip's balance before and after, and lists trips that would leave you short last.",
} as const

/** "8:00 am", as in the B-106 picture. */
const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? 'am' : 'pm'}`

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

/** "8am", "10pm", "12:30pm" for the parts strip's ends. */
function shortTime(hhmm: string) {
  const t = minutes(hhmm)
  const h = Math.floor(t / 60)
  const m = t % 60
  return `${h % 12 === 0 ? 12 : h % 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`
}

/**
 * B-106: the parts of the day side by side, each as wide as it is long, with
 * the first start and last end under them. A picture only: the rows below it
 * hold the controls.
 */
function PartsStrip({ windows }: { windows: Settings['windows'] }) {
  const keys = windowKeys(windows).filter((k) => minutes(windows[k].end) > minutes(windows[k].start))
  if (!keys.length) return null
  const first = Math.min(...keys.map((k) => minutes(windows[k].start)))
  const last = Math.max(...keys.map((k) => minutes(windows[k].end)))
  const hhmm = (t: number) => `${Math.floor(t / 60)}:${t % 60}`
  return (
    <div data-parts-strip="" aria-hidden="true" className="pb-3">
      <div className="flex gap-1">
        {keys.map((k) => (
          <div
            key={k}
            style={{ flexGrow: minutes(windows[k].end) - minutes(windows[k].start), flexBasis: 0 }}
            className="min-w-0 truncate rounded-md bg-muted px-1 py-2 text-center text-xs font-medium capitalize text-foreground"
          >
            {k}
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted-foreground">
        <span>{shortTime(hhmm(first))}</span>
        <span>{shortTime(hhmm(last))}</span>
      </div>
    </div>
  )
}

/** Dropdown choices (B-48): the same values the sliders used to give. */
const HOURS = Array.from({ length: 24 }, (_, h) => h)
const HORIZON_DAYS = [7, 14, 21, 30, 45, 60, 90, 120, 180, 270, 365]
const PERCENTS = Array.from({ length: 21 }, (_, i) => i * 5)
/** On Hybrid there's at least one home day: 0 is what Onsite means (B-60). */
const HOME_DAYS = [1, 2, 3, 4, 5]

const LOCATION_NAMES: Record<WorkLocation, string> = { onsite: 'Onsite', hybrid: 'Hybrid', remote: 'Remote' }


/** B-104: Work and PTO is its own Settings page, cut from this panel. */
export function WorkPanel({ settings, update }: { settings: Settings; update: Update }) {
  return <AvailabilityPanel settings={settings} update={update} part="work" />
}

export default function AvailabilityPanel({
  settings,
  update,
  part = 'availability',
}: {
  settings: Settings
  update: Update
  /** Which page: day parts and the window, or work location and PTO (B-104). */
  part?: 'availability' | 'work'
}) {
  const [newWindow, setNewWindow] = useState('')
  const [adding, setAdding] = useState(false)
  // B-69: the balance date before this edit, kept across a blanked field so
  // select-all-and-retype still sees last year's date.
  const lastBalanceDate = useRef(settings.leaveBalanceDate)
  const [carryCleared, setCarryCleared] = useState(0)

  const setBalance = (v: number) => {
    const prev = settings.leaveBalanceDate || lastBalanceDate.current
    if (!Number.isFinite(v)) {
      lastBalanceDate.current = prev
      update({ leaveBalanceDate: '' })
      return
    }
    const today = format(new Date(), 'yyyy-MM-dd')
    lastBalanceDate.current = today
    if (clearsCarryOver(prev, today, settings.leaveCarriedOver)) {
      update({ leaveBalance: v, leaveBalanceDate: today, leaveCarriedOver: 0 })
      setCarryCleared((n) => n + 1)
    } else {
      update({ leaveBalance: v, leaveBalanceDate: today })
    }
  }

  const asOf = balanceAsOf(settings.leaveBalanceDate, format(new Date(), 'yyyy-MM-dd'))
  const expiry = expiryLabel(settings.leaveCarryExpiry)

  const dayStartHour =Number(settings.dayStart.split(':')[0]) || 0

  const addWindow = () => {
    const name = newWindow.trim()
    if (!name || settings.windows[name]) return
    update({ windows: { ...settings.windows, [name]: { start: '09:00', end: '10:00' } } })
    setNewWindow('')
    setAdding(false)
  }

  const removeWindow = (key: string) => {
    if (Object.keys(settings.windows).length <= 1) return
    const next = { ...settings.windows }
    delete next[key]
    update({ windows: next })
  }

  const canAddWindow = newWindow.trim() !== '' && !settings.windows[newWindow.trim()]

  return (
    <div data-testid={part === 'work' ? 'work-panels' : 'availability-panels'} className={PANEL_GRID}>
      {part === 'availability' && (<>
      <SettingsCard title="Parts of the day" description="Each part counts as free or busy on its own">
        <PartsStrip windows={settings.windows} />
        {windowKeys(settings.windows).map((key) => (
          // Sized so both times with AM/PM fit a ~24rem panel.
          <div key={key} data-day-part={key} className="flex min-h-13 items-center gap-1.5 py-2 text-sm">
            <span className="w-[4.5rem] shrink-0 truncate font-medium capitalize text-card-foreground" title={key}>
              {key}
            </span>
            <Input
              type="time"
              aria-label={`${key} starts`}
              value={settings.windows[key].start}
              onChange={(e) =>
                update({ windows: { ...settings.windows, [key]: { ...settings.windows[key], start: e.target.value } } })
              }
              className={`w-[6.25rem] shrink-0 px-1.5 py-1 ${INPUT}`}
            />
            <span className="text-muted-foreground">to</span>
            <Input
              type="time"
              aria-label={`${key} ends`}
              value={settings.windows[key].end}
              onChange={(e) =>
                update({ windows: { ...settings.windows, [key]: { ...settings.windows[key], end: e.target.value } } })
              }
              className={`w-[6.25rem] shrink-0 px-1.5 py-1 ${INPUT}`}
            />
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => removeWindow(key)}
              disabled={Object.keys(settings.windows).length <= 1}
              className="ml-auto text-muted-foreground hover:text-rose-600 dark:hover:text-rose-300"
              aria-label={`Remove ${key}`}
              title={`Remove ${key}`}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        ))}
        {adding ? (
          <div className="flex min-h-13 items-center gap-2 py-2">
            <Input
              type="text"
              autoFocus
              aria-label="New part name"
              value={newWindow}
              onChange={(e) => setNewWindow(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') addWindow()
                else if (e.key === 'Escape') {
                  setAdding(false)
                  setNewWindow('')
                }
              }}
              placeholder="Name, e.g. lunch"
              className={`flex-1 px-2 py-1 text-sm ${INPUT}`}
            />
            <Button variant="outline" size="sm" onClick={addWindow} disabled={!canAddWindow}>
              Add
            </Button>
          </div>
        ) : (
          <SettingRow label="Need another part, like lunch?" help={HELP.daySegmentation}>
            <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
              Add part
            </Button>
          </SettingRow>
        )}
        <div className="pt-3">
          <Button
            variant="link"
            size="xs"
            onClick={() => update({ windows: { ...DEFAULT_WINDOWS } })}
            className="h-auto px-0 font-normal text-muted-foreground underline"
          >
            Reset to morning, afternoon and evening
          </Button>
        </div>
      </SettingsCard>

      <div className="space-y-5">
        <SettingsCard title="What counts as free">
          <SelectRow
            label="A part must be at least"
            help={HELP.howOpen}
            value={Math.round(settings.freeThreshold * 100)}
            options={PERCENTS}
            format={(v) => `${v}%`}
            onChange={(v) => update({ freeThreshold: v / 100 })}
          />
          <CheckRow
            label="All-day events block time"
            help={HELP.allDayBlock}
            checked={settings.blockAllDayEvents}
            onChange={(v) => update({ blockAllDayEvents: v })}
          />
          <SelectRow
            label="Day starts at"
            help={HELP.dayStarts}
            value={dayStartHour}
            options={HOURS}
            format={hourLabel}
            onChange={(v) => update({ dayStart: `${String(v).padStart(2, '0')}:00` })}
          />
        </SettingsCard>

        <SettingsCard
          title={<HelpLabel help={HELP.planningHorizon}>How far ahead to look</HelpLabel>}
          description="Up to the last event on your horizon calendars, within these limits"
        >
          <SelectRow
            label="At least"
            help={HELP.minHorizon}
            value={settings.minHorizonDays}
            options={HORIZON_DAYS.filter((d) => d < settings.maxHorizonDays)}
            format={(v) => `${v} days`}
            onChange={(v) => update({ minHorizonDays: v })}
          />
          <SelectRow
            label="At most"
            help={HELP.maxHorizon}
            value={settings.maxHorizonDays}
            options={HORIZON_DAYS.filter((d) => d > settings.minHorizonDays)}
            format={(v) => `${v} days`}
            onChange={(v) => update({ maxHorizonDays: v })}
          />
        </SettingsCard>
      </div>
      </>)}

      {part === 'work' && (<>
      <div className="space-y-5">
      <SettingsCard title="Where you work">
        <SettingRow label="Location" help={HELP.workLocation}>
          <div role="group" aria-label="Where you work" className="flex gap-0.5 rounded-lg bg-muted p-0.5">
            {WORK_LOCATIONS.map((loc) => (
              <Segment
                key={loc}
                pressed={settings.workLocation === loc}
                onPress={() =>
                  update(
                    loc === 'hybrid' && settings.homeDaysPerWeek === 0
                      ? { workLocation: loc, homeDaysPerWeek: 1 }
                      : { workLocation: loc },
                  )
                }
              >
                {LOCATION_NAMES[loc]}
              </Segment>
            ))}
          </div>
        </SettingRow>
        {settings.workLocation === 'hybrid' && (
          <>
            <SettingRow label="Home days a week" help={HELP.homeDays}>
              <div role="group" aria-label="Home days per week" className={`flex items-center ${INPUT}`}>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Fewer home days"
                  disabled={settings.homeDaysPerWeek <= HOME_DAYS[0]}
                  onClick={() => update({ homeDaysPerWeek: settings.homeDaysPerWeek - 1 })}
                >
                  <Minus aria-hidden="true" />
                </Button>
                <span data-testid="home-days" aria-live="polite" className="min-w-8 text-center tabular-nums">
                  {settings.homeDaysPerWeek === 0 ? 'None' : settings.homeDaysPerWeek}
                </span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="More home days"
                  disabled={settings.homeDaysPerWeek >= HOME_DAYS[HOME_DAYS.length - 1]}
                  onClick={() => update({ homeDaysPerWeek: Math.max(HOME_DAYS[0], settings.homeDaysPerWeek + 1) })}
                >
                  <Plus aria-hidden="true" />
                </Button>
              </div>
            </SettingRow>
            {/* B-68: with no home days (an old saved "None") there's no run to break. */}
            {settings.homeDaysPerWeek > 0 && (
              <CheckRow
                label="Home days can be back to back"
                help={HELP.backToBack}
                checked={settings.homeDaysBackToBack}
                onChange={(v) => update({ homeDaysBackToBack: v })}
              />
            )}
          </>
        )}
      </SettingsCard>

      <SettingsCard title="Carrying over" description="Carried hours are used first, since they can expire">
        <NumberRow
          key={`carried-${carryCleared}`}
          label="From last year"
          name="Hours carried over from last year"
          help={HELP.carriedOver}
          value={settings.leaveCarriedOver}
          onChange={(v) => update({ leaveCarriedOver: Number.isFinite(v) ? Math.max(0, v) : 0 })}
        />
        <SettingRow label="Most you can carry" help={HELP.carryLimit}>
          <Input
            type="text"
            inputMode="decimal"
            placeholder="No limit"
            aria-label="Hours that carry into a new year"
            value={settings.leaveCarryLimit}
            onChange={(e) => update({ leaveCarryLimit: e.target.value })}
            className={`w-24 px-2 py-1 ${INPUT}`}
          />
          <Hours />
        </SettingRow>
        <SettingRow label="Expires every year on" help={HELP.carryExpiry}>
          {/* B-68: shows "Mar 31"; an invisible date input on top still
              opens the browser's calendar and stores yyyy-MM-dd. */}
          <span
            className={`relative inline-flex items-center gap-1.5 px-2 py-1 focus-within:ring-2 focus-within:ring-ring ${INPUT}`}
          >
            <span data-testid="carry-expiry-text" className={expiry ? '' : 'text-muted-foreground'}>
              {expiry ? expiry.replace(/, every year$/, '') : 'Not set'}
            </span>
            <CalendarDays aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
            <Input
              type="date"
              aria-label="Carryover expiration date"
              value={settings.leaveCarryExpiry}
              onChange={(e) => update({ leaveCarryExpiry: e.target.value })}
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker?.()
                } catch {
                  // Not allowed here (e.g. no user gesture): the native field still works.
                }
              }}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </span>
        </SettingRow>
      </SettingsCard>
      </div>

      <div className="space-y-5">
      <SettingsCard
        title="PTO balance"
        description={asOf ? <span data-testid="balance-as-of">As of {asOf}</span> : 'Not tracked: type a balance to start'}
      >
        <NumberRow
          label="Balance"
          name="PTO balance (hours)"
          help={HELP.balanceToday}
          value={settings.leaveBalanceDate ? settings.leaveBalance : NaN}
          onChange={setBalance}
        />
        {carryCleared > 0 && (
          <p role="status" className="py-2 text-xs text-muted-foreground">
            Carried-over hours cleared for the new year.
          </p>
        )}
        <NumberRow
          label="Hours in a workday"
          help={HELP.hoursPerDay}
          value={settings.leaveHoursPerDay}
          onChange={(v) => update({ leaveHoursPerDay: Number.isFinite(v) && v > 0 ? Math.min(24, v) : 8 })}
        />
      </SettingsCard>

      <SettingsCard title="How it builds up">
        <SettingRow label="You earn" help={HELP.accrual}>
          <Input
            type="number"
            step="0.01"
            min={0}
            aria-label="Hours accrued each period"
            value={settings.leaveAccrualAmount}
            onChange={(e) => update({ leaveAccrualAmount: Math.max(0, Number(e.target.value) || 0) })}
            className={`w-24 px-2 py-1 ${INPUT}`}
          />
          <Hours />
        </SettingRow>
        <SettingRow label="Every">
          <div role="group" aria-label="Accrual period" className="flex gap-0.5 rounded-lg bg-muted p-0.5">
            <Segment pressed={settings.leaveAccrualPeriod === 'month'} onPress={() => update({ leaveAccrualPeriod: 'month' })}>
              Month
            </Segment>
            <Segment
              pressed={settings.leaveAccrualPeriod === 'biweekly'}
              onPress={() => update({ leaveAccrualPeriod: 'biweekly' })}
            >
              Two weeks
            </Segment>
          </div>
        </SettingRow>
        {settings.leaveAccrualPeriod === 'biweekly' && (
          <SettingRow label="Pay date" help={HELP.payDate}>
            <Input
              type="date"
              aria-label="Pay date"
              value={settings.leaveAccrualStart}
              onChange={(e) => update({ leaveAccrualStart: e.target.value })}
              className={`px-2 py-1 ${INPUT}`}
            />
          </SettingRow>
        )}
      </SettingsCard>

      <SettingsCard
        title="Finding PTO on your calendar"
        description="Future events with these words count as planned PTO"
      >
        <SettingRow label="Words" help={HELP.leaveWords}>
          <Input
            type="text"
            aria-label="Words that mark PTO"
            value={settings.leaveWords}
            onChange={(e) => update({ leaveWords: e.target.value })}
            className={`w-56 px-2 py-1 ${INPUT}`}
          />
        </SettingRow>
      </SettingsCard>
      </div>
      </>)}
    </div>
  )
}

/**
 * A dropdown row with an explained label. A saved value that isn't one of the
 * options still shows as its own option, so nothing jumps.
 */
function SelectRow({
  label,
  help,
  value,
  options,
  format,
  onChange,
}: {
  label: string
  help: string
  value: number
  options: number[]
  format: (v: number) => string
  onChange: (v: number) => void
}) {
  const all = options.includes(value) ? options : [...options, value].sort((a, b) => a - b)
  return (
    <SettingRow label={label} help={help}>
      <SelectField
        aria-label={label}
        value={value}
        onValueChange={(v) => onChange(Number(v))}
        className={`px-2 py-1 tabular-nums ${INPUT}`}
      >
        {all.map((v) => (
          <option key={v} value={v}>
            {format(v)}
          </option>
        ))}
      </SelectField>
    </SettingRow>
  )
}

/** A checkbox row with an explained label. */
function CheckRow({
  label,
  help,
  checked,
  onChange,
}: {
  label: string
  help: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <SettingRow label={label} help={help}>
      <Switch aria-label={label} checked={checked} onCheckedChange={onChange} />
    </SettingRow>
  )
}

/** A decimal input; blank reports NaN. Keeps the typed text while editing. */
function NumberRow({
  label,
  name = label,
  help,
  value,
  onChange,
}: {
  label: string
  /** Accessible name, when the visible label is shorter (B-106). */
  name?: string
  help: string
  value: number
  onChange: (v: number) => void
}) {
  const [text, setText] = useState(Number.isFinite(value) ? String(value) : '')
  return (
    <SettingRow label={label} help={help}>
      <Input
        type="text"
        inputMode="decimal"
        aria-label={name}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          const t = e.target.value.trim()
          onChange(t === '' ? NaN : Number(t))
        }}
        className={`w-24 px-2 py-1 ${INPUT}`}
      />
      <Hours />
    </SettingRow>
  )
}

/** The grey "hours" after a box (B-106). */
function Hours() {
  return <span className="w-10 text-sm text-muted-foreground">hours</span>
}

/**
 * B-106: one choice in a muted segmented box (Onsite / Hybrid / Remote,
 * Month / Two weeks). Picked = card fill and a shadow, as in the picture;
 * screen readers get a pressed button.
 */
function Segment({ pressed, onPress, children }: { pressed: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Toggle
      type="button"
      size="sm"
      pressed={pressed}
      onPressedChange={onPress}
      // Off text is slate-600 / dark slate-300: muted-foreground is under 4.5:1 on the muted fill (B-95).
      className="h-7 rounded-md px-2.5 font-normal text-slate-600 hover:text-foreground dark:text-slate-300 data-[state=on]:bg-background data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:shadow-sm"
    >
      {children}
    </Toggle>
  )
}
