// Biryani keeps this file up to date and replaces any change to it.
// Used by screens.cjs. Compares the pictures of a pull request with those of main, puts
// lookalikes together, and saves what's left for the reviewer in screenshots/changed/:
// one picture per change, before and after, and list.md, which says what each one is. new.json names
// the views of screens that main doesn't have at all.
const { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')

const MOST = 20

// Runs in the browser, which is the one thing here that can read pictures. Looks at one view.
async function look({ name, before, after }) {
  const load = async (data) => {
    const image = new Image()
    image.src = `data:image/png;base64,${data}`
    await image.decode()
    return image
  }
  const [a, b] = [await load(before), await load(after)]
  const [w, h] = [Math.max(a.width, b.width), Math.max(a.height, b.height)]
  const draw = (image) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.drawImage(image, 0, 0)
    return { canvas, pixels: context.getImageData(0, 0, w, h).data }
  }
  const [x, y] = [draw(a), draw(b)]
  const TILE = 20
  const [columns, rows] = [Math.ceil(w / TILE), Math.ceil(h / TILE)]
  // For each tile that changed: the box around the pixels in it that did, and how many did.
  const tiles = new Map()
  for (let i = 0, p = 0; p < w * h; p++, i += 4) {
    if ([0, 1, 2, 3].every((c) => Math.abs(x.pixels[i + c] - y.pixels[i + c]) <= 16)) continue
    const [px, py] = [p % w, Math.floor(p / w)]
    const key = Math.floor(py / TILE) * columns + Math.floor(px / TILE)
    const box = tiles.get(key)
    if (!box) tiles.set(key, [px, py, px + 1, py + 1, 1])
    else tiles.set(key, [Math.min(box[0], px), box[1], Math.max(box[2], px + 1), py + 1, box[4] + 1])
  }
  if (!tiles.size) return null

  // Tiles next to each other, or with one between them, are one spot.
  const spots = []
  for (const first of [...tiles.keys()]) {
    if (!tiles.has(first)) continue
    let spot = tiles.get(first)
    tiles.delete(first)
    for (const queue = [first]; queue.length;) {
      const key = queue.pop()
      const [tx, ty] = [key % columns, Math.floor(key / columns)]
      for (let ny = ty - 2; ny <= ty + 2; ny++) {
        for (let nx = Math.max(0, tx - 2); nx <= Math.min(columns - 1, tx + 2); nx++) {
          const box = tiles.get(ny * columns + nx)
          if (!box) continue
          tiles.delete(ny * columns + nx)
          queue.push(ny * columns + nx)
          spot = [Math.min(spot[0], box[0]), Math.min(spot[1], box[1]), Math.max(spot[2], box[2]), Math.max(spot[3], box[3]), spot[4] + box[4]]
        }
      }
    }
    // Nobody sees a speck, and drawing the same thing twice can leave one.
    if (spot[4] >= 5) spots.push(spot)
  }
  if (!spots.length) return null

  // A spot that looked the same before, and looks the same now, as one in an earlier view
  // needs no second look, wherever it is on the screen.
  window.known ??= []
  const cut = (pixels, [l, t, r, b]) => {
    const part = new Uint8Array((r - l) * (b - t) * 3)
    for (let py = t, o = 0; py < b; py++) for (let px = l; px < r; px++) for (let c = 0; c < 3; c++) part[o++] = pixels[(py * w + px) * 4 + c]
    return part
  }
  const alike = (one, two, width, other, height) => {
    let [off, seen] = [0, 0]
    for (let py = 0; py < height; py++) {
      for (let px = 0; px < Math.min(width, other); px++) {
        for (let c = 0; c < 3; c++) off += Math.abs(one[(py * width + px) * 3 + c] - two[(py * other + px) * 3 + c])
        seen += 3
      }
    }
    return off / seen < 5
  }
  const like = new Set()
  const fresh = []
  for (const spot of spots) {
    const [sw, sh] = [spot[2] - spot[0], spot[3] - spot[1]]
    const [was, is] = [cut(x.pixels, spot), cut(y.pixels, spot)]
    const twin = window.known.find((k) => Math.abs(k.sw - sw) <= 2 && Math.abs(k.sh - sh) <= 2 &&
      alike(k.is, is, k.sw, sw, Math.min(k.sh, sh)) && alike(k.was, was, k.sw, sw, Math.min(k.sh, sh)))
    if (twin) like.add(twin.name)
    else fresh.push({ name, sw, sh, was, is, spot })
  }
  if (!fresh.length) return { like: [...like] }
  window.known.push(...fresh)
  const [left, top] = [0, 1].map((n) => Math.min(...fresh.map((f) => f.spot[n])))
  const [right, bottom] = [2, 3].map((n) => Math.max(...fresh.map((f) => f.spot[n])))
  const count = fresh.reduce((sum, f) => sum + f.sw * f.sh, 0)

  // What changed, with enough around it to judge size and place.
  const grow = (from, to, least, limit) => {
    const extra = Math.max(80, (least - (to - from)) / 2)
    return [Math.max(0, Math.floor(from - extra)), Math.min(limit, Math.ceil(to + extra))]
  }
  const [[x0, x1], [y0, y1]] = [grow(left, right, 760, w), grow(top, bottom, 480, h)]
  const [cw, ch, bar] = [x1 - x0, y1 - y0, 36]
  const beside = Math.min(1, 1600 / (2 * cw), 1900 / ch)
  const below = Math.min(1, 1600 / cw, 1900 / (2 * ch))
  const scale = Math.max(beside, below)
  const [sw, sh] = [Math.round(cw * scale), Math.round(ch * scale)]
  const sideways = beside >= below
  const sheet = Object.assign(document.createElement('canvas'), { width: sideways ? sw * 2 + 8 : sw, height: sideways ? sh + bar : (sh + bar) * 2 })
  const paint = sheet.getContext('2d')
  paint.fillStyle = '#d0208f'
  paint.fillRect(0, 0, sheet.width, sheet.height)
  paint.font = 'bold 22px sans-serif'
  for (const [n, [title, from]] of [['BEFORE', x], ['AFTER', y]].entries()) {
    const [ox, oy] = sideways ? [n * (sw + 8), 0] : [0, n * (sh + bar)]
    paint.fillStyle = '#ffffff'
    paint.fillText(title, ox + 10, oy + 26)
    paint.drawImage(from.canvas, x0, y0, cw, ch, ox, oy + bar, sw, sh)
  }
  return { count, picture: sheet.toDataURL('image/png').split(',')[1] }
}

// before and after are folders with pictures of the same views, out is where the reviewer's go. known
// are the names of main's own views, gone those that are no longer in the list, and code the changed
// files that say what a screen looks like.
async function compare(browser, before, after, out, { known = [], gone = [], code = [] } = {}) {
  const pictures = (folder) => readdirSync(folder).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)).sort()
  const [old, now] = [pictures(before), pictures(after)]
  const fresh = now.filter((name) => !old.includes(name))
  const changes = new Map()
  const same = []
  let changed = 0
  const page = await browser.newPage()
  // A view that was added or renamed is there to show this change, so it's the one that lookalikes
  // are measured against, and it comes first in the list.
  const added = (name) => !known.includes(name)
  for (const name of now.filter((n) => old.includes(n)).sort((a, b) => added(b) - added(a))) {
    const [a, b] = [before, after].map((folder) => readFileSync(join(folder, `${name}.png`)))
    const found = a.equals(b) ? null : await page.evaluate(look, { name, before: a.toString('base64'), after: b.toString('base64') })
    if (!found) {
      if (added(name)) same.push(name)
      continue
    }
    changed++
    if (found.like) for (const first of found.like) changes.get(first).also.push(name)
    else changes.set(name, { name, ...found, also: [] })
  }
  await page.close()

  const made = fresh.filter(added)
  // New views first, then what shows in the most views, then the biggest.
  const all = [
    ...fresh.map((name) => ({ name, also: [] })),
    ...[...changes.values()].sort((a, b) => added(b.name) - added(a.name) || b.also.length - a.also.length || b.count - a.count),
  ]
  const [shown, left] = [all.slice(0, MOST), all.slice(MOST)]
  mkdirSync(out)
  for (const { name, picture } of shown) {
    if (picture) writeFileSync(join(out, `${name}.png`), Buffer.from(picture, 'base64'))
    else copyFileSync(join(after, `${name}.png`), join(out, `${name}.png`))
  }
  const says = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`
  const summary = `${says(now.length, 'view')} compared with main: ${changed} changed, ${fresh.length} new, ${gone.length} gone.`
  // Either nobody sees the change, or no view shows it.
  const unseen = !all.length && code.length ? code : []
  writeFileSync(join(out, 'new.json'), JSON.stringify(made))
  const list = [
    '# What looks different', '', summary,
    'Every view as a whole, as it is now, is in `screenshots/`.', '',
    ...(shown.length ? ['## Look at these', ''] : ['Nothing looks different.', '']),
    ...shown.map(({ name, picture, also }) => `- \`screenshots/changed/${name}.png\`: ${picture ? 'before and after' : made.includes(name) ? 'a new view. The old version has no such screen' : 'a new view'}${also.length ? `. The same shows in ${also.join(', ')}` : ''}`),
    ...(left.length ? ['', '## Left out, because there were too many', '', ...left.map(({ name }) => `- \`screenshots/${name}.png\``)] : []),
    ...(unseen.length ? [`**Screen code changed, but no picture did:** ${unseen.slice(0, 5).map((f) => `\`${f}\``).join(', ')}${unseen.length > 5 ? ` and ${unseen.length - 5} more` : ''}. If anyone can see the change, no view shows it yet.`, ''] : []),
    ...(same.length ? ['', '## New views that look the same in main', '', ...same.map((name) => `- ${name}`)] : []),
    ...(gone.length ? ['', '## No longer checked', '', ...gone.map((name) => `- ${name}`)] : []),
    '',
  ].join('\n')
  writeFileSync(join(out, 'list.md'), list)
  const line = `${summary} ${says(shown.length, 'picture')} for the reviewer${left.length ? `, ${left.length} left out` : ''}.`
  return { summary: line, list }
}

module.exports = { compare }
