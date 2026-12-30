// Biryani keeps this file up to date and replaces any change to it.
// Used by screens.cjs. Compares the pictures of a pull request with those of main, puts
// lookalikes together, and saves what's left for the reviewer in screenshots/changed/:
// one picture per change, before and after, and list.md, which says what each one is.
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
  const tiles = new Uint8Array(columns * rows)
  let [count, left, top, right, bottom] = [0, w, h, 0, 0]
  for (let i = 0, p = 0; p < w * h; p++, i += 4) {
    if ([0, 1, 2, 3].every((c) => Math.abs(x.pixels[i + c] - y.pixels[i + c]) <= 16)) continue
    const [px, py] = [p % w, Math.floor(p / w)]
    count++
    tiles[Math.floor(py / TILE) * columns + Math.floor(px / TILE)] = 1
    left = Math.min(left, px); right = Math.max(right, px + 1)
    top = Math.min(top, py); bottom = Math.max(bottom, py + 1)
  }
  if (!count) return null

  // The same change as in an earlier view: in the same places, and it looks the same there.
  window.groups ??= []
  const alike = window.groups.find((g) => {
    if (g.w !== w || g.h !== h) return false
    let [both, either, off, seen] = [0, 0, 0, 0]
    for (let t = 0; t < tiles.length; t++) {
      if (!tiles[t] && !g.tiles[t]) continue
      either++
      if (tiles[t] && g.tiles[t]) both++
      const [tx, ty] = [(t % columns) * TILE, Math.floor(t / columns) * TILE]
      for (let py = ty; py < Math.min(ty + TILE, h); py += 4) {
        for (let px = tx; px < Math.min(tx + TILE, w); px += 4) {
          const i = (py * w + px) * 4
          off += Math.max(...[0, 1, 2].map((c) => Math.abs(y.pixels[i + c] - g.pixels[i + c])))
          seen++
        }
      }
    }
    return both / either > 0.8 && off / seen < 6
  })
  if (alike) return { like: alike.name }
  window.groups.push({ name, w, h, tiles, pixels: y.pixels })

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

// before and after are folders with pictures, out is where the reviewer's go.
async function compare(browser, before, after, out) {
  const pictures = (folder) => readdirSync(folder).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)).sort()
  const [old, now] = [pictures(before), pictures(after)]
  const fresh = now.filter((name) => !old.includes(name))
  const gone = old.filter((name) => !now.includes(name))
  const changes = new Map()
  let changed = 0
  const page = await browser.newPage()
  for (const name of now.filter((n) => old.includes(n))) {
    const [a, b] = [before, after].map((folder) => readFileSync(join(folder, `${name}.png`)))
    if (a.equals(b)) continue
    const found = await page.evaluate(look, { name, before: a.toString('base64'), after: b.toString('base64') })
    if (!found) continue
    changed++
    if (found.like) changes.get(found.like).also.push(name)
    else changes.set(name, { name, ...found, also: [] })
  }
  await page.close()

  // New views first, then what shows in the most views, then the biggest.
  const all = [
    ...fresh.map((name) => ({ name, also: [] })),
    ...[...changes.values()].sort((a, b) => b.also.length - a.also.length || b.count - a.count),
  ]
  const [shown, left] = [all.slice(0, MOST), all.slice(MOST)]
  mkdirSync(out)
  for (const { name, picture } of shown) {
    if (picture) writeFileSync(join(out, `${name}.png`), Buffer.from(picture, 'base64'))
    else copyFileSync(join(after, `${name}.png`), join(out, `${name}.png`))
  }
  const says = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`
  const summary = `${says(now.length, 'view')} compared with main: ${changed} changed, ${fresh.length} new, ${gone.length} gone.`
  writeFileSync(join(out, 'list.md'), [
    '# What looks different', '', summary,
    'Every view as a whole, as it is now, is in `screenshots/`.', '',
    ...(shown.length ? ['## Look at these', ''] : ['Nothing looks different.', '']),
    ...shown.map(({ name, picture, also }) => `- \`screenshots/changed/${name}.png\`: ${picture ? 'before and after' : 'a new view'}${also.length ? `. The same change shows in ${also.join(', ')}` : ''}`),
    ...(left.length ? ['', '## Left out, because there were too many', '', ...left.map(({ name }) => `- \`screenshots/${name}.png\``)] : []),
    ...(gone.length ? ['', '## No longer checked', '', ...gone.map((name) => `- ${name}`)] : []),
    '',
  ].join('\n'))
  return `${summary} ${says(shown.length, 'picture')} for the reviewer${left.length ? `, ${left.length} left out` : ''}.`
}

module.exports = { compare }
