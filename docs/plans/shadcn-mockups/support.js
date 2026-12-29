/* Tiny stand-in for the canvas these mockups were drawn on, so they open in any browser.
   It is not a pattern to copy: the real app uses React and shadcn/ui.
   Settings can go in the address, e.g. calendar.html?theme=light&finish=Daylight&panel=Layers */
class DCLogic {
  constructor(props) { this.props = props; this.state = {}; }
  setState(o) { this.state = { ...this.state, ...o }; draw(); }
}
let app, tpl;
const get = (path, scope) => path === 'true' ? true : path === 'false' ? false : path.split('.').reduce((v, k) => v?.[k], scope);
const HOLE = /\{\{\s*([\w$.]+)\s*\}\}/g;
const whole = (s) => /^\{\{\s*([\w$.]+)\s*\}\}$/.exec(s)?.[1];
const fill = (s, scope) => s.replace(HOLE, (_, p) => get(p, scope) ?? '');
function build(node, scope, out) {
  if (node.nodeType === 3) { out.append(fill(node.data, scope)); return; }
  if (node.nodeType !== 1) return;
  const tag = node.localName;
  if (tag === 'sc-if') { if (get(whole(node.getAttribute('value')), scope)) kids(node, scope, out); return; }
  if (tag === 'sc-for') {
    (get(whole(node.getAttribute('list')), scope) ?? []).forEach((x) => kids(node, { ...scope, [node.getAttribute('as')]: x }, out));
    return;
  }
  const el = document.createElementNS(node.namespaceURI, node.localName);
  const later = [];
  for (const { name, value } of node.attributes) {
    const p = whole(value);
    if (name.startsWith('on')) { const f = get(p, scope); if (f) el.addEventListener(name.slice(2), f); }
    else if (name === 'value' && p) later.push(() => { el.value = get(p, scope) ?? ''; });
    else el.setAttribute(name, fill(value, scope));
  }
  kids(node, scope, el);
  later.forEach((f) => f());
  out.append(el);
}
const kids = (node, scope, out) => node.childNodes.forEach((n) => build(n, scope, out));
function draw() {
  const y = scrollY, box = document.createElement('div');
  kids(tpl, app.renderVals(), box);
  document.getElementById('app').replaceChildren(...box.childNodes);
  scrollTo(0, y);
}
addEventListener('DOMContentLoaded', () => {
  tpl = document.querySelector('x-dc');
  const helmet = tpl.querySelector('helmet');
  document.head.append(...helmet.childNodes);
  helmet.remove(); tpl.remove();
  document.body.prepend(Object.assign(document.createElement('div'), { id: 'app' }));
  const Component = new Function('DCLogic', document.querySelector('[data-dc-script]').textContent + '\nreturn Component;')(DCLogic);
  const q = Object.fromEntries(new URLSearchParams(location.search));
  if (q.settingsOpen) q.settingsOpen = q.settingsOpen === 'true';
  app = new Component(q);
  draw();
});
