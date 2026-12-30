// Biryani keeps this file up to date and replaces any change to it.
// Used by screens.cjs. Runs inside the page and finds what is broken in any app, whatever it's
// supposed to look like: text that is cut off, text on top of other text, and buttons and fields
// that can't be reached. It compares the page with itself, so there is no list to maintain.
module.exports = () => {
  const out = []
  const label = (e) => `${e.tagName.toLowerCase()} "${(e.innerText || e.value || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`
  const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  const parents = (e) => { const p = []; for (let x = e; x && x !== document.documentElement; x = x.parentElement) p.push(x); return p }
  const texts = []
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n; (n = walk.nextNode());) {
    const e = n.parentElement
    if (!n.data.trim() || !e || !seen(e) || e.closest('script,style,svg')) continue
    const range = document.createRange(); range.selectNodeContents(n)
    for (const r of range.getClientRects()) if (r.width > 2 && r.height > 2) texts.push({ e, r })
  }
  const visible = []
  for (const t of texts) {
    let box = { l: -1e6, t: -1e6, r: 1e6, b: 1e6 }, hard = null, scrolls = false, tiny = false, dots = false
    for (const p of parents(t.e)) {
      const s = getComputedStyle(p), b = p.getBoundingClientRect()
      if (b.width <= 2 || b.height <= 2 && s.overflow !== 'visible') tiny = true
      if (s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none') dots = true
      for (const [axis, lo, hi] of [['overflowX', 'l', 'r'], ['overflowY', 't', 'b']]) {
        const o = s[axis]; if (o === 'visible') continue
        const [a, z] = axis === 'overflowX' ? [b.left, b.right] : [b.top, b.bottom]
        const [ra, rz] = axis === 'overflowX' ? [t.r.left, t.r.right] : [t.r.top, t.r.bottom]
        if (ra < a - 2 || rz > z + 2) { if (o === 'auto' || o === 'scroll') scrolls = true; else if (!hard) hard = p }
        box[lo] = Math.max(box[lo], a); box[hi] = Math.min(box[hi], z)
      }
    }
    if (tiny) continue
    if (hard && !scrolls && !dots) out.push(['Text is cut off', label(t.e)])
    if (Math.min(t.r.right, box.r) - Math.max(t.r.left, box.l) > 2 && Math.min(t.r.bottom, box.b) - Math.max(t.r.top, box.t) > 2) visible.push(t)
  }
  // A date or time field doesn't say that its text doesn't fit, so ask how wide it would like to
  // be. Up to 12 pixels less only squeezes the room around its icon.
  const wish = (field) => {
    const was = field.getAttribute('style')
    field.style.cssText += ';width:max-content!important;min-width:0!important;max-width:none!important;flex:none!important'
    const width = field.offsetWidth
    if (was === null) field.removeAttribute('style')
    else field.setAttribute('style', was)
    return width
  }
  for (const field of document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=hidden])')) {
    if (!seen(field)) continue
    const dated = /^(time|date|month|week|datetime-local)$/.test(field.type)
    if (field.scrollWidth > field.clientWidth + 2 || (dated && wish(field) > field.offsetWidth + 12)) out.push(['Text is cut off', label(field)])
  }
  const solid = (e) => { const s = getComputedStyle(e), m = s.backgroundColor.match(/[\d.]+/g); return s.backgroundImage !== 'none' || (m && s.backgroundColor !== 'transparent' && (s.backgroundColor.includes('/') ? +m.at(-1) > 0.9 : m.length < 4 || +m[3] > 0.9)) }
  for (let a = 0; a < visible.length; a++) for (let b = a + 1; b < visible.length; b++) {
    const [x, y] = [visible[a], visible[b]]
    const pinned = (e) => parents(e).find((p) => /fixed|sticky/.test(getComputedStyle(p).position))
    if (pinned(x.e) !== pinned(y.e)) continue
    if (x.e === y.e || x.e.contains(y.e) || y.e.contains(x.e)) continue
    const w = Math.min(x.r.right, y.r.right) - Math.max(x.r.left, y.r.left), h = Math.min(x.r.bottom, y.r.bottom) - Math.max(x.r.top, y.r.top)
    if (w < 3 || h < 4 || w * h < 0.15 * Math.min(x.r.width * x.r.height, y.r.width * y.r.height)) continue
    const [cx, cy] = [Math.max(x.r.left, y.r.left) + w / 2, Math.max(x.r.top, y.r.top) + h / 2]
    const stack = document.elementsFromPoint(cx, cy), wall = stack.findIndex(solid), top = wall < 0 ? stack : stack.slice(0, wall + 1)
    if (cx > 0 && cy > 0 && cx < innerWidth && cy < innerHeight && top.includes(x.e) && top.includes(y.e)) out.push(['Text overlaps', `${label(x.e)} and ${label(y.e)}`])
  }
  const W = document.documentElement.scrollWidth, H = document.documentElement.scrollHeight
  for (const c of document.querySelectorAll('button,a[href],input,select,textarea,[role=button],[role=switch],[role=tab],[role=combobox]')) {
    const r = c.getBoundingClientRect(); if (!seen(c) || r.width <= 2 || r.height <= 2 || c.getAttribute('aria-hidden') === 'true' || c.closest('[aria-hidden=true]')) continue
    // reachable: inside the screen if it's pinned, else inside what its panel or the page can scroll to
    const up = parents(c), pin = up.find((p) => getComputedStyle(p).position === 'fixed')
    const between = pin ? up.slice(0, up.indexOf(pin) + 1) : up
    const panel = between.slice(1).find((p) => p !== document.body && /auto|scroll/.test(getComputedStyle(p).overflow))
    const [mx, my] = [r.left + r.width / 2, r.top + r.height / 2]
    let gone
    if (panel) { const b = panel.getBoundingClientRect(); const [x, y] = [mx - b.left + panel.scrollLeft, my - b.top + panel.scrollTop]; gone = x < 0 || y < 0 || x > panel.scrollWidth || y > panel.scrollHeight }
    else if (pin) gone = mx < 0 || my < 0 || mx > innerWidth || my > innerHeight
    else gone = mx + scrollX < 0 || my + scrollY < 0 || mx + scrollX > W || my + scrollY > H
    for (const p of between.slice(1)) { if (p === panel) break
      const s = getComputedStyle(p), b = p.getBoundingClientRect()
      if (s.overflow !== 'visible' && p !== document.body && (mx < b.left || mx > b.right || my < b.top || my > b.bottom)) gone = true }
    if (gone) out.push(["Can't be reached", label(c)])
  }
  return [...new Set(out.map((o) => o.join(': ')))]
}
