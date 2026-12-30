import { useRef, useState } from 'react'
import { format } from 'date-fns'
import { Button } from '@/components/ui/button'
import { Toggle } from '@/components/ui/toggle'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { SelectField } from '@/components/SelectField'
import HelpLabel from '../../components/HelpLabel'
import Section from '../../components/Section'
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

/** Dropdown choices (B-48): the same values the sliders used to give. */
const HOURS = Array.from({ length: 24 }, (_, h) => h)
const HORIZON_DAYS = [7, 14, 21, 30, 45, 60, 90, 120, 180, 270, 365]
const PERCENTS = Array.from({ length: 21 }, (_, i) => i * 5)
/** On Hybrid there's at least one home day: 0 is what Onsite means (B-60). */
const HOME_DAYS = [1, 2, 3, 4, 5]

const LOCATION_NAMES: Record<WorkLocation, string> = { onsite: 'Onsite', hybrid: 'Hybrid', remote: 'Remote' }

/** 16px line icons for the work-location toggle: office, house + office, house. */
function LocationIcon({ loc }: { loc: WorkLocation }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {loc === 'onsite' && (
        <>
          <rect x="5" y="3" width="14" height="18" rx="1" />
          <path d="M9 7h1M14 7h1M9 11h1M14 11h1M10 21v-4h4v4" />
        </>
      )}
      {loc === 'hybrid' && (
        <>
          <rect x="12" y="3" width="9" height="18" rx="1" />
          <path d="M15 7h3M15 11h3M15 15h3M2 21v-7l4.5-4 4.5 4v7z" />
        </>
      )}
      {loc === 'remote' && <path d="M4 21v-9l8-7 8 7v9zM10 21v-5h4v5" />}
    </svg>
  )
}


const ROW ='flex items-center justify-between gap-2 text-sm text-slate-700 dark:text-slate-300'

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
      <Section title={<HelpLabel help={HELP.daySegmentation}>Day segmentation</HelpLabel>}>
        {windowKeys(settings.windows).map((key) => (
          <div key={key} className="flex items-center gap-2 text-sm">
            <span className="w-20 shrink-0 truncate capitalize text-slate-700 dark:text-slate-300">{key}</span>
            <Input
              type="time"
              aria-label={`${key} starts`}
              value={settings.windows[key].start}
              onChange={(e) =>
                update({ windows: { ...settings.windows, [key]: { ...settings.windows[key], start: e.target.value } } })
              }
              className={`px-2 py-1 ${INPUT}`}
            />
            <span className="text-slate-500">–</span>
            <Input
              type="time"
              aria-label={`${key} ends`}
              value={settings.windows[key].end}
              onChange={(e) =>
                update({ windows: { ...settings.windows, [key]: { ...settings.windows[key], end: e.target.value } } })
              }
              className={`px-2 py-1 ${INPUT}`}
            />
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => removeWindow(key)}
              disabled={Object.keys(settings.windows).length <= 1}
              className="ml-auto text-rose-600 hover:text-rose-700 dark:text-rose-300 dark:hover:text-rose-200"
              aria-label={`Remove ${key}`}
            >
              ✕
            </Button>
          </div>
        ))}
        <div className="flex items-center gap-2">
          <Input
            type="text"
            value={newWindow}
            onChange={(e) => setNewWindow(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addWindow()}
            placeholder="New window name, e.g. lunch"
            className={`flex-1 px-2 py-1 text-sm ${INPUT}`}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={addWindow}
            disabled={!canAddWindow}
            className="border-dashed font-normal text-slate-500 dark:text-slate-400"
          >
            + Add
          </Button>
        </div>
        <Button
          variant="link"
          size="xs"
          onClick={() => update({ windows: { ...DEFAULT_WINDOWS } })}
          className="h-auto px-0 font-normal text-slate-500 underline dark:text-slate-400"
        >
          Reset to defaults (morning, afternoon, evening)
        </Button>
      </Section>

      <Section title="Availability window">
        <SelectRow
          label="Day starts at"
          help={HELP.dayStarts}
          value={dayStartHour}
          options={HOURS}
          format={(v) => `${String(v).padStart(2, '0')}:00`}
          onChange={(v) => update({ dayStart: `${String(v).padStart(2, '0')}:00` })}
        />
        <div className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
          <div className="font-medium">
            <HelpLabel help={HELP.planningHorizon}>Planning horizon</HelpLabel>
          </div>
          <SelectRow
            label="Minimum horizon"
            help={HELP.minHorizon}
            value={settings.minHorizonDays}
            options={HORIZON_DAYS.filter((d) => d < settings.maxHorizonDays)}
            format={(v) => `${v} days`}
            onChange={(v) => update({ minHorizonDays: v })}
          />
          <SelectRow
            label="Maximum horizon"
            help={HELP.maxHorizon}
            value={settings.maxHorizonDays}
            options={HORIZON_DAYS.filter((d) => d > settings.minHorizonDays)}
            format={(v) => `${v} days`}
            onChange={(v) => update({ maxHorizonDays: v })}
          />
        </div>
        <SelectRow
          label="How open must a window be?"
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
      </Section>
      </>)}

      {part === 'work' && (<>
      <Section title="Work location">
        <div className={ROW}>
          <HelpLabel help={HELP.workLocation}>Where you work</HelpLabel>
          <div role="group" aria-label="Where you work" className="flex overflow-hidden rounded-lg border border-slate-300 dark:border-slate-600">
            {WORK_LOCATIONS.map((loc) => {
              const on = settings.workLocation === loc
              return (
                <Toggle
                  key={loc}
                  type="button"
                  size="sm"
                  aria-label={LOCATION_NAMES[loc]}
                  title={LOCATION_NAMES[loc]}
                  pressed={on}
                  onPressedChange={() =>
                    update(
                      loc === 'hybrid' && settings.homeDaysPerWeek === 0
                        ? { workLocation: loc, homeDaysPerWeek: 1 }
                        : { workLocation: loc },
                    )
                  }
                  className="rounded-none"
                >
                  <LocationIcon loc={loc} />
                </Toggle>
              )
            })}
          </div>
        </div>
        {settings.workLocation === 'hybrid' && (
          <>
            <SelectRow
              label="Home days per week"
              help={HELP.homeDays}
              value={settings.homeDaysPerWeek}
              options={HOME_DAYS}
              format={(v) => (v === 0 ? 'None' : `${v} ${v === 1 ? 'day' : 'days'}`)}
              onChange={(v) => update({ homeDaysPerWeek: v })}
            />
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
      </Section>

      <Section title="PTO">
        <NumberRow
          label="PTO balance (hours)"
          help={HELP.balanceToday}
          value={settings.leaveBalanceDate ? settings.leaveBalance : NaN}
          onChange={setBalance}
        />
        {carryCleared > 0 && (
          <p role="status" className="text-xs text-slate-500">
            Carried-over hours cleared for the new year.
          </p>
        )}
        {asOf && (
          <p data-testid="balance-as-of" className="-mt-2 text-right text-xs text-slate-500">
            As of {asOf}
          </p>
        )}
        <NumberRow
          label="Hours in a workday"
          help={HELP.hoursPerDay}
          value={settings.leaveHoursPerDay}
          onChange={(v) => update({ leaveHoursPerDay: Number.isFinite(v) && v > 0 ? Math.min(24, v) : 8 })}
        />
        <NumberRow
          key={`carried-${carryCleared}`}
          label="Hours carried over from last year"
          help={HELP.carriedOver}
          value={settings.leaveCarriedOver}
          onChange={(v) => update({ leaveCarriedOver: Number.isFinite(v) ? Math.max(0, v) : 0 })}
        />
        <div className={ROW}>
          <HelpLabel help={HELP.accrual}>Accrual</HelpLabel>
          <span className="flex items-center gap-2">
            <Input
              type="number"
              step="0.01"
              min={0}
              aria-label="Hours accrued each period"
              value={settings.leaveAccrualAmount}
              onChange={(e) => update({ leaveAccrualAmount: Math.max(0, Number(e.target.value) || 0) })}
              className={`w-20 px-2 py-1 ${INPUT}`}
            />
            <SelectField
              aria-label="Accrual period"
              value={settings.leaveAccrualPeriod}
              onValueChange={(v) => update({ leaveAccrualPeriod: v as typeof settings.leaveAccrualPeriod })}
              className={`px-2 py-1 ${INPUT}`}
            >
              <option value="month">per month</option>
              <option value="biweekly">every two weeks</option>
            </SelectField>
          </span>
        </div>
        {settings.leaveAccrualPeriod === 'biweekly' && (
          <div className={ROW}>
            <HelpLabel help={HELP.payDate}>Pay date</HelpLabel>
            <Input
              type="date"
              aria-label="Pay date"
              value={settings.leaveAccrualStart}
              onChange={(e) => update({ leaveAccrualStart: e.target.value })}
              className={`px-2 py-1 ${INPUT}`}
            />
          </div>
        )}
        <div className={ROW}>
          <HelpLabel help={HELP.carryLimit}>Hours that carry into a new year</HelpLabel>
          <Input
            type="text"
            inputMode="decimal"
            placeholder="No limit"
            aria-label="Hours that carry into a new year"
            value={settings.leaveCarryLimit}
            onChange={(e) => update({ leaveCarryLimit: e.target.value })}
            className={`w-24 px-2 py-1 ${INPUT}`}
          />
        </div>
        <div className={ROW}>
          <HelpLabel help={HELP.carryExpiry}>Carryover expiration date</HelpLabel>
          {/* B-68: shows "Mar 31, every year"; an invisible date input on top
              still opens the browser's calendar and stores yyyy-MM-dd. */}
          <span
            className={`relative inline-flex items-center gap-1.5 px-2 py-1 focus-within:ring-2 focus-within:ring-emerald-500 ${INPUT}`}
          >
            <span data-testid="carry-expiry-text" className={expiry ? '' : 'text-slate-400'}>
              {expiry ?? 'Not set'}
            </span>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 text-slate-500" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M3 10h18M8 3v4M16 3v4" />
            </svg>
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
        </div>
        <div className="flex flex-col gap-1 text-sm text-slate-700 dark:text-slate-300">
          <HelpLabel help={HELP.leaveWords} className="self-start">
            Words that mark PTO
          </HelpLabel>
          <Input
            type="text"
            aria-label="Words that mark PTO"
            value={settings.leaveWords}
            onChange={(e) => update({ leaveWords: e.target.value })}
            className={`px-2 py-1 ${INPUT}`}
          />
        </div>
      </Section>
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
    <div className={ROW}>
      <HelpLabel help={help}>{label}</HelpLabel>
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
    </div>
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
    <div className={ROW}>
      <HelpLabel help={help}>{label}</HelpLabel>
      <Switch aria-label={label} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

/** A decimal input; blank reports NaN. Keeps the typed text while editing. */
function NumberRow({
  label,
  help,
  value,
  onChange,
}: {
  label: string
  help: string
  value: number
  onChange: (v: number) => void
}) {
  const [text, setText] = useState(Number.isFinite(value) ? String(value) : '')
  return (
    <div className={ROW}>
      <HelpLabel help={help}>{label}</HelpLabel>
      <Input
        type="text"
        inputMode="decimal"
        aria-label={label}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          const t = e.target.value.trim()
          onChange(t === '' ? NaN : Number(t))
        }}
        className={`w-24 px-2 py-1 ${INPUT}`}
      />
    </div>
  )
}
