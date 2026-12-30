// Biryani keeps this file up to date and replaces any change to it.
// Opens the app in a headless browser, checks every view the project lists, and saves a
// picture of each in screenshots/. No Claude. Run it from the project's folder with
//   node .github/biryani/screens.cjs        ONLY=settings: just the views with that in their name
// It needs Playwright, which may be outside the project: NODE_PATH, or /tmp/node_modules.
//
// The views are the project's own, in the file that "screens" in .github/biryani.json names:
//   module.exports = {
//     build: 'npm run build',             // optional
//     serve: 'npm run preview',           // starts the app, and is stopped at the end
//     url: 'http://localhost:4173/',
//     now: '2027-01-05T10:00:00-05:00',   // the date the app sees, so pictures stay the same
//     timezone: 'America/New_York',       // optional
//     views: [{ name: 'home-dark', width: 1600, height: 1000, path: '?demo=1', expect: ['Hello'] }],
//     open: async (page, view, { url }) => {},   // optional: how to get to a view
//     act: async (page, view, { fail }) => {},   // optional: clicks, and checks of your own
//   }
// A view can also have its own `now`, `full: true` for the whole page, and `context` for more
// browser settings, such as a phone's. `atOnce` says how many views are open at a time.
const { spawn, execSync } = require('node:child_process')
const { existsSync, mkdirSync, readFileSync, rmSync } = require('node:fs')
const { availableParallelism } = require('node:os')
const { join, resolve } = require('node:path')

const OUT = 'screenshots'
const VIEW_LIMIT = 60_000

function stop(why) {
  console.error(why)
  process.exit(1)
}

function playwright() {
  for (const place of ['playwright', '/tmp/node_modules/playwright']) {
    try {
      return require(place)
    } catch (e) {
      if (e.code !== 'MODULE_NOT_FOUND') throw e
    }
  }
  stop('Playwright is not installed. Run: npm install --prefix /tmp playwright && /tmp/node_modules/.bin/playwright install chromium')
}

function project() {
  const file = JSON.parse(readFileSync(join(__dirname, '../biryani.json'), 'utf8')).screens
  if (!file || !existsSync(file)) stop(`"screens" in .github/biryani.json must name the file with the views, not ${JSON.stringify(file)}.`)
  const config = require(resolve(file))
  for (const key of ['serve', 'url', 'now']) if (!config[key]) stop(`${file} has no "${key}".`)
  const seen = new Set()
  for (const { name, width, height, now } of config.views ?? []) {
    if (!/^[\w-]+$/.test(name ?? '')) stop(`${file}: a view's name may only use letters, digits, - and _, not ${JSON.stringify(name)}.`)
    if (seen.has(name)) stop(`${file}: two views are called ${name}.`)
    if (!width || !height) stop(`${file}: ${name} has no width or height.`)
    if (isNaN(new Date(now ?? config.now))) stop(`${file}: "now" is not a date.`)
    seen.add(name)
  }
  const views = (config.views ?? []).filter((v) => !process.env.ONLY || v.name.includes(process.env.ONLY))
  if (!views.length) stop(`${file} has no views to check.`)
  return { ...config, views }
}

const answers = (url) => fetch(url).then((r) => r.ok, () => false)
const pause = (ms) => new Promise((done) => setTimeout(done, ms))

// Starts the app. Whatever it started has to go at the end, or whoever runs this waits forever.
async function start({ serve, url }) {
  if (await answers(url)) stop(`Something already runs at ${url}. Stop it first, or this would check the wrong app.`)
  const server = spawn(serve, { shell: true, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
  let said = ''
  for (const s of [server.stdout, server.stderr]) s.on('data', (d) => { said = (said + d).slice(-2000) })
  const end = () => { try { process.kill(-server.pid) } catch { /* already gone */ } }
  process.on('exit', end)
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(1))
  for (const giveUp = Date.now() + 30_000; !(await answers(url)); await pause(100)) {
    if (server.exitCode !== null || Date.now() > giveUp) stop(`The app did not start at ${url} with: ${serve}\n${said}`)
  }
}

// Ready: fonts are there, and for 400 ms nothing changed and nothing moved. An app that never
// sits still is looked at after 10 seconds.
const ready = (page) => page.evaluate(async () => {
  await document.fonts.ready
  await new Promise((done) => {
    let last = performance.now()
    const start = last
    const watch = new MutationObserver(() => { last = performance.now() })
    watch.observe(document, { subtree: true, childList: true, attributes: true, characterData: true })
    const look = setInterval(() => {
      const now = performance.now()
      const moving = document.getAnimations().some((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime))
      if (moving || !document.body?.innerText.trim()) last = now
      if (now - last < 400 && now - start < 10_000) return
      clearInterval(look)
      watch.disconnect()
      done()
    }, 50)
  })
})

async function check(browser, config, view, fail) {
  const context = await browser.newContext({
    viewport: { width: view.width, height: view.height },
    ...(config.timezone ? { timezoneId: config.timezone } : {}),
    ...view.context,
  })
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(10_000)
    page.on('pageerror', (e) => fail(e.message))
    // The date stands still, timers still run.
    await page.clock.setFixedTime(new Date(view.now ?? config.now))
    if (config.open) await config.open(page, view, { url: config.url })
    else await page.goto(new URL(view.path ?? '', config.url).href)
    await ready(page)
    try {
      await config.act?.(page, view, { fail })
      for (const wanted of view.expect ?? []) {
        if (!(await page.getByText(wanted).filter({ visible: true }).count())) fail(`"${wanted}" is not on screen`)
      }
      if (!(await page.locator('body').innerText()).trim()) fail('the page is blank')
    } finally {
      // Also when something went wrong: then the picture helps most.
      await page.screenshot({ path: join(OUT, `${view.name}.png`), fullPage: !!view.full })
    }
  } finally {
    await context.close()
  }
}

async function main() {
  const { chromium } = playwright()
  const config = project()
  if (config.build) execSync(config.build, { stdio: 'inherit' })
  await start(config)
  rmSync(OUT, { recursive: true, force: true })
  mkdirSync(OUT)
  const browser = await chromium.launch()
  const began = Date.now()
  const problems = []
  const waiting = [...config.views]
  const atOnce = config.atOnce ?? Math.max(2, Math.round(availableParallelism() * 1.5))
  await Promise.all(Array.from({ length: atOnce }, async () => {
    for (let view; (view = waiting.shift());) {
      const fail = (what) => problems.push(`${view.name}: ${what.replace(/\x1b\[[0-9;]*m/g, '')}`)
      let timer
      const limit = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`not done after ${VIEW_LIMIT / 1000} seconds`)), VIEW_LIMIT) })
      // One view that breaks doesn't hide what's wrong with the others.
      await Promise.race([check(browser, config, view, fail), limit])
        .catch((e) => fail(e.message.split('\n').slice(0, 12).join(' | ')))
      clearTimeout(timer)
    }
  }))
  await Promise.race([browser.close(), pause(5000)])
  console.log(`Checked ${config.views.length} views in ${Math.round((Date.now() - began) / 1000)} seconds, ${atOnce} at a time.`)
  if (problems.length) stop(problems.sort().join('\n'))
  process.exit(0)
}

main().catch((e) => stop(e.stack))
