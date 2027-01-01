// The views that every pull request checks and takes pictures of, with the demo data, and what
// must be true in each. Biryani's script (.github/biryani/screens.cjs) opens them, several at a
// time, and looks for the `expect` texts, page errors and blank pages. Run it with:
// npm run browser-check
// A view can say what must be on screen after its clicks: expect: ['1 leave day'].
// Whatever this can check should not be left for the user's UAT.

// B-101: the right column opens on Defense; layer rows are behind this tab.
const LAYERS_TAB = '[role="tab"]:has-text("Layers")'

const SHOTS = [
  { name: 'home-1600-dark', width: 1600, height: 1000 },
  { name: 'home-1280-dark', width: 1280, height: 800 },
  { name: 'home-1600-light', width: 1600, height: 1000, theme: 'light' },
  // B-121: scrolled to the bottom, both side rails still start below the top bar.
  { name: 'home-scrolled-1280-dark', width: 1280, height: 800, stickyRails: true },
  { name: 'home-scrolled-1280-light', width: 1280, height: 800, theme: 'light', stickyRails: true },
  // B-117: the lighter default grey at the minimum width (tint None).
  { name: 'home-grey-1280-light', width: 1280, height: 800, theme: 'light', patch: { freeTint: '' } },
  { name: 'settings-1600-dark', width: 1600, height: 1000, hash: '#/settings' },
  { name: 'getaway-1600-dark', width: 1600, height: 1000, hash: '#/?trip=3', expect: ['Plan Vacation'] },
  // B-67: the "Ignore…" link counts the repeats inside the listed trips (weekly "Trash day").
  { name: 'getaway-ignore-1600-light', width: 1600, height: 1000, hash: '#/?trip=14', theme: 'light', expect: ['Ignore… ('] },
  // Robin's weekend shifts leave no 14-day mutual gap in the demo data.
  { name: 'getaway-none-1600-dark', width: 1600, height: 1000, hash: '#/?trip=14&both=1', expect: ['Robin: "Robin — work"'] },
  { name: 'settings-availability-1600-dark', width: 1600, height: 1000, hash: '#/settings', click: 'Availability' },
  // B-41 / B-54: the demo's 2 home days a week (not back to back), first 5-day
  // card picked, so B-90 tags each of its days on the calendar. Which kinds show
  // depends on today's date: since B-50 a bank holiday in the window can make it
  // cost no PTO at all (the getaway-pto shots below still check the PTO tag).
  {
    name: 'getaway-days-1600-dark', width: 1600, height: 1000, hash: '#/?trip=5&from=2027-01-04&to=2027-01-31',
    tap: '[data-trip] button', expect: [/^HOME$/, /^WKD$/],
  },
  // B-55: with no card picked, each window day that costs leave carries a "PTO" tag.
  { name: 'getaway-pto-1600-dark', width: 1600, height: 1000, hash: '#/?trip=5', expect: ['PTO'] },
  { name: 'getaway-pto-1600-light', width: 1600, height: 1000, hash: '#/?trip=5', theme: 'light', expect: ['PTO'] },
  // B-42: an 8-hour (1-day) balance that the planned "Trip to Tokyo" overdraws, so cards say "Short by … h".
  {
    name: 'getaway-short-1600-dark', width: 1600, height: 1000, hash: '#/?trip=3&from=2027-01-04&to=2027-01-31',
    patch: { leaveBalance: 8, leaveAccrualAmount: 0, leaveCarriedOver: 0 }, expect: ['Short by'],
  },
  // B-44: the first card's stat block hovered, so its math popover shows (B-49: in hours, "× 8 h").
  { name: 'getaway-math-1600-dark', width: 1600, height: 1000, hash: '#/?trip=3&from=2027-01-04&to=2027-01-31', hover: '[data-stat]', expect: ['In hours', '× 8 h', 'at New Year (carry-over limit 40 h)'] },
  // B-45: windows shaded as blocks, the second card picked so its window is drawn stronger.
  {
    name: 'getaway-picked-1600-dark', width: 1600, height: 1000, hash: '#/?trip=3&from=2027-01-04&to=2027-01-31',
    tap: '[aria-label="Trip options"] li button:not([aria-expanded])', nth: 1,
  },
  {
    name: 'getaway-picked-1600-light', width: 1600, height: 1000, hash: '#/?trip=3&from=2027-01-04&to=2027-01-31', theme: 'light',
    tap: '[aria-label="Trip options"] li button:not([aria-expanded])', nth: 1,
  },
  // B-108: windows next to free time on the other two finishes, both themes.
  {
    name: 'getaway-glass-1600-dark', width: 1600, height: 1000, hash: '#/?trip=3&from=2027-01-04&to=2027-01-31', patch: { freeFinish: 'glass', freeTint: '#4a9be0' },
    tap: '[aria-label="Trip options"] li button:not([aria-expanded])', nth: 1, expect: ['Plan Vacation'],
  },
  {
    name: 'getaway-daylight-1600-light', width: 1600, height: 1000, hash: '#/?trip=3&from=2027-01-04&to=2027-01-31', theme: 'light', patch: { freeFinish: 'daylight' },
    tap: '[aria-label="Trip options"] li button:not([aria-expanded])', nth: 1, expect: ['Plan Vacation'],
  },
  // B-65: a clicked card's math doesn't stay open; keyboard focus shows it (pictured).
  { name: 'getaway-math-keyboard-1600-light', width: 1600, height: 1000, hash: '#/?trip=3&from=2027-01-04&to=2027-01-31', theme: 'light', clickCard: true, expect: ['In hours'] },
  // B-46: a window day hovered, so the calendar popover shows that window's card stats.
  // B-70: the demo balance meets its 40 h carry limit on Jan 1; the hover names it.
  { name: 'getaway-hover-1600-dark', width: 1600, height: 1000, hash: '#/?trip=3', hoverWindow: true, expect: ['lost at New Year'] },
  { name: 'getaway-hover-1600-light', width: 1600, height: 1000, hash: '#/?trip=3', theme: 'light', hoverWindow: true },
  // B-66: hover cards near the bottom/right edge stay on screen.
  { name: 'home-hover-corner-1280-dark', width: 1280, height: 800, hoverCorner: 'cell' },
  { name: 'getaway-hover-last-1280-light', width: 1280, height: 800, hash: '#/?trip=3', theme: 'light', hoverCorner: 'window' },
  // B-90 (replacing B-51's "Show days"): the 5-day demo's first card picked, so
  // its window tags every day PTO, HOME, HOL or WKD; the other windows tag PTO only.
  { name: 'getaway-tags-1600-dark', width: 1600, height: 1000, hash: '#/?trip=5&from=2027-01-04&to=2027-01-31', tap: '[data-trip] button', expect: [/^HOME$/, /^WKD$/] },
  { name: 'getaway-tags-1600-light', width: 1600, height: 1000, hash: '#/?trip=5&from=2027-01-04&to=2027-01-31', theme: 'light', tap: '[data-trip] button', expect: [/^HOME$/, /^WKD$/] },
  // B-92: the Best / Least PTO / Soonest control above the cards; Soonest saved, so cards run in date order.
  { name: 'getaway-sort-1600-dark', width: 1600, height: 1000, hash: '#/?trip=3', expect: ['Best first', 'trips'] },
  { name: 'getaway-sort-soonest-1280-light', width: 1280, height: 800, hash: '#/?trip=3', theme: 'light', patch: { tripSort: 'soonest' }, expect: ['Soonest first'] },
  // B-52: Search ahead set to 180 days, so cards past the known schedule carry the note.
  { name: 'getaway-ahead-1600-dark', width: 1600, height: 1000, hash: '#/?trip=3&ahead=180', tap: '[data-month="2027-05"] button', expect: ['When', 'Past your known schedule'] },
  { name: 'getaway-ahead-1280-light', width: 1280, height: 800, hash: '#/?trip=3&ahead=180', theme: 'light', expect: ['When'] },
  // B-131: a picked When range: the row reads it, days outside it dim on the calendar.
  { name: 'travel-range-1600-dark', width: 1600, height: 1000, hash: '#/?trip=3&from=2027-01-11&to=2027-01-30', expect: ['Jan 11 – Jan 30', 'trips'] },
  // B-141: month rows, with January open; a half year adds top picks.
  { name: 'travel-month-open-1600-dark', width: 1600, height: 1000, hash: '#/?trip=3', tap: '[data-month] button[aria-expanded]', expect: ['By month'] },
  { name: 'travel-month-open-1280-light', width: 1280, height: 800, hash: '#/?trip=3', theme: 'light', tap: '[data-month] button[aria-expanded]', expect: ['By month'] },
  { name: 'travel-top-picks-1600-light', width: 1600, height: 1000, hash: '#/?trip=3&from=2027-01-04&to=2027-06-30', theme: 'light', expect: ['Top picks', 'By month'] },
  // B-131: the When picker open, inside the left column; only days and Reset.
  { name: 'travel-picker-1600-dark', width: 1600, height: 1000, hash: '#/?trip=3&from=2027-01-11&to=2027-01-30', tap: '[data-when]', whenPicker: true, expect: ['Reset'] },
  { name: 'travel-picker-1280-light', width: 1280, height: 800, hash: '#/?trip=3', theme: 'light', tap: '[data-when]', whenPicker: true, expect: ['Reset'] },
  // B-42: the whole Availability page, so the Leave balance section below the fold shows.
  // B-49: in hours, with "Hours in a workday" and a date picker for the carryover expiry.
  {
    name: 'settings-leave-balance-1600-dark', width: 1600, height: 1000, hash: '#/settings/work', full: true,
    // B-68: "As of <today>" under the balance; the expiry shows month and day only.
    // B-106: the picture's labels; the expiry reads "Expires every year on  Mar 31".
    expect: ['PTO balance', 'As of ', 'Expires every year on', 'Mar 31', 'Hours in a workday', 'Most you can carry', 'Finding PTO on your calendar'],
  },
  // B-68: a balance from last year shows its year.
  {
    name: 'settings-balance-asof-lastyear-1600-light', width: 1600, height: 1000, hash: '#/settings/work', full: true, theme: 'light',
    patch: { leaveBalanceDate: '2025-12-27' }, expect: ['As of Dec 27, 2025', 'Mar 31'],
  },
  // B-69: a balance dated last year, retyped: carried-over hours clear, with a note.
  {
    name: 'settings-balance-newyear-1600-dark', width: 1600, height: 1000, hash: '#/settings/work', full: true,
    patch: { leaveBalanceDate: '2025-12-27', leaveCarriedOver: 16 }, fill: { label: 'PTO balance (hours)', text: '40' },
    expect: ['Carried-over hours cleared for the new year'],
  },
  // B-47: renamed Availability labels, the first one's hover explainer open.
  // :visible skips the copy in the hidden narrow layout, which renders first.
  {
    name: 'settings-availability-help-1600-dark', width: 1600, height: 1000, hash: '#/settings', click: 'Availability',
    hover: 'span[aria-describedby][tabindex="0"]:visible', expect: ['Parts of the day', 'Day starts at', 'Splits each day'],
  },
  {
    name: 'settings-availability-help-1280-light', width: 1280, height: 800, hash: '#/settings', click: 'Availability', theme: 'light',
    hover: 'span[aria-describedby][tabindex="0"]:visible', expect: ['Splits each day'], columns: 2,
  },
  // B-48 / B-104 / B-123: 24rem panels, three columns once three fit beside the menu, dropdowns instead of sliders.
  {
    name: 'settings-availability-1680-dark', width: 1680, height: 1000, hash: '#/settings', click: 'Availability',
    expect: ['Day starts at', 'At least'], columns: 3, settingsFrame: true,
  },
  // B-106 / B-123: Availability at 1600: Parts of the day, What counts as free, How far ahead to look side by side.
  {
    name: 'settings-availability-b106-1600-light', width: 1600, height: 1000, hash: '#/settings', click: 'Availability', theme: 'light',
    expect: ['Parts of the day', 'What counts as free', 'How far ahead to look', 'Need another part, like lunch?', 'A part must be at least'], columns: 3, settingsFrame: true,
  },
  // B-123: the same at 1600 in the dark theme, and two columns at 1280 with nothing scrolling sideways.
  {
    name: 'settings-availability-3col-1600-dark', width: 1600, height: 1000, hash: '#/settings', click: 'Availability',
    expect: ['Parts of the day', 'What counts as free', 'How far ahead to look'], columns: 3, settingsFrame: true,
  },
  {
    name: 'settings-availability-2col-1280-dark', width: 1280, height: 800, hash: '#/settings', click: 'Availability',
    expect: ['Parts of the day', 'What counts as free'], columns: 2, settingsFrame: true,
  },
  // B-104: Work and PTO is its own page; the grouped menu and the "You and Robin" page.
  // B-106: in the picture's look: Where you work, Carrying over | PTO balance, How it builds up, Finding PTO.
  { name: 'settings-work-1600-dark', width: 1600, height: 1000, hash: '#/settings/work', expect: ['Where you work', 'Home days a week', 'Carrying over', 'PTO balance', 'How it builds up', 'Two weeks'], columns: 2 },
  { name: 'settings-work-1600-light', width: 1600, height: 1000, hash: '#/settings/work', theme: 'light', expect: ['Where you work', 'PTO balance', 'Finding PTO on your calendar'], columns: 2 },
  { name: 'settings-you-and-partner-1600-light', width: 1600, height: 1000, hash: '#/settings/relationship', theme: 'light', full: true, patch: { relationshipMode: true }, expect: ['Your time', 'What matters to you', 'You and Robin', 'Overlap', 'Date picking', 'Book a date'] },
  { name: 'settings-you-and-partner-1600-dark', width: 1600, height: 1000, hash: '#/settings/relationship', full: true, patch: { relationshipMode: true }, expect: ['You and Robin', 'Overlap', 'Date picking'] },
  { name: 'settings-relationship-off-1280-light', width: 1280, height: 800, hash: '#/settings/relationship', theme: 'light', patch: { relationshipMode: false }, expect: ['Relationship', 'Enable relationship mode'] },
  // B-60: the work-location icon toggle. Demo is Hybrid (home-day rows shown);
  // on Onsite they hide, and a 5-day trip's weekdays are all PTO (no home days).
  { name: 'settings-worklocation-1600-light', width: 1600, height: 1000, hash: '#/settings/work', theme: 'light', expect: ['Where you work', 'Home days a week'] },
  { name: 'settings-worklocation-onsite-1600-dark', width: 1600, height: 1000, hash: '#/settings/work', patch: { workLocation: 'onsite' }, expect: ['Where you work'] },
  { name: 'getaway-onsite-days-1600-dark', width: 1600, height: 1000, hash: '#/?trip=5&from=2027-01-04&to=2027-01-31', patch: { workLocation: 'onsite' }, tap: '[data-trip] button', expect: [/^WKD$/] },
  // B-122: Calendars as the "Time-Blocking Calendars" grid. `calendarGrid` checks it fits the window (no page
  // scroll either way) and that every card is the same size. ":visible": a #/settings/<tab> URL
  // also renders the hidden mobile copy first.
  { name: 'settings-calendars-1600-dark', width: 1600, height: 1000, hash: '#/settings/calendars', calendarGrid: true, expect: ['Time-Blocking Calendars', 'Holiday Calendars', 'Working Hours', 'US bank holidays'] },
  { name: 'settings-calendars-1280-light', width: 1280, height: 800, hash: '#/settings/calendars', theme: 'light', calendarGrid: true, expect: ['Time-Blocking Calendars', 'US bank holidays'] },
  { name: 'settings-calendars-1280-dark', width: 1280, height: 800, hash: '#/settings/calendars', calendarGrid: true, expect: ['Time-Blocking Calendars', 'Holds'] },
  // B-127: the grid at its busiest. 14 calendars (the demo's fuller list), five in You ×
  // Social/Other, relationship mode on: the page still doesn't scroll and every card is one size.
  ...['dark', 'light'].map((theme) => ({
    name: `settings-calendars-14-1280-${theme}`, width: 1280, height: 800, hash: '#/settings/calendars', theme, calendarGrid: true,
    storage: { 'scheddy.mock.calendars': 'many' },
    patch: {
      relationshipMode: true, partnerName: 'Robin',
      blockingCalendarIds: ['mock-personal', 'mock-work', 'mock-gym', 'mock-family', 'mock-friends', 'mock-classes', 'mock-oncall'],
      workCalendarIds: ['mock-work', 'mock-oncall'],
      partnerBlockingCalendarIds: ['mock-partner', 'mock-robin-social'],
      partnerWorkCalendarIds: ['mock-partner'],
      jointCalendarIds: ['mock-us'],
      holidayCalendarIds: ['mock-holidays', 'mock-school'],
      dayOffCalendarIds: ['mock-holidays', 'mock-school', 'builtin:us-bank-holidays'],
    },
    expect: ['Time-Blocking Calendars', 'Gym (mock)', 'Classes (mock)', 'Robin social (mock)', 'Birthdays (mock)'],
  })),
  // Partner rows, and Work's pop-up open beside its card.
  { name: 'settings-calendars-partner-1600-dark', width: 1600, height: 1000, hash: '#/settings/calendars', patch: { relationshipMode: true, partnerName: 'Robin' }, tap: '[data-card="mock-work"]:visible', expect: ['Sets the horizon', 'Stop using'] },
  { name: 'settings-calendars-partner-1600-light', width: 1600, height: 1000, hash: '#/settings/calendars', theme: 'light', patch: { relationshipMode: true, partnerName: 'Robin' }, tap: '[data-card="mock-work"]:visible', expect: ['Sets the horizon', 'Stop using'] },
  // Carrying a copy (Work's plus): the boxes that can take it light up, the rest fade.
  { name: 'settings-calendars-copy-1600-dark', width: 1600, height: 1000, hash: '#/settings/calendars', patch: { relationshipMode: true, partnerName: 'Robin' }, tap: '[data-plus="mock-work"]:visible', expect: ['Social/Other'] },
  { name: 'settings-calendars-copy-1600-light', width: 1600, height: 1000, hash: '#/settings/calendars', theme: 'light', patch: { relationshipMode: true, partnerName: 'Robin' }, tap: '[data-plus="mock-work"]:visible', expect: ['Social/Other'] },
  // B-125: mid-drag, Work from You × Working Hours over Robin × Social/Other: it follows the
  // cursor, its spot stays faded, and only the box under it is strongly highlighted.
  ...['dark', 'light'].map((theme) => ({
    name: `settings-calendars-drag-1600-${theme}`, width: 1600, height: 1000, hash: '#/settings/calendars', theme,
    patch: { relationshipMode: true, partnerName: 'Robin' },
    drag: { from: '[data-box="you-work"] [data-card="mock-work"]:visible', to: '[data-box="partner-other"]:visible', hot: 'partner-other' },
    expect: ['Social/Other'],
  })),
  // A new user: nothing blocks your time yet, so the You row stands out and the rest fades.
  { name: 'settings-calendars-new-1600-dark', width: 1600, height: 1000, hash: '#/settings/calendars', patch: { blockingCalendarIds: [], workCalendarIds: [], relationshipMode: false }, expect: ['Your calendars', 'Drag in the calendars that make you busy'] },
  { name: 'settings-calendars-new-1600-light', width: 1600, height: 1000, hash: '#/settings/calendars', theme: 'light', patch: { blockingCalendarIds: [], workCalendarIds: [], relationshipMode: false }, expect: ['Your calendars', 'Drag in the calendars that make you busy'] },
  // B-129: a narrower left column with nothing cut off. B-130: the bar above the
  // calendar is gone; the Travel Planner (Together picked) and its closed button
  // sit in that column.
  { name: 'getaway-both-1440-light', width: 1440, height: 900, hash: '#/?trip=3&both=1', theme: 'light', expect: ['Together', 'Duration'] },
  { name: 'getaway-both-1440-dark', width: 1440, height: 900, hash: '#/?trip=3&both=1', expect: ['Together', 'Duration'] },
  { name: 'home-column-1440-dark', width: 1440, height: 900, expect: ['Plan date', 'Plan Vacation'] },
  { name: 'getaway-both-1280-dark', width: 1280, height: 800, hash: '#/?trip=3&both=1', expect: ['Together'] },
  { name: 'home-column-1280-light', width: 1280, height: 800, theme: 'light', expect: ['Plan date', 'Plan Vacation'] },
  { name: 'home-column-whatif-1280-dark', width: 1280, height: 800, button: 'What if…', expect: ['What if I say yes?'] },
  // B-130: the planner in light with no partner (no Who row); B-131: the When picker open.
  { name: 'travel-solo-1600-light', width: 1600, height: 1000, hash: '#/?trip=3', theme: 'light', patch: { relationshipMode: false }, expect: ['Duration', 'Ignore short events'] },
  { name: 'travel-when-open-1600-dark', width: 1600, height: 1000, hash: '#/?trip=3', tap: '[data-when]', whenPicker: true, expect: ['Reset'] },
  // B-20: the Gym rule's "1/3 gym this week" rail row, and the per-rule Rhythm control.
  // B-74: the row's text fits on two lines beside its value, in both themes.
  { name: 'home-rituals-1600-dark', width: 1600, height: 1000, full: true, railLines: 2, expect: ['1/3'] },
  { name: 'home-rituals-1600-light', width: 1600, height: 1000, theme: 'light', railLines: 2, expect: ['1/3'] },
  // B-76: the what-if hatch on the canvas is neutral grey in both themes.
  { name: 'home-whatif-1600-dark', width: 1600, height: 1000, button: 'What if…', expect: ['What if I say yes?'] },
  { name: 'home-whatif-1600-light', width: 1600, height: 1000, theme: 'light', button: 'What if…', expect: ['What if I say yes?'] },
  // B-132: the month header paged to September 2027, the longest month name, at the narrowest width.
  // A longer horizon lets the calendar page that far.
  { name: 'home-month-september-1280-dark', width: 1280, height: 800, patch: { minHorizonDays: 300, maxHorizonDays: 300 }, monthHeader: true, expect: ['September'] },
  { name: 'home-month-september-1280-light', width: 1280, height: 800, theme: 'light', patch: { minHorizonDays: 300, maxHorizonDays: 300 }, monthHeader: true, expect: ['September'] },
  // B-133: the year hovered: arrow after it, "Year In Review" tooltip under it.
  { name: 'home-year-hover-1280-dark', width: 1280, height: 800, yearHover: true },
  { name: 'home-year-hover-1600-light', width: 1600, height: 1000, theme: 'light', yearHover: true },
  // B-109: share list, year view in the new look.
  { name: 'home-share-1600-dark', width: 1600, height: 1000, button: 'Share these', expect: ['Times that work'] },
  { name: 'home-share-1600-light', width: 1600, height: 1000, theme: 'light', button: 'Share these', expect: ['Times that work'] },
  { name: 'home-year-1600-dark', width: 1600, height: 1000, button: 'Year', expect: ['Year in review'] },
  { name: 'home-year-1600-light', width: 1600, height: 1000, theme: 'light', button: 'Year', expect: ['Year in review'] },
  // B-87: good news ("No PTO", a balance that holds) is green in both themes.
  { name: 'getaway-goodnews-1600-dark', width: 1600, height: 1000, hash: '#/?trip=3', expect: ['No PTO'] },
  { name: 'getaway-goodnews-1600-light', width: 1600, height: 1000, hash: '#/?trip=3', theme: 'light', expect: ['No PTO'] },
  // B-86: a light custom accent gets black button text; a dark one keeps white.
  { name: 'accent-light-settings-1600-light', width: 1600, height: 1000, hash: '#/settings', click: 'Appearance', theme: 'light', patch: { tokens: { 'accent.primary': '#fde68a' } }, expect: ['Buttons and highlights'] },
  { name: 'accent-light-settings-1600-dark', width: 1600, height: 1000, hash: '#/settings', click: 'Appearance', patch: { tokens: { 'accent.primary': '#fde68a' } }, expect: ['Buttons and highlights'] },
  // B-85: a primary button under the mouse (welcome card's "Open Settings"):
  // dark theme steps down to 85% white; light is unchanged.
  { name: 'primary-hover-1600-dark', width: 1600, height: 1000, patch: { blockingCalendarIds: [] }, hover: 'button:text-is("Open Settings")', expect: ['Open Settings'] },
  { name: 'primary-hover-1600-light', width: 1600, height: 1000, theme: 'light', patch: { blockingCalendarIds: [] }, hover: 'button:text-is("Open Settings")', expect: ['Open Settings'] },
  // B-94: shadcn/ui's variables resolve to the colors the app already uses, in both
  // themes, and --primary follows a saved accent (yellow → dark text on it).
  { name: 'shadcn-bridge-1600-light', width: 1600, height: 1000, theme: 'light', bridge: {}, tap: LAYERS_TAB, expect: ['Top picks'] },
  { name: 'shadcn-bridge-1600-dark', width: 1600, height: 1000, bridge: {}, tap: LAYERS_TAB, expect: ['Top picks'] },
  { name: 'shadcn-bridge-yellow-1600-light', width: 1600, height: 1000, theme: 'light', patch: { tokens: { 'accent.primary': '#fde047' } }, bridge: { primary: 'rgb(253, 224, 71)', 'primary-foreground': 'rgb(0, 0, 0)' }, tap: LAYERS_TAB, expect: ['Top picks'] },
  { name: 'accent-dark-settings-1600-dark', width: 1600, height: 1000, hash: '#/settings', click: 'Appearance', patch: { tokens: { 'accent.primary': '#1e3a8a' } }, expect: ['Buttons and highlights'] },
  // B-43: opened by its deep link, the target of the Getaway "Ignore…" link.
  { name: 'settings-metrics-1600-dark', width: 1600, height: 1000, hash: '#/settings/metrics', full: true },
  // B-53: plain rule labels, the first rule's "Always busy" explainer open.
  {
    name: 'settings-metrics-help-1280-light', width: 1280, height: 800, hash: '#/settings/metrics', theme: 'light',
    hover: 'span[aria-describedby][tabindex="0"]:visible:text-is("Always busy")',
    expect: ['All-day events', 'Rhythm', 'even ones Google shows as Free'],
  },
  // B-72: the date-rule picker at the top of Date picking, its explainer open,
  // and the "Planned dates" tag on the chosen rule's row (renamed in B-118).
  {
    name: 'settings-metrics-daterule-1600-dark', width: 1600, height: 1000, hash: '#/settings/relationship', full: true, patch: { relationshipMode: true },
    hover: 'span[aria-describedby][tabindex="0"]:visible:text-is("\\"Date\\" events come from")',
    expect: ['Which rule\'s events count as dates', 'Planned dates'],
  },
  // B-72: "None" picked: no date row on the rail and no "Date Options" layer.
  { name: 'home-nodaterule-1600-dark', width: 1600, height: 1000, patch: { dateRuleId: '' }, tap: LAYERS_TAB, expect: ['Top picks'] },
  // B-89: the DEMO badge stays on screen with the page scrolled to the bottom,
  // and is gone with ?mock=0.
  { name: 'demo-badge-scrolled-1280-dark', width: 1280, height: 800, hash: '#/settings/metrics', scrollEnd: true, expect: ['DEMO'] },
  { name: 'demo-badge-scrolled-1280-light', width: 1280, height: 800, hash: '#/settings/metrics', theme: 'light', scrollEnd: true, expect: ['DEMO'] },
  { name: 'no-demo-badge-1600-dark', width: 1600, height: 1000, mock: '0' },
  // B-61: a phone (touch, 390px) starts on the mobile layout with a "Desktop layout"
  // button; tapping it reloads at 1280px wide (min-width: 1280px matches), shrunk to
  // fit. A stored choice holds on a fresh load sideways, and through a reload on
  // Settings (the light shot reloads to apply its theme).
  { name: 'phone-mobile-dark', phone: true, width: 390, height: 844, expect: ['Desktop layout'], layoutWidth: 390 },
  { name: 'phone-desktop-dark', phone: true, width: 390, height: 844, button: 'Desktop layout', expect: ['Mobile layout', 'Defense'], layoutWidth: 1280 },
  { name: 'phone-desktop-sideways-dark', phone: true, width: 844, height: 390, layout: 'desktop', expect: ['Mobile layout'], layoutWidth: 1280 },
  { name: 'phone-desktop-settings-light', phone: true, width: 390, height: 844, layout: 'desktop', theme: 'light', hash: '#/settings', expect: ['Mobile layout', 'Availability'], layoutWidth: 1280 },
  { name: 'phone-back-to-mobile-dark', phone: true, width: 390, height: 844, layout: 'desktop', button: 'Mobile layout', expect: ['Desktop layout'], layoutWidth: 390 },
  // B-96: shadcn Switch and Input on Settings pages, in both themes.
  { name: 'settings-metrics-switches-1600-dark', width: 1600, height: 1000, hash: '#/settings/metrics', full: true, expect: ['Always busy'] },
  { name: 'settings-metrics-switches-1600-light', width: 1600, height: 1000, hash: '#/settings/metrics', full: true, theme: 'light', expect: ['Always busy'] },
  { name: 'settings-relationship-1600-dark', width: 1600, height: 1000, hash: '#/settings/relationship', expect: ['Enable relationship mode'] },
  // B-106: one card per budget with Name, Count, an At least stepper and week / month.
  { name: 'settings-budgets-1600-light', width: 1600, height: 1000, hash: '#/settings/budgets', theme: 'light', expect: ['Add budget', 'Each one gets a row in Defense', 'Per'] },
  { name: 'settings-budgets-1600-dark', width: 1600, height: 1000, hash: '#/settings/budgets', expect: ['Add budget', 'At least'] },
  // B-106: a card per metric, Top picks with steppers; Account and backup in three cards.
  { name: 'settings-metrics-b106-1600-light', width: 1600, height: 1000, hash: '#/settings/metrics', full: true, theme: 'light', expect: ['Add metric', 'Search descriptions too', 'Days to star', '3 times a week'] },
  { name: 'settings-account-1600-light', width: 1600, height: 1000, hash: '#/settings/account', theme: 'light', expect: ['Google account', 'Restore', 'Save a file'] },
  { name: 'settings-account-1600-dark', width: 1600, height: 1000, hash: '#/settings/account', expect: ['Google account', 'Use the copied text'] },
  // B-107: the Appearance page in the mockup's look, both themes.
  { name: 'settings-appearance-1600-dark', width: 1600, height: 1000, full: true, hash: '#/settings/appearance', expect: ['Free time', 'Theme', 'Marker colors', 'Text and spacing', 'Roomy'] },
  { name: 'settings-appearance-1600-light', width: 1600, height: 1000, hash: '#/settings/appearance', theme: 'light', expect: ['Buttons and highlights', 'Top picks', 'Travel windows', 'Square'] },
  // B-96: dropdowns are shadcn Selects; one open on Settings and one in the Getaway bar.
  {
    name: 'settings-select-open-1600-dark', width: 1600, height: 1000, hash: '#/settings', click: 'Availability',
    tap: '[role="combobox"][aria-label="Day starts at"]:visible', expect: ['6:00 am', '11:00 pm'],
  },
  {
    name: 'getaway-select-open-1600-light', width: 1600, height: 1000, hash: '#/?trip=3', theme: 'light',
    tap: '[role="combobox"][aria-label="Sort trips"]:visible', expect: ['Least PTO first'],
  },
  // B-97: metrics use line icons. The Gym rule's icon picker open, and the icons
  // in Layers and Defense on the calendar page.
  { name: 'settings-metric-icons-1600-dark', width: 1600, height: 1000, hash: '#/settings/metrics', tap: 'button[aria-label="Icon: Fitness"]:visible' },
  { name: 'settings-metric-icons-1600-light', width: 1600, height: 1000, hash: '#/settings/metrics', theme: 'light', tap: 'button[aria-label="Icon: Fitness"]:visible' },
  { name: 'home-metric-icons-1600-light', width: 1600, height: 1000, theme: 'light', full: true, tap: LAYERS_TAB, expect: ['Planned dates', 'Gym'] },
  // B-98: Milky free-time blocks, the number and icons above them, free hours
  // at the bottom. Grey in both themes, a saved blue tint, and 1280 px wide.
  { name: 'milky-1600-dark', width: 1600, height: 1000, expect: [/^\d+(\.\d)?h$/] },
  { name: 'milky-1600-light', width: 1600, height: 1000, theme: 'light', expect: [/^\d+(\.\d)?h$/] },
  { name: 'milky-tint-1600-dark', width: 1600, height: 1000, patch: { freeTint: '#3b82f6' } },
  { name: 'milky-tint-1600-light', width: 1600, height: 1000, theme: 'light', patch: { freeTint: '#ffff00' } },
  { name: 'milky-1280-light', width: 1280, height: 800, theme: 'light', patch: { relationshipMode: true } },
  // B-99: the quick Appearance panel (paintbrush in the corner) open beside the
  // calendar with Glass + Sky picked, in both themes; Glass + Mint without the
  // panel; and the same choices in Settings → Appearance.
  {
    name: 'appearance-panel-glass-1600-light', width: 1600, height: 1000, theme: 'light', patch: { freeFinish: 'glass', freeTint: '#4a9be0' },
    tap: 'button[aria-label="Appearance"]', expect: ['How free time looks on the calendar', 'All settings'],
  },
  {
    name: 'appearance-panel-1600-dark', width: 1600, height: 1000, patch: { freeFinish: 'glass', freeTint: '#4a9be0' },
    tap: 'button[aria-label="Appearance"]', expect: ['Color tint', 'Custom color'],
  },
  { name: 'glass-plain-1600-dark', width: 1600, height: 1000, patch: { freeFinish: 'glass' } },
  { name: 'glass-mint-1600-light', width: 1600, height: 1000, theme: 'light', patch: { freeFinish: 'glass', freeTint: '#2fae86' } },
  { name: 'settings-appearance-freetime-1600-dark', width: 1600, height: 1000, hash: '#/settings', click: 'Appearance', expect: ['Free time', 'Glass'] },
  // B-100: Daylight, one sky through free time with busy time frosted, in both
  // themes; the panel with its gradient presets and colours; Sunset in light.
  { name: 'daylight-1600-dark', width: 1600, height: 1000, patch: { freeFinish: 'daylight' }, expect: [/^\d+(\.\d)?h$/] },
  { name: 'daylight-1600-light', width: 1600, height: 1000, theme: 'light', patch: { freeFinish: 'daylight' }, expect: [/^\d+(\.\d)?h$/] },
  {
    name: 'daylight-panel-1600-dark', width: 1600, height: 1000, patch: { freeFinish: 'daylight' },
    tap: 'button[aria-label="Appearance"]', expect: ['Gradient', 'Sunset', 'Meadow', 'Evening', 'Reset'],
  },
  // B-116: the colour wheel open on Evening, in both themes, and on the tint's Custom color.
  {
    name: 'color-wheel-1600-dark', width: 1600, height: 1000, patch: { freeFinish: 'daylight' },
    button: 'Appearance', tap: 'button[aria-label="Evening color"]',
  },
  {
    name: 'color-wheel-1600-light', width: 1600, height: 1000, theme: 'light', patch: { freeFinish: 'daylight' },
    button: 'Appearance', tap: 'button[aria-label="Evening color"]',
  },
  {
    name: 'color-wheel-tint-1600-dark', width: 1600, height: 1000, patch: { freeFinish: 'milky', freeTint: '#4a9be0' },
    button: 'Appearance', tap: 'button[aria-label="Custom color"]',
  },
  {
    name: 'daylight-sunset-1600-light', width: 1600, height: 1000, theme: 'light',
    patch: { freeFinish: 'daylight', daylightStops: { light: ['#ffdcae', '#ffc2b8', '#eab6dc', '#bdb0ea'], dark: ['#e8b23a', '#4b8fc4', '#4169ab', '#6048a6'] } },
  },
  // B-124: on a gradient ending light→black, the free-hours number has no chip and is
  // black or white per day for what is under it (white on free evenings, black on frost).
  {
    name: 'hours-contrast-1600-light', width: 1600, height: 1000, theme: 'light',
    patch: { freeFinish: 'daylight', daylightStops: { light: ['#ffd76a', '#cbe5fb', '#ffffff', '#000000'], dark: ['#ffd76a', '#cbe5fb', '#ffffff', '#000000'] } },
    expect: [/^\d+(\.\d)?h$/],
  },
  {
    name: 'hours-contrast-1600-dark', width: 1600, height: 1000,
    patch: { freeFinish: 'daylight', daylightStops: { light: ['#ffd76a', '#cbe5fb', '#ffffff', '#000000'], dark: ['#ffd76a', '#cbe5fb', '#ffffff', '#000000'] } },
    expect: [/^\d+(\.\d)?h$/],
  },
  // B-101: Defense and Layers tabs; Layers grouped with the tinted "You and
  // [partner]" section, and layers drawn as icons on the days.
  { name: 'defense-tab-1600-dark', width: 1600, height: 1000, patch: { relationshipMode: true }, expect: ['Defense', 'Layers'] },
  {
    name: 'layers-tab-1600-dark', width: 1600, height: 1000, patch: { relationshipMode: true, freeFinish: 'daylight' },
    tap: '[role="tab"]:has-text("Layers")', expect: ['Top picks', 'Free time', 'Tracked'],
  },
  {
    name: 'layers-tab-1600-light', width: 1600, height: 1000, theme: 'light', patch: { relationshipMode: true, freeFinish: 'daylight' },
    tap: '[role="tab"]:has-text("Layers")', expect: ['Top picks', 'Free time', 'Tracked'],
  },
  // B-102: the day card (next top pick, outlined on the calendar) above "Your next moves".
  { name: 'daycard-nextmoves-1600-dark', width: 1600, height: 1000, patch: { relationshipMode: true }, expect: ['Your next moves', 'What if…'] },
  { name: 'daycard-nextmoves-1600-light', width: 1600, height: 1000, theme: 'light', patch: { relationshipMode: true }, expect: ['Your next moves', 'What if…'] },
  { name: 'daycard-nextmoves-1280-dark', width: 1280, height: 800, expect: ['Your next moves'] },
  // B-103: the top bar on the calendar and in Settings (B-130: no filter bar under it).
  { name: 'topbar-1600-dark', width: 1600, height: 1000, expect: ['Scheddy', 'DEMO', 'Plan Vacation'] },
  { name: 'topbar-1600-light', width: 1600, height: 1000, theme: 'light', expect: ['Scheddy', 'DEMO', 'Plan Vacation'] },
  { name: 'topbar-settings-1600-dark', width: 1600, height: 1000, hash: '#/settings', expect: ['Changes save as you make them'] },
  { name: 'topbar-settings-1280-light', width: 1280, height: 800, hash: '#/settings', theme: 'light', expect: ['Changes save as you make them'] },
  // B-130: an old free-time link lands on the plain calendar.
  { name: 'oldlink-range-1600-dark', width: 1600, height: 1000, hash: '#/?from=2027-01-05&to=2027-01-09', expect: ['Plan Vacation', 'Your next moves'] },
  // B-119: tracked-metric icons take the colour set in Appearance (Gym green, Trips unset gray),
  // and the Appearance list where it is set.
  {
    name: 'tracked-icon-color-1600-dark', width: 1600, height: 1000, full: true, patch: { metricColors: { 'rule:gym': '#22c55e' } },
    tap: LAYERS_TAB, expect: ['Gym', 'Trips'],
  },
  {
    name: 'settings-metric-colors-1600-light', width: 1600, height: 1000, theme: 'light', full: true, hash: '#/settings', click: 'Appearance',
    patch: { metricColors: { 'rule:gym': '#22c55e' } }, expect: ['Marker colors', 'Gym'],
  },
  // B-135: today's card mid-afternoon; the morning stays readable under a light wash, a now
  // line crosses You and Robin.
  {
    name: 'home-today-elapsed-1600-dark', width: 1600, height: 1000, now: '2026-12-31T16:00:00-05:00',
    patch: { relationshipMode: true, partnerName: 'Robin' }, tap: '[data-date="2026-12-31"]', expect: ['Thu, Dec 31'],
  },
  {
    name: 'home-today-elapsed-1600-light', width: 1600, height: 1000, theme: 'light', now: '2026-12-31T16:00:00-05:00',
    patch: { relationshipMode: true, partnerName: 'Robin' }, tap: '[data-date="2026-12-31"]', expect: ['Thu, Dec 31'],
  },
]

// Gets to a view: demo mode on, then the settings the view asks for.
async function open(page, { theme, hash = '', patch, mock = '1', layout, storage }, { url }) {
  // B-61: a stored layout choice is in place before the first load, like a phone
  // that chose it earlier and now opens a link. Storing it on a page already shown
  // at the phone layout and then reloading brings back that page's 100% zoom, a
  // state no real phone reaches (the button changes the viewport before its own
  // reload). Only once per tab, so "Mobile layout" can clear it.
  if (layout) {
    await page.addInitScript((layout) => {
      if (sessionStorage.getItem('shots.seeded')) return
      sessionStorage.setItem('shots.seeded', '1')
      localStorage.setItem('scheddy.layout', layout)
    }, layout)
  }
  await page.goto(`${url}?mock=${mock}${hash}`)
  // A shared browser would carry the fuller calendar list into later views; only the views
  // that ask for it get it.
  const leftover = await page.evaluate(() => localStorage.getItem('scheddy.mock.calendars') !== null)
  if (leftover && !storage?.['scheddy.mock.calendars']) await page.evaluate(() => localStorage.removeItem('scheddy.mock.calendars'))
  if (theme || patch || storage || leftover) {
    // Turning demo mode on replaces saved settings, so set these after that.
    // `storage`: other localStorage keys, e.g. the demo's fuller calendar list (B-127).
    await page.evaluate(([p, extra]) => {
      const saved = JSON.parse(localStorage.getItem('scheddy.settings') ?? '{}')
      localStorage.setItem('scheddy.settings', JSON.stringify({ ...saved, ...p }))
      for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v)
    }, [{ ...patch, ...(theme ? { theme } : {}) }, storage ?? {}])
    await page.reload()
  }
}

// What a view asks for once it's open: clicks, and checks that need more than a text.
async function act(page, view, { fail }) {
  const { theme, click, button, tap, nth = 0, hover, fill, hoverWindow, hoverCorner, clickCard, railLines, scrollEnd = false, calendarGrid = false,stickyRails = false, mock = '1', columns, phone = false, layoutWidth, bridge } = view
  // Open a Settings section from the desktop side nav (#/settings/<tab> also works).
  if (click) {
    await page.locator('nav button', { hasText: click }).click()
    await page.waitForTimeout(300)
  }
  // Open something inside the view (first matching button).
  if (button) {
    // A phone page shrunk to fit confuses click's hit test; tap like a finger.
    const target = page.getByRole('button', { name: button }).first()
    await (phone ? target.tap({ force: true }) : target.click())
    await page.waitForTimeout(300)
  }
  // Click something by CSS selector (the nth match, default first).
  if (tap) {
    await page.locator(tap).nth(nth).click()
    await page.waitForTimeout(300)
  }
  // B-131: the When picker is open and sits wholly inside the left column, off the main calendar.
  if (view.whenPicker) {
    const box = await page.locator('[data-when-picker]').first().boundingBox({ timeout: 5000 }).catch(() => null)
    const col = await page.locator('[data-day-column]').first().boundingBox()
    if (!box || !col) fail('when picker: not open')
    else if (box.x < col.x - 1 || box.x + box.width > col.x + col.width + 1)
      fail(`when picker runs out of the left column: picker ${Math.round(box.x)}–${Math.round(box.x + box.width)}, column ${Math.round(col.x)}–${Math.round(col.x + col.width)}`)
  }
  // B-132: page the calendar from December to September 2027 with ›. The › button stays
  // put from May (short name) to September (longest), and "SEPTEMBER 2027" fits whole on one
  // line with the three controls. The picture is taken on September.
  if (view.monthHeader) {
    const next = page.getByRole('button', { name: 'Next month' }).first()
    const header = () => page.evaluate(() => {
      const btn = [...document.querySelectorAll('button[aria-label="Next month"]')].find((b) => b.offsetParent)
      const row = btn.parentElement.parentElement
      const h2 = row.querySelector('h2')
      const mid = (e) => { const r = e.getBoundingClientRect(); return (r.top + r.bottom) / 2 }
      return {
        title: h2.textContent.trim(),
        nextX: Math.round(btn.getBoundingClientRect().left),
        cut: h2.scrollWidth > h2.clientWidth + 1,
        oneLine: [...btn.parentElement.children].every((c) => Math.abs(mid(c) - mid(h2)) < 4),
      }
    })
    const seen = {}
    for (let i = 0; i < 12; i++) {
      const h = await header()
      seen[h.title] = h
      if (h.title === 'September 2027') break
      await next.click()
      await page.waitForTimeout(250)
    }
    // Leave nothing under the mouse, so › isn't shown hovered in the picture.
    await page.mouse.move(0, 0)
    await page.waitForTimeout(200)
    const may = seen['May 2027']
    const sep = seen['September 2027']
    if (!may || !sep) fail(`month header: could not page to May and September 2027 (saw ${Object.keys(seen).join(', ')})`)
    else {
      if (may.nextX !== sep.nextX) fail(`month header: › moved from x=${may.nextX} (May) to x=${sep.nextX} (September)`)
      if (sep.cut) fail('month header: "SEPTEMBER 2027" is cut short')
      if (!sep.oneLine) fail('month header: title and controls are not on one line')
    }
  }
  // B-125: press on `drag.from` and move to the middle of `drag.to` without letting go,
  // so the picture is taken mid-drag. Checks the calendar follows the cursor and only `to` is highlighted.
  if (view.drag) {
    const from = await page.locator(view.drag.from).first().boundingBox()
    const to = await page.locator(view.drag.to).first().boundingBox()
    if (!from || !to) fail('drag: from or to not found')
    else {
      await page.mouse.move(from.x + 20, from.y + from.height / 2)
      await page.mouse.down()
      await page.mouse.move(from.x + 40, from.y + from.height / 2, { steps: 4 })
      await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 })
      await page.waitForTimeout(300)
      const ghost = await page.locator('[data-testid="drag-ghost"]').boundingBox()
      if (!ghost) fail('drag: no calendar under the cursor')
      else if (Math.abs(ghost.x + 20 - (to.x + to.width / 2)) > 2) fail(`drag: the calendar is not where it was grabbed (x ${ghost.x})`)
      const hot = await page.locator('[data-hot]').evaluateAll((els) => els.map((e) => e.getAttribute('data-box')))
      if (JSON.stringify(hot) !== JSON.stringify([view.drag.hot])) fail(`drag: highlighted ${JSON.stringify(hot)}, wanted ${view.drag.hot}`)
    }
  }
  // Hover something (first match of a CSS selector), e.g. to show a popover.
  if (hover) {
    // Playwright waits forever by default outside its test runner; fail instead.
    await page.locator(hover).first().hover({ timeout: 10000 }).catch((e) => fail(`hover failed: ${e.message.split('\n').slice(0, 12).join(' | ')}`))
    await page.waitForTimeout(300)
  }
  // B-133: with the year hovered, its arrow shows without moving the title, and the
  // "Year In Review" tooltip sits just under the year, inside the window.
  if (view.yearHover) {
    const year = page.locator('button[aria-label$=", year in review"]:visible').first()
    const before = await year.evaluate((b) => Math.round(b.getBoundingClientRect().width))
    await year.hover({ timeout: 10000 })
    await page.waitForTimeout(400)
    const got = await year.evaluate((b) => {
      const tip = b.querySelector('[data-year-tooltip]')
      const arrow = b.querySelector('[data-year-arrow]')
      const r = b.getBoundingClientRect()
      const t = tip.getBoundingClientRect()
      return {
        width: Math.round(r.width),
        arrow: getComputedStyle(arrow).opacity,
        tip: getComputedStyle(tip).visibility,
        text: getComputedStyle(tip, '::after').content,
        under: t.top >= r.bottom - 1 && t.top - r.bottom < 12,
        inside: t.right <= window.innerWidth && t.left >= 0,
      }
    })
    if (got.width !== before) fail(`year button width changed on hover: ${before} -> ${got.width}`)
    if (got.arrow !== '1') fail(`year arrow not shown on hover (opacity ${got.arrow})`)
    if (got.tip !== 'visible' || got.text !== '"Year In Review"') fail(`year tooltip not shown: ${JSON.stringify(got)}`)
    if (!got.under || !got.inside) fail(`year tooltip misplaced: ${JSON.stringify(got)}`)
  }
  // Type into a text box found by its accessible name (B-69), e.g. { label, text }.
  if (fill) {
    await page.getByRole('textbox', { name: fill.label }).filter({ visible: true }).first().fill(fill.text)
    await page.waitForTimeout(300)
  }
  // Hover the first day of the first Getaway window on the calendar (B-46).
  if (hoverWindow) {
    const date = (await page.locator('[data-window-piece]').first().getAttribute('data-window-piece')).split(' ')[0]
    await page.locator(`[data-date="${date}"]`).hover()
    await page.waitForTimeout(300)
  }
  // B-66: hover the bottom-right day cell (or the last Getaway window day) and
  // check the hover card stays wholly on screen.
  if (hoverCorner) {
    const cells = page.locator(hoverCorner === 'window' ? '[data-window-piece]' : '[data-date]:visible')
    const pick = await cells.evaluateAll((els, kind) => {
      if (kind === 'window') return els.at(-1).getAttribute('data-window-piece').split(' ').at(-1)
      let best = null
      for (const e of els) {
        const r = e.getBoundingClientRect()
        if (!best || r.bottom > best.b + 1 || (Math.abs(r.bottom - best.b) <= 1 && r.right > best.r)) best = { d: e.getAttribute('data-date'), b: r.bottom, r: r.right }
      }
      return best && best.d
    }, hoverCorner)
    await page.locator(`[data-date="${pick}"]`).first().hover()
    await page.waitForTimeout(300)
    const box = await page.locator('[data-hover-preview]').first().evaluate((el) => {
      const r = el.getBoundingClientRect()
      return { top: r.top, left: r.left, bottom: r.bottom, right: r.right, vw: innerWidth, vh: innerHeight }
    }, null, { timeout: 5000 }).catch(() => null)
    if (!box) fail(`no hover card on ${pick}`)
    else if (box.top < 0 || box.left < 0 || box.bottom > box.vh || box.right > box.vw)
      fail(`hover card on ${pick} runs off screen ${JSON.stringify(box)}`)
  }
  // B-65: click the first Getaway card, move the pointer away: its math pop-up
  // must not stay open. Then Shift+Tab, Tab back onto it (keyboard focus): it shows.
  if (clickCard) {
    const card = page.locator('[data-trip] button:not([aria-expanded])').first()
    const box = await card.boundingBox()
    await page.mouse.click(box.x + 20, box.y + box.height / 2)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height + 300)
    await page.waitForTimeout(300)
    if (await page.locator('[role="tooltip"]:visible').count()) fail(`the math pop-up stays open after a click`)
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await page.waitForTimeout(300)
    if (!(await page.locator('[role="tooltip"]:visible').count())) fail(`keyboard focus does not show the math pop-up`)
  }
  // B-61: computers never get the layout switch; phones are laid out at layoutWidth.
  if (!phone && (await page.getByRole('button', { name: /^(Desktop|Mobile) layout$/ }).count())) {
    fail(`a layout switch shows on a computer`)
  }
  if (layoutWidth) {
    await page.waitForTimeout(phone && button ? 2500 : 0) // the switch reloads the page
    const w = await page.evaluate(() => document.documentElement.clientWidth)
    const xl = await page.evaluate(() => matchMedia('(min-width: 1280px)').matches)
    if (w !== layoutWidth) fail(`laid out ${w}px wide, wanted ${layoutWidth}`)
    if (xl !== layoutWidth >= 1280) fail(`(min-width: 1280px) is ${xl}`)
    // Plan 27 rule 2: the whole width fits the screen, not zoomed in on part of it.
    const shown = await page.evaluate(() => Math.round(visualViewport.width))
    if (Math.abs(shown - layoutWidth) > 2) fail(`zoomed in, shows ${shown}px of the ${w}px page`)
    // And the whole layout button is on screen (filter({ visible }) also counts
    // things scrolled or zoomed off it).
    const onScreen = await page.locator('[data-layout-switch]').first().evaluate((el) => {
      const r = el.getBoundingClientRect()
      const v = visualViewport
      return r.left >= v.offsetLeft - 1 && r.right <= v.offsetLeft + v.width + 1 &&
        r.top >= v.offsetTop - 1 && r.bottom <= v.offsetTop + v.height + 1
    }, null, { timeout: 5000 }).catch(() => false)
    if (!onScreen) fail(`the layout button is not wholly on screen`)
  }
  // B-89: scroll to the bottom; the DEMO badge must still be wholly on screen.
  if (scrollEnd) {
    const scrolled = await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight)
      return { y: window.scrollY, doc: document.documentElement.scrollHeight, vh: innerHeight }
    })
    await page.waitForTimeout(300)
    if (!scrolled.y) fail(`the page does not scroll, so this proves nothing ${JSON.stringify(scrolled)}`)
    const onScreen = await page.locator('[data-demo-badge]').first().evaluate((el) => {
      const r = el.getBoundingClientRect()
      return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth
    }, null, { timeout: 5000 }).catch(() => false)
    if (!onScreen) fail(`the DEMO badge scrolled off screen`)
  }
  // B-122: the Calendars grid fits the window without scrolling, and its cards are all one size.
  if (calendarGrid) {
    const fit = await page.evaluate(() => ({
      down: document.documentElement.scrollHeight - innerHeight,
      side: document.documentElement.scrollWidth - innerWidth,
      cards: [...new Set([...document.querySelectorAll('[data-card]')].filter((c) => c.offsetParent).map((c) => {
        const r = c.getBoundingClientRect()
        return `${Math.round(r.width)}x${Math.round(r.height)}`
      }))],
    }))
    if (fit.down > 0) fail(`the Calendars page scrolls down by ${fit.down}px`)
    if (fit.side > 0) fail(`the Calendars page scrolls sideways by ${fit.side}px`)
    if (fit.cards.length !== 1) fail(`calendar cards differ in size: ${fit.cards.join(', ')}`)
  }
  // B-121: scroll the home page as far as it goes; each side rail stays wholly in view, between
  // the bottom of the top bar and the bottom of the window (the rails scroll inside themselves).
  if (stickyRails) {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await page.waitForTimeout(300)
    const rails = await page.evaluate(() => {
      const bar = Math.round(document.querySelector('[data-corner-controls]').getBoundingClientRect().bottom)
      const boxes = [...document.querySelectorAll('main aside')]
        .filter((a) => a.offsetParent)
        .map((a) => {
          const r = a.firstElementChild.getBoundingClientRect()
          return [Math.round(r.top), Math.round(r.bottom)]
        })
      return { bar, vh: innerHeight, scrollY: Math.round(scrollY), boxes }
    })
    if (rails.boxes.length !== 2) fail(`expected two side rails, found ${rails.boxes.length}`)
    else if (rails.boxes.some(([top, bottom]) => top < rails.bar || bottom > rails.vh)) {
      fail(`a side rail is not wholly in view below the top bar ${JSON.stringify(rails)}`)
    }
  }
  // B-129: the calendar's filter row sits on one line, and nothing in the left column
  // runs past its edge or scrolls sideways.
  if (view.filterLine) {
    const m = await page.evaluate(() => {
      const row = document.querySelector('[data-presets]').parentElement
      const kids = [...row.children].filter((e) => e.offsetParent && !e.classList.contains('sr-only'))
      // Middles, not tops: the preset box is a little taller than the buttons beside it.
      const mids = kids.map((e) => { const r = e.getBoundingClientRect(); return (r.top + r.bottom) / 2 }).sort((x, y) => x - y)
      const tops = new Set(mids.map((y) => Math.round((y - mids[0]) / 20)))
      const aside = document.querySelector('[data-day-column]')
      const a = aside.getBoundingClientRect()
      // Past the column's edge, scrolling sideways, or text cut short with an ellipsis.
      const out = [...aside.querySelectorAll('*')]
        .filter((e) => e.offsetParent && !e.closest('.sr-only'))
        .filter((e) => {
          const s = getComputedStyle(e)
          return e.getBoundingClientRect().right > a.right + 1 ||
            (e.scrollWidth > e.clientWidth + 1 && (s.overflowX === 'auto' || s.overflowX === 'scroll' || s.textOverflow === 'ellipsis'))
        })
        .map((e) => `${e.tagName}:${(e.textContent || '').trim().slice(0, 24)}`)
      return {
        lines: tops.size,
        row: Math.round(row.getBoundingClientRect().width),
        need: Math.round(kids.reduce((n, e) => n + e.getBoundingClientRect().width, 0)),
        column: Math.round(a.width),
        out: out.slice(0, 5),
        // A button whose text no longer fits inside it.
        squeezed: [...row.querySelectorAll('button')].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent.trim()),
      }
    })
    if (m.lines > view.filterLine) fail(`the filters take ${m.lines} lines, wanted ${view.filterLine} (${m.need}px of buttons in ${m.row}px)`)
    if (m.squeezed.length) fail(`filter buttons squeezed: ${m.squeezed.join(', ')}`)
    if (m.out.length) fail(`left column (${m.column}px) overflows: ${m.out.join(', ')}`)
  }
  // B-89: outside demo mode there is no DEMO badge.
  if (mock === '0' && (await page.locator('[data-demo-badge]').count())) {
    fail(`the DEMO badge shows outside demo mode`)
  }
  // B-48: Availability panels — how many columns, and all the same width.
  if (columns) {
    const boxes = await page.locator('[data-testid="availability-panels"]:visible section, [data-testid="work-panels"]:visible section').evaluateAll((els) =>
      els.map((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), w: Math.round(r.width) } }))
    const xs = new Set(boxes.map((b) => b.x))
    const ws = new Set(boxes.map((b) => b.w))
    if (xs.size !== columns) fail(`${xs.size} panel columns, wanted ${columns}`)
    if (ws.size !== 1) fail(`panels differ in width (${[...ws].join(', ')})`)
  }
  // B-123: the Settings menu starts at the page's left padding (32px), panels
  // stay 24rem wide, and nothing scrolls sideways.
  if (view.settingsFrame) {
    const m = await page.evaluate(() => {
      const nav = document.querySelector('nav[aria-label="Settings"]')
      const panels = [...document.querySelectorAll('[data-testid="settings-frame"] section')]
      return {
        navX: nav ? Math.round(nav.getBoundingClientRect().x) : -1,
        widths: [...new Set(panels.map((p) => Math.round(p.getBoundingClientRect().width)))],
        sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })
    if (m.navX !== 32) fail(`Settings menu starts ${m.navX}px from the left, wanted 32`)
    if (m.widths.length !== 1 || m.widths[0] !== 384) fail(`panel widths ${m.widths.join(', ')}, wanted 384`)
    if (m.sideways) fail(`the page scrolls sideways`)
  }
  // B-74: each rhythm row's label and detail together take at most two lines,
  // and the value stays on one.
  if (railLines) {
    const rows = await page.locator('[data-rail-row^="ritual:"]').evaluateAll((els) =>
      els.map((row) => {
        const lines = (el) => {
          if (!el) return 0
          const lh = parseFloat(getComputedStyle(el).lineHeight)
          return Math.round(el.getBoundingClientRect().height / lh)
        }
        const ps = [...row.querySelectorAll('[data-rail-text] p')]
        return { key: row.dataset.railRow, text: ps.reduce((n, p) => n + lines(p), 0), value: lines(row.querySelector('[data-rail-value]')) }
      }))
    if (!rows.length) fail(`no rhythm rows`)
    for (const r of rows) {
      if (r.text > railLines) fail(`${r.key} text takes ${r.text} lines, wanted at most ${railLines}`)
      if (r.value !== 1) fail(`${r.key} value wraps (${r.value} lines)`)
    }
  }
  // B-94: each shadcn variable paints the same color as the palette class it
  // bridges to (resolved by the browser, so remaps and inline accents count),
  // the page background is --background, and `bridge` lists exact values.
  if (bridge) {
    const PAIRS = {
      background: ['ash-100', 'ash-900'], foreground: ['ash-900', 'ash-100'],
      card: ['white', 'ash-800'], 'card-foreground': ['ash-900', 'ash-100'],
      popover: ['white', 'ash-800'], primary: ['brand-500', 'brand-500'],
      'primary-foreground': ['brand-950', 'brand-950'], secondary: ['ash-100', 'ash-700'],
      muted: ['ash-100', 'ash-800'], 'muted-foreground': ['ash-500', 'ash-400'],
      accent: ['ash-100', 'ash-700'], destructive: ['rose-600', 'rose-400'],
      border: ['ash-200', 'ash-700'], input: ['ash-300', 'ash-600'], ring: ['brand-500', 'brand-500'],
    }
    const got = await page.evaluate(({ pairs, isDark }) => {
      const probe = document.createElement('div')
      document.body.append(probe)
      const paint = (v) => {
        probe.style.backgroundColor = `var(${v})`
        return getComputedStyle(probe).backgroundColor
      }
      const out = { body: getComputedStyle(document.body).backgroundColor }
      for (const [name, [l, d]] of Object.entries(pairs)) out[name] = [paint(`--${name}`), paint(`--color-${isDark ? d : l}`)]
      probe.remove()
      return out
    }, { pairs: PAIRS, isDark: theme !== 'light' })
    for (const v of Object.keys(PAIRS)) {
      const [shadcn, palette] = got[v]
      if (shadcn !== palette) fail(`--${v} is ${shadcn}, the app's color is ${palette}`)
    }
    if (got.body !== got.background[0]) fail(`page background ${got.body} is not --background ${got.background[0]}`)
    for (const [v, want] of Object.entries(bridge)) {
      if (got[v][0] !== want) fail(`--${v} is ${got[v][0]}, wanted ${want}`)
    }
  }
  const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
  if (isDark !== (theme !== 'light')) fail('wrong theme')
}

module.exports = {
  build: 'npx vite build',
  serve: 'node node_modules/vite/bin/vite.js preview --port 4173 --strictPort',
  url: 'http://localhost:4173/',
  // The demo data follows the date, so a fixed one keeps the pictures the same every day.
  now: '2026-12-29T10:00:00-05:00',
  timezone: 'America/New_York',
  views: SHOTS.map((shot) => ({
    ...shot,
    // B-61: phone emulation honours the viewport meta tag and reports touch input.
    ...(shot.phone ? { context: { isMobile: true, hasTouch: true, deviceScaleFactor: 3, screen: { width: shot.width, height: shot.height } } } : {}),
  })),
  open,
  act,
}
