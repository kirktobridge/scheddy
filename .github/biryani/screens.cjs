// Biryani keeps this file up to date and replaces any change to it.
// Opens the app in a headless browser, checks every view the project lists, and saves a
// picture of each in screenshots/. No Claude. Run it from the project's folder with
//   node .github/biryani/screens.cjs        ONLY=settings: just the views with that in their name
// On a pull request it also opens the same views in main, and saves what changed in
// screenshots/changed/. Add --compare to do that anywhere else, before there is a pull request.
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
const { spawn, execFileSync, execSync } = require('node:child_process')
const { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } = require('node:fs')
const { availableParallelism, tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const { compare } = require('./compare.cjs')
const probe = require('./probe.cjs')

const OUT = 'screenshots'
const COMPARE = process.argv.includes('--compare')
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

function project(folder) {
  const file = JSON.parse(readFileSync(join(folder, '.github/biryani.json'), 'utf8')).screens
  if (!file || !existsSync(join(folder, file))) throw new Error(`"screens" in .github/biryani.json must name the file with the views, not ${JSON.stringify(file)}.`)
  const config = require(resolve(folder, file))
  for (const key of ['serve', 'url', 'now']) if (!config[key]) throw new Error(`${file} has no "${key}".`)
  const seen = new Set()
  for (const { name, width, height, now } of config.views ?? []) {
    if (!/^[\w-]+$/.test(name ?? '')) throw new Error(`${file}: a view's name may only use letters, digits, - and _, not ${JSON.stringify(name)}.`)
    if (seen.has(name)) throw new Error(`${file}: two views are called ${name}.`)
    if (!width || !height) throw new Error(`${file}: ${name} has no width or height.`)
    if (isNaN(new Date(now ?? config.now))) throw new Error(`${file}: "now" is not a date.`)
    seen.add(name)
  }
  const views = (config.views ?? []).filter((v) => !process.env.ONLY || v.name.includes(process.env.ONLY))
  if (!views.length) throw new Error(`${file} has no views to check.`)
  return { ...config, views }
}

const answers = (url) => fetch(url).then((r) => r.ok, () => false)
const pause = (ms) => new Promise((done) => setTimeout(done, ms))

// Starts the app, and gives back what stops it. Whatever it started has to go at the end, or
// whoever runs this waits forever.
async function start({ serve, url }, folder) {
  if (await answers(url)) throw new Error(`Something already runs at ${url}. Stop it first, or this would check the wrong app.`)
  const server = spawn(serve, { cwd: folder, shell: true, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
  let said = ''
  for (const s of [server.stdout, server.stderr]) s.on('data', (d) => { said = (said + d).slice(-2000) })
  const end = () => { try { process.kill(-server.pid) } catch { /* already gone */ } }
  process.on('exit', end)
  for (const giveUp = Date.now() + 30_000; !(await answers(url)); await pause(100)) {
    if (server.exitCode !== null || Date.now() > giveUp) throw new Error(`The app did not start at ${url} with: ${serve}\n${said}`)
  }
  return async () => {
    end()
    for (const giveUp = Date.now() + 10_000; (await answers(url)) && Date.now() < giveUp;) await pause(100)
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

// config says how to get to the view, url where the app runs. unfit is for the project's own checks.
async function check(browser, config, view, url, out, { fail, unfit, find }) {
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
    if (config.open) await config.open(page, view, { url })
    else await page.goto(new URL(view.path ?? '', url).href)
    await ready(page)
    try {
      await config.act?.(page, view, { fail: unfit })
      for (const wanted of view.expect ?? []) {
        if (!(await page.getByText(wanted).filter({ visible: true }).count())) fail(`"${wanted}" is not on screen`)
      }
      if (!(await page.locator('body').innerText()).trim()) fail('the page is blank')
      for (const what of await page.evaluate(probe)) find(what)
    } finally {
      // Also when something went wrong: then the picture helps most.
      await page.screenshot({ path: join(out, `${view.name}.png`), fullPage: !!view.full })
    }
  } finally {
    await context.close()
  }
}

// Builds and starts the app in a folder, opens the views, and saves their pictures in out. Each
// view comes with one or more ways to get to it: { config, view }. The next one is only tried if
// the steps of the one before don't work. missing: the views that none of them got to.
async function shoot(browser, folder, app, views, out) {
  if (app.build) execSync(app.build, { cwd: folder, stdio: COMPARE ? ['ignore', 'ignore', 'inherit'] : 'inherit', timeout: 300_000 })
  const end = await start(app, folder)
  const began = Date.now()
  const [problems, found, missing] = [[], [], []]
  const waiting = [...views]
  const atOnce = app.atOnce ?? Math.max(2, Math.round(availableParallelism() * 1.5))
  await Promise.all(Array.from({ length: atOnce }, async () => {
    for (let ways; (ways = waiting.shift());) {
      const { name } = ways[0].view
      let broke
      for (const [n, { config, view }] of ways.entries()) {
        let off = false
        broke = false
        const fail = (what) => problems.push(`${name}: ${what.replace(/\x1b\[[0-9;]*m/g, '')}`)
        const says = { fail, unfit: (what) => { off = true; fail(what) }, find: (what) => found.push({ view: name, what }) }
        let timer
        const limit = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`not done after ${VIEW_LIMIT / 1000} seconds`)), VIEW_LIMIT) })
        // One view that breaks doesn't hide what's wrong with the others.
        await Promise.race([check(browser, config, view, app.url, out, says), limit])
          .catch((e) => { broke = true; fail(e.message.split('\n').slice(0, 12).join(' | ')) })
        clearTimeout(timer)
        if (!broke && !(off && n + 1 < ways.length)) break
      }
      if (broke) missing.push(name)
    }
  }))
  await end()
  console.log(`Checked ${views.length} views in ${Math.round((Date.now() - began) / 1000)} seconds, ${atOnce} at a time.`)
  return { problems: problems.sort(), found, missing }
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', timeout: 60_000, maxBuffer: 2 ** 26, stdio: ['ignore', 'pipe', 'ignore'] })

// The commit of main that this pull request was put on top of. GitHub checks out both together.
function mainCommit() {
  if (COMPARE) return git('merge-base', 'origin/main', 'HEAD').trim()
  const parents = [...git('cat-file', '-p', 'HEAD').split('\n\n')[0].matchAll(/^parent (\w+)$/gm)].map((m) => m[1])
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).pull_request
  const commit = parents.length === 2 && parents[1] === event.head.sha ? parents[0] : event.base.sha
  try { git('cat-file', '-e', `${commit}^{tree}`) } catch { git('fetch', '--quiet', '--depth=1', 'origin', commit) }
  return commit
}

// Changed files that say what a screen looks like, in any kind of web app. Tests don't.
const screenCode = (commit) => git('diff', '--name-only', commit).split('\n').filter((f) =>
  /\.(tsx|jsx|vue|svelte|astro|css|scss|sass|less|html?|hbs|ejs|erb)$/.test(f) &&
  !/(^|\/)(tests?|__tests__|e2e|docs|\.[^/]+)\/|\.(test|spec|stories)\./.test(f))

// The same views in main, so that the reviewer only gets what this pull request changes.
// Only for that, so nothing that goes wrong here fails the check.
async function changes(browser, config, found) {
  const work = mkdtempSync(join(tmpdir(), 'biryani-main-'))
  try {
    const [folder, before] = [join(work, 'app'), join(work, 'pictures')]
    mkdirSync(folder)
    mkdirSync(before)
    const commit = mainCommit()
    execFileSync('tar', ['-x', '-C', folder], { input: execFileSync('git', ['archive', commit], { maxBuffer: 2 ** 30 }) })
    if (existsSync('node_modules')) symlinkSync(resolve('node_modules'), join(folder, 'node_modules'))
    if (!JSON.parse(readFileSync(join(folder, '.github/biryani.json'), 'utf8')).screens) throw new Error('main has no list of views yet')
    // This pull request's list, so a renamed view still has a "before". Where its steps don't work
    // in main, main's own view with that name does, on the same date.
    const old = project(folder)
    const theirs = new Map(old.views.map((view) => [view.name, { config: { ...old, now: config.now, timezone: config.timezone }, view }]))
    const main = await shoot(browser, folder, old, config.views.map((view) => [{ config, view }, theirs.get(view.name)].filter(Boolean)), before)
    // Steps that stopped halfway leave a picture of something else.
    for (const name of main.missing) rmSync(join(before, `${name}.png`), { force: true })
    for (const problem of main.problems.filter((p) => main.missing.some((name) => p.startsWith(`${name}: `)))) console.log(`Not in main: ${problem}`)
    const mine = new Set(config.views.map(({ name }) => name))
    const { summary, list } = await compare(browser, before, OUT, join(OUT, 'changed'), {
      known: [...theirs.keys()], gone: [...theirs.keys()].filter((name) => !mine.has(name)), code: screenCode(commit),
    })
    // Only what main doesn't have anywhere is this pull request's.
    const had = new Set(main.found.map(({ what }) => what))
    const fresh = found.filter(({ what }) => !had.has(what))
    writeFileSync(join(OUT, 'changed/found.json'), JSON.stringify(fresh))
    console.log(COMPARE ? list : summary)
    if (COMPARE) tell(fresh, 'Your change broke this, so it would be sent back')
  } catch (e) {
    rmSync(join(OUT, 'changed'), { recursive: true, force: true })
    console.log(`::warning::The pictures could not be compared with main: ${e.message.split('\n')[0]}`)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

function tell(found, title) {
  if (!found.length) return
  const views = Map.groupBy(found, ({ what }) => what)
  console.log(`${title}:\n${[...views].map(([what, all]) => `  ${what} (${all[0].view}${all.length > 1 ? ` and ${all.length - 1} more` : ''})`).join('\n')}`)
}

async function main() {
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(1))
  const { chromium } = playwright()
  const config = project('.')
  rmSync(OUT, { recursive: true, force: true })
  mkdirSync(OUT)
  const browser = await chromium.launch()
  const { problems, found } = await shoot(browser, '.', config, config.views.map((view) => [{ config, view }]), OUT)
  if (!COMPARE) tell(found, 'Worth a look. If your change did this, it gets sent back')
  if (!problems.length && !process.env.ONLY && (COMPARE || process.env.GITHUB_EVENT_NAME === 'pull_request')) await changes(browser, config, found)
  await Promise.race([browser.close(), pause(5000)])
  if (problems.length) stop(problems.join('\n'))
  process.exit(0)
}

main().catch((e) => stop(e.stack))
