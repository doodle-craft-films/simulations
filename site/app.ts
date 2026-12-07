// app.ts - the page: the list of simulations and the player. It knows nothing about any simulation; see types.ts.
import { MAX_YEAR, Timeline } from './timeline.ts';
import type { Edit, Frame, Info, Moment, Painter, Sim, View, World } from './types.ts';

const CHANNEL = 'Doodle Craft Films';

type Entry = { id: string; title: string; tagline: string };
type Link = { id: string; world?: string; seed?: number; year?: number; off: number[]; edits: Edit[] };

// ---------- small helpers ----------
type Props = Record<string, unknown>;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Node | string | null | false)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false || v === null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'style') el.style.cssText = v as string;
    else el.setAttribute(k === 'cls' ? 'class' : k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c) el.append(c);
  return el;
}
const icon = (d: string) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); return s; };
const I = {
  play: 'M6 3l15 9-15 9z', pause: 'M5 3h5v18H5zM14 3h5v18h-5z', prev: 'M4 3h4v18H4zM21 3v18L9 12z', next: 'M16 3h4v18h-4zM3 3l12 9-12 9z',
  look: 'M10 2a8 8 0 1 0 4.9 14.3l5 5 2.3-2.3-5-5A8 8 0 0 0 10 2zm0 3.2a4.8 4.8 0 1 1 0 9.6 4.8 4.8 0 0 1 0-9.6z', bolt: 'M14 1L4 14h6l-2 9L19 9h-7z',
};
const num = (n: number) => Math.round(n).toLocaleString('en-US');
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const app = document.getElementById('app')!;
const load = async (id: string) => ((await import(`../${id}/web.js`)) as { default: Sim }).default;

/** a short message at the bottom, with one thing to click if needed */
function say(text: string, act?: [string, () => void]) {
  document.querySelector('.toast')?.remove();
  const el = h('div', { cls: 'toast cut', role: 'status' }, text, act ? h('button', { onclick: () => { el.remove(); act[1](); } }, act[0]) : null);
  document.body.append(el); setTimeout(() => el.remove(), act ? 7000 : 2600);
}
/** a canvas that always has as many pixels as the screen shows */
function fit(cv: HTMLCanvasElement) {
  const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.max(1, Math.round(r.width * d)), hh = Math.max(1, Math.round(r.height * d));
  if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; return true; }
  return false;
}
/** the whole island in a w x hh picture, with `top` pixels kept free */
const whole = (p: Painter, w: number, hh: number, top = 0, pad = 0.9): View => {
  const [x0, y0, x1, y1] = p.box, s = Math.min(w / (x1 - x0), (hh - top) / (y1 - y0 + 1)) * pad;
  return { s, ox: (w - (x0 + x1) * s) / 2, oy: top + (hh - top - (y0 + y1) * s) / 2, w, h: hh };
};

// ---------- links: #good-vs-evil?w=story&s=1&y=540&off=0&e=60d3.4265.10_77rcost.1 ----------
const packEdits = (es: Edit[]) => es.map((e) => (e.t === 'drop' ? `${e.y}d${e.kind}.${e.cell}.${e.n}` : `${e.y}r${e.key}.${e.v}`)).join('_');
function readLink(hash: string): Link | null {
  const [id, q] = hash.replace(/^#\/?/, '').split('?');
  if (!/^[\w-]+$/.test(id)) return null;
  const p = new URLSearchParams(q ?? ''), int = (k: string) => (/^\d{1,9}$/.test(p.get(k) ?? '') ? Number(p.get(k)) : undefined);
  const edits: Edit[] = [];
  for (const part of (p.get('e') ?? '').split('_').slice(0, 300)) {
    const d = /^(\d+)d(\d+)\.(\d+)\.(\d+)$/.exec(part), r = /^(\d+)r([a-z]+)\.(\d+(?:\.\d+)?)$/i.exec(part);
    if (d) edits.push({ y: +d[1], t: 'drop', kind: +d[2], cell: +d[3], n: +d[4] });
    else if (r) edits.push({ y: +r[1], t: 'rule', key: r[2], v: +r[3] });
  }
  return { id, world: p.get('w') ?? undefined, seed: int('s'), year: int('y'), off: (p.get('off') ?? '').split('.').filter(Boolean).map(Number), edits };
}
/** a link is typed by strangers: keep only what this simulation allows */
function valid(sim: Sim, world: World, painter: Painter, l: Link): Pick<Link, 'off' | 'edits'> {
  const [W] = painter.size;
  return {
    off: l.off.filter((i) => world.acts[i]),
    edits: l.edits.filter((e) => {
      if (e.y > MAX_YEAR) return false;
      if (e.t === 'drop') return (e.kind === 0 || sim.kinds.some((k) => k.id === e.kind)) && AMOUNTS.includes(e.n) && painter.cellAt(e.cell % W, Math.floor(e.cell / W)) === e.cell;
      const r = sim.rules.find((r) => r.key === e.key);
      if (r) e.v = clamp(e.v, r.min, r.max);
      return !!r;
    }).sort((a, b) => a.y - b.y),
  };
}

// ---------- the list ----------
let stop = () => {};
async function home(sims: Entry[]) {
  document.title = `Simulations | ${CHANNEL}`;
  const posters = sims.map((s) => {
    const cv = h('canvas', { 'aria-hidden': 'true' });
    return { s, cv, el: h('a', { href: `#${s.id}`, style: 'text-decoration:none;color:inherit', cls: 'sh' }, h('div', { cls: 'cut poster' }, cv,
      h('div', {}, h('h2', {}, s.title), h('p', {}, s.tagline), h('span', { cls: 'btn gold cut' }, icon(I.play), 'Play')))) };
  });
  app.replaceChildren(h('main', { cls: 'home' }, h('div', { cls: 'brand cut' }, CHANNEL), h('h1', {}, 'Simulations'), h('p', {}, 'The worlds from my videos, running in your browser. Watch them, then break them.'), h('div', { cls: 'posters' }, ...posters.map((p) => p.el))));
  let live = true;
  stop = () => { live = false; };
  for (const { s, cv } of posters) load(s.id).then((sim) => {
    const world = sim.worlds[0], t = new Timeline(sim.open(world, world.seed), world), painter = sim.painter(), ctx = cv.getContext('2d')!;
    let y = 0, before = 0;
    const tick = (now: number) => {
      if (!live) return;
      y = calm.matches ? 180 : y + Math.min(0.1, (now - before) / 1000 || 0) * 22; before = now;
      if (y > world.until + 40) y = 0;
      const at = Math.min(Math.floor(y), world.until);
      t.reach(at, 12);
      fit(cv);
      painter.paint(ctx, t.frames[Math.min(at, t.last)], whole(painter, cv.width, cv.height), []);
      if (!calm.matches || t.last < at) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// ---------- the player ----------
const SPEEDS: [string, number][] = [['Slow', 4], ['Normal', 14], ['Fast', 60]], AMOUNTS = [1, 10, 100];

async function play(entry: Entry, link: Link) {
  const sim = await load(entry.id), painter = sim.painter();
  document.title = `${sim.title} | ${CHANNEL}`;
  const kind = (id: number) => sim.kinds.find((k) => k.id === id)!, pic = (id: number) => `${entry.id}/${kind(id).pic}`;
  const [MW] = painter.size, [bx0, by0, bx1, by1] = painter.box, X0 = (bx0 + bx1) / 2, Y0 = (by0 + by1) / 2, cellXY = (c: number): [number, number] => [(c % MW) + 0.5, Math.floor(c / MW) + 0.5];

  let world: World, seed: number, t: Timeline<unknown>, end = 0;
  let year = 0, playing = false, speed = 1, target: number | null = null; // target = a year we are simulating towards
  let tool = -1, amount = 10, tab = 'people';                             // tool: -1 look, 0 remove, else a kind
  let hover = -1, picked = -1, info: Info | null = null, infoYear = -1;
  let banner: Moment | null = null, bannerUntil = 0;
  let zoom = 1, cx = X0, cy = Y0, glide: { x: number; y: number; z: number } | null = null;
  let dirty = true, drawn = 0;                                            // drawn = years already on the chart

  // ---- the parts of the page
  const map = h('canvas', { tabindex: 0, role: 'img', 'aria-label': `Map of ${sim.title}` }), chart = h('canvas', { tabindex: 0, role: 'slider', 'aria-label': `${sim.unit}`, 'aria-valuemin': 0 });
  const hist = document.createElement('canvas');
  const hud = h('div', { cls: 'hud sh' }), yearNum = h('span'), chips = sim.kinds.map((k) => ({ k, n: h('span'), el: null as HTMLElement | null }));
  hud.append(h('div', { cls: 'chip year cut' }, h('small', {}, sim.unit), yearNum));
  for (const c of chips) hud.append((c.el = h('div', { cls: 'chip cut', style: `--fill:${c.k.color};color:${c.k.ink}` }, h('small', {}, c.k.plural), c.n)));
  const bannerEl = h('div', { cls: 'banner cut', hidden: true, role: 'status' }), infoEl = h('div', { cls: 'banner info cut', hidden: true }), busy = h('div', { cls: 'busy cut', hidden: true });
  const playBtn = h('button', { cls: 'btn gold cut', onclick: () => setPlaying(!playing) }), facts = h('div', { cls: 'facts' });
  const prev = h('button', { cls: 'btn cut', 'aria-label': 'Previous moment', title: 'Previous moment', onclick: () => hop(-1) }, icon(I.prev)), next = h('button', { cls: 'btn cut', 'aria-label': 'Next moment', title: 'Next moment', onclick: () => hop(1) }, icon(I.next));
  const more = h('button', { cls: 'btn cut', hidden: true, onclick: () => { end = Math.min(MAX_YEAR, end + 500); redoChart(0); pins(); setPlaying(true); } }, 'Keep going');
  const speeds = h('div', { cls: 'seg', role: 'group', 'aria-label': 'Speed' }, ...SPEEDS.map(([n], i) => h('button', { onclick: () => { speed = i; sync(); } }, n)));
  const track = h('div', { cls: 'track' }, chart), pane = h('div', { cls: 'pane', role: 'tabpanel' });
  const tabs = h('div', { cls: 'tabs', role: 'tablist' }, ...[['people', 'Play god'], ['rules', 'Rules'], ['world', 'Story']].map(([id, n]) => h('button', { role: 'tab', 'data-tab': id, onclick: () => { tab = id; panel(); } }, n)));
  const about = h('dialog', { onclick: (e: Event) => { if (e.target === about) about.close(); } }, h('div', { cls: 'cut' }, h('h2', {}, sim.title), h('p', { style: 'color:var(--gold);margin-top:-8px' }, `A simulation by ${CHANNEL}`), h('ol', {}, ...sim.about.map((a) => h('li', {}, a))),
    h('div', { cls: 'who' }, ...sim.kinds.flatMap((k) => [h('b', { style: `background:${k.color};color:${k.ink}` }, k.name), h('span', {}, k.says)])),
    h('div', { cls: 'row' }, sim.video ? h('a', { href: sim.video, target: '_blank', rel: 'noopener' }, 'Watch the video') : h('span'), h('button', { cls: 'btn gold cut', onclick: () => about.close() }, 'Got it'))));
  app.replaceChildren(h('main', { cls: 'play' },
    h('div', { cls: 'map' }, map, hud,
      h('div', { cls: 'corner sh' }, h('a', { cls: 'btn cut back', href: '#', style: 'text-decoration:none;color:inherit', title: 'All simulations' }, CHANNEL), h('button', { cls: 'btn cut', onclick: () => about.showModal() }, 'How it works'), h('button', { cls: 'btn gold cut', onclick: share }, 'Share')),
      h('div', { cls: 'zoom sh' }, h('button', { cls: 'btn cut', 'aria-label': 'Zoom in', onclick: () => zoomBy(1.6) }, '+'), h('button', { cls: 'btn cut', 'aria-label': 'Zoom out', onclick: () => zoomBy(1 / 1.6) }, '−')),
      bannerEl, infoEl, busy),
    h('section', { cls: 'time', 'aria-label': 'Timeline' }, h('div', { cls: 'ctrl' }, playBtn, prev, next, more, speeds, facts), track),
    h('aside', { cls: 'side' }, h('a', { cls: 'bar', href: '#', title: 'All simulations' }, h('b', {}, CHANNEL), h('span', {}, 'All simulations')), tabs, pane), about));

  // ---- opening a world
  function open(w: World, s: number, l?: Pick<Link, 'off' | 'edits'>, at?: number) {
    world = w; seed = s; end = w.until; target = null; picked = -1; info = null; banner = null;
    t = new Timeline(sim.open(w, s), w);
    if (l) { t.off = new Set(l.off); t.edits = l.edits; }
    zoom = 1; cx = X0; cy = Y0; glide = null;
    year = 0; t.reach(0);
    redoChart(0); pins(); panel();
    const from = at ?? w.from ?? 0;
    if (from > end) end = Math.min(MAX_YEAR, from);
    go(from, false);
  }
  const shown = () => clamp(Math.floor(year), 0, t.last), frame = (): Frame => t.frames[shown()];
  /** moments only hold while history is the original one */
  const moments = () => (seed === world.seed ? world.moments.filter((m) => m.year < t.changedFrom) : []);

  function setPlaying(on: boolean) {
    if (on && Math.floor(year) >= end) { if (end >= MAX_YEAR || !more.hidden) year = 0; }
    playing = on; if (on) glide = null; sync();
  }
  /** jump to a year, simulating up to it if nobody has been there yet */
  function go(y: number, pause = true) {
    y = clamp(Math.round(y), 0, end);
    if (pause) playing = false;
    if (t.last >= y) { year = y; target = null; } else target = y;
    closeInfo(); dirty = true; sync();
  }
  function visit(m: Moment) {
    go(m.year); banner = m; bannerUntil = Infinity; showBanner();
    const [x, y, z] = m.at ?? [X0, Y0, 1];
    moveTo(x + (m.at ? 0.5 : 0), y + (m.at ? 0.5 : 0), z);
  }
  function hop(dir: number) {
    const ms = moments(), here = target ?? Math.floor(year);
    const m = dir > 0 ? ms.find((m) => m.year > here) : ms.filter((m) => m.year < here).pop();
    if (m) visit(m); else if (!ms.length || dir < 0) go(dir > 0 ? here + 50 : here - 50);
  }
  /** something was changed in year y: history is simulated again from there */
  function changed(y: number) {
    banner = null; showBanner(); closeInfo();
    if (year > y) year = y;
    t.reach(Math.floor(year)); redoChart(y); pins(); panel(); dirty = true; sync();
  }

  // ---- the map
  const view = (): View => {
    const d = map.width / Math.max(1, map.clientWidth), narrow = map.clientWidth < 600, v = whole(painter, map.width, map.height, (narrow ? 112 : 64) * d, narrow ? 0.94 : 0.93), s = v.s * zoom;
    const k = clamp(zoom - 1, 0, 1), midY = v.oy + Y0 * v.s;
    return { s, ox: map.width / 2 - cx * s, oy: midY + (map.height / 2 - midY) * k - cy * s, w: map.width, h: map.height };
  };
  const keep = () => { zoom = clamp(zoom, 1, 14); const r = 0.5 * (1 - 1 / zoom) + 0.02; cx = clamp(cx, X0 - (bx1 - bx0) * r, X0 + (bx1 - bx0) * r); cy = clamp(cy, Y0 - (by1 - by0) * r, Y0 + (by1 - by0) * r); dirty = true; };
  const at = (e: { clientX: number; clientY: number }) => { const r = map.getBoundingClientRect(), v = view(), d = map.width / r.width; return [((e.clientX - r.left) * d - v.ox) / v.s, ((e.clientY - r.top) * d - v.oy) / v.s] as const; };
  function zoomBy(f: number, e?: { clientX: number; clientY: number }) {
    glide = null;
    const a = e && at(e); zoom *= f; keep();
    if (a) { const b = at(e!); cx += a[0] - b[0]; cy += a[1] - b[1]; keep(); }
  }
  function moveTo(x: number, y: number, z: number) { if (calm.matches) { cx = x; cy = y; zoom = z; keep(); } else glide = { x, y, z }; }

  const fingers = new Map<number, PointerEvent>(); let moved = 0, pinch = 0;
  map.addEventListener('pointerdown', (e) => { map.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e); if (fingers.size === 1) moved = 0; else { moved = 99; pinch = 0; } glide = null; });
  map.addEventListener('pointermove', (e) => {
    const was = fingers.get(e.pointerId);
    if (was) {
      fingers.set(e.pointerId, e);
      const v = view(), d = map.width / map.clientWidth, dx = e.clientX - was.clientX, dy = e.clientY - was.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 6) { cx -= (dx * d) / v.s / fingers.size; cy -= (dy * d) / v.s / fingers.size; keep(); }
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()], dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        if (pinch) zoomBy(dist / pinch, { clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 });
        pinch = dist;
      }
    }
    const c = e.pointerType === 'mouse' ? painter.cellAt(...at(e)) : -1;
    if (c !== hover) { hover = c; dirty = true; }
  });
  const up = (e: PointerEvent) => { if (!fingers.delete(e.pointerId)) return; if (fingers.size === 0 && moved <= 6 && e.type === 'pointerup') tap(painter.cellAt(...at(e))); pinch = 0; };
  map.addEventListener('pointerup', up); map.addEventListener('pointercancel', up);
  map.addEventListener('pointerleave', () => { hover = -1; dirty = true; });
  map.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(Math.exp(-clamp(e.deltaY, -120, 120) * 0.004), e); }, { passive: false });

  function tap(c: number) {
    if (c < 0 || target !== null) { closeInfo(); return; }
    if (tool < 0) { playing = false; picked = c; infoYear = -1; banner = null; showBanner(); showInfo(); sync(); return; }
    const y = shown();
    t.addEdit({ y, t: 'drop', kind: tool, cell: c, n: amount });
    changed(y);
  }
  function showInfo() {
    const y = shown();
    if (picked < 0 || infoYear === y) return;
    infoYear = y; info = t.inspect(y, picked); dirty = true;
    if (!info) { closeInfo(); return; }
    const i = info;
    infoEl.replaceChildren(i.kind ? h('img', { src: pic(i.kind), alt: '', style: `background:${kind(i.kind).color}` }) : h('span'),
      h('div', {}, h('h3', {}, i.title), h('dl', {}, ...i.rows.flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]))),
      h('div', { cls: 'around', title: 'The neighbours' }, ...i.around.map((k) => h('i', { style: `background:${k < 0 ? '#86C5CB' : k ? kind(k).color : '#7FB05A'}` }))),
      h('button', { cls: 'x', 'aria-label': 'Close', onclick: closeInfo }, '✕'));
    infoEl.hidden = false;
  }
  function closeInfo() { if (picked >= 0) dirty = true; picked = -1; info = null; infoEl.hidden = true; }
  function showBanner() {
    bannerEl.hidden = !banner || picked >= 0;
    if (!banner) return;
    const m = banner, mm = m.video === undefined ? '' : `${Math.floor(m.video / 60)}:${String(m.video % 60).padStart(2, '0')} in the video`;
    bannerEl.replaceChildren(h('div', { cls: 'd' }, h('b', {}, `${sim.unit} ${num(m.year)}`.replace(',', '')), m.title), h('p', {}, m.text, ' ', mm && (sim.video ? h('a', { href: `${sim.video}${sim.video.includes('?') ? '&' : '?'}t=${m.video}`, target: '_blank', rel: 'noopener' }, mm) : h('i', {}, `(${mm})`))));
  }

  // ---- the timeline: everyone who ever lived, stacked, and the wealth line
  function redoChart(from: number) { drawn = Math.min(drawn, from); if (from === 0) hist.width = 0; dirty = true; }
  function drawChart() {
    if (fit(chart) || hist.width !== chart.width || hist.height !== chart.height) { hist.width = chart.width; hist.height = chart.height; drawn = 0; }
    const g = hist.getContext('2d')!, w = hist.width, hh = hist.height, X = (y: number) => Math.round((y / (end + 1)) * w);
    if (drawn <= t.last) {
      g.clearRect(X(drawn), 0, w, hh);
      for (let y = drawn; y <= t.last; y++) {
        const x0 = X(y), x1 = Math.max(x0 + 1, X(y + 1)), f = t.frames[y];
        let top = hh;
        for (const k of sim.kinds) { const b = (f.count[k.id] / sim.full) * hh; if (b) { g.fillStyle = k.color; g.fillRect(x0, top - b, x1 - x0, b + 0.5); top -= b; } }
      }
      drawn = t.last + 1;
    } else if (drawn > t.last + 1) { g.clearRect(X(t.last + 1), 0, w, hh); drawn = t.last + 1; }
    const c = chart.getContext('2d')!, d = chart.width / Math.max(1, chart.clientWidth);
    c.clearRect(0, 0, w, hh); c.drawImage(hist, 0, 0);
    // the line, against the best year so far
    let best = 1; for (const f of t.frames) if (f.line > best) best = f.line;
    const draw = (color: string, lw: number) => { c.strokeStyle = color; c.lineWidth = lw * d; c.lineJoin = 'round'; c.beginPath(); for (let y = 0; y <= t.last; y += Math.max(1, Math.floor((end + 1) / w))) c.lineTo(X(y + 0.5), hh - 3 * d - (t.frames[y].line / best) * (hh - 8 * d)); c.stroke(); };
    draw('rgba(5,6,12,.75)', 4); draw('#fff', 1.6);
    c.font = `700 ${11 * d}px ${getComputedStyle(document.body).fontFamily}`; c.textBaseline = 'alphabetic';
    const tag = (s: string, x: number, y: number) => { c.lineWidth = 3 * d; c.strokeStyle = 'rgba(5,6,12,.8)'; c.strokeText(s, x, y); c.fillStyle = '#fff'; c.fillText(s, x, y); };
    const gap = end > 1600 ? 500 : end < 700 ? 100 : 200;
    for (let y = gap; y < end; y += gap) if (X(y) < w - 30 * d) tag(`${y}`, X(y) + 3 * d, hh - 5 * d);
    const x = X(target ?? year) + 0.5;
    c.fillStyle = '#05060c'; c.fillRect(x - 2.5 * d, 0, 5 * d, hh); c.fillStyle = '#fff'; c.fillRect(x - 1.25 * d, 0, 2.5 * d, hh);
  }
  const scrub = (e: PointerEvent) => { const r = chart.getBoundingClientRect(); banner = null; showBanner(); go(((e.clientX - r.left) / r.width) * (end + 1) - 0.5); };
  chart.addEventListener('pointerdown', (e) => { chart.setPointerCapture(e.pointerId); scrub(e); });
  chart.addEventListener('pointermove', (e) => { if (chart.hasPointerCapture(e.pointerId)) scrub(e); });
  function pins() {
    track.querySelectorAll('.pin').forEach((p) => p.remove());
    const X = (y: number) => `left:${((y + 0.5) / (end + 1)) * 100}%`;
    for (const m of moments()) track.append(h('button', { cls: 'pin', 'data-year': m.year, tabindex: -1, style: X(m.year), title: `${sim.unit} ${m.year}: ${m.title}`, onclick: () => visit(m) }));
    for (const y of new Set(t.edits.map((e) => e.y))) track.append(h('button', { cls: 'pin mine', tabindex: -1, style: X(y), title: `${sim.unit} ${y}: your change`, onclick: () => go(y) }));
  }

  // ---- the side panel
  const said = (e: Edit) => {
    if (e.t === 'rule') { const r = sim.rules.find((r) => r.key === e.key)!; return `${r.label}: ${r.show(e.v)}`; }
    const k = e.kind ? kind(e.kind) : null;
    return k ? `${e.n} ${e.n === 1 ? k.name : k.plural}` : `Lightning on ${e.n} ${e.n === 1 ? 'plot' : 'plots'}`;
  };
  /** back to this world as it was: its own seed, its own rules, nobody dropped in */
  function reset() {
    const was = { seed, off: [...t.off], edits: [...t.edits] }, y = shown(), w = world;
    playing = false; open(w, w.seed, undefined, y);
    say('Back to the original.', ['Undo', () => { playing = false; open(w, was.seed, was, y); }]);
  }
  const head = (title: string) => h('div', { cls: 'row' }, h('h2', {}, title), h('button', { cls: 'btn cut reset', title: 'Undo every change', disabled: seed === world.seed && !t.edits.length && !t.off.size, onclick: reset }, 'Reset'));
  let sliders: { key: string; set: (v: number) => void }[] = [];
  function panel() {
    sliders = [];
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    const mine = t.edits.length > 0 && h('div', {}, h('h2', { style: 'margin-bottom:6px' }, 'What you did'), h('ul', { cls: 'mine' }, ...t.edits.map((e, i) => h('li', {}, h('span', { cls: 'd' }, `${e.y}`), said(e), h('button', { 'aria-label': `Undo: ${said(e)}`, title: 'Undo', onclick: () => { const y = e.y; t.removeEdit(i); changed(y); } }, '✕')))));
    if (tab === 'people') {
      const tools: [number, string, string, Node, string, string][] = [[-1, 'Look', 'Meet a family', icon(I.look), '', ''], ...sim.kinds.map((k) => [k.id, k.name, k.says, h('img', { src: pic(k.id), alt: '' }), k.color, k.ink] as [number, string, string, Node, string, string]), [0, 'Lightning', 'Nobody survives it', icon(I.bolt), '', '']];
      pane.replaceChildren(head('Play god'),
        h('p', { cls: 'hint' }, tool < 0 ? 'Pick someone, then a spot on the map.' : tool ? `Click the map to drop ${amount === 1 ? `one ${kind(tool).name}` : `${amount} ${kind(tool).plural}`} in.` : 'Click the map to strike.'),
        h('div', { cls: 'row' }, h('span', {}, 'How many'), h('div', { cls: 'seg', role: 'group', 'aria-label': 'How many' }, ...AMOUNTS.map((a) => h('button', { 'aria-pressed': String(a === amount), onclick: () => { amount = a; dirty = true; panel(); } }, `${a}`)))),
        h('div', { cls: 'tools' }, ...tools.map(([id, n, says, p, c, ink]) => h('button', { cls: 'tool cut', 'aria-pressed': String(tool === id), style: c ? `--k:${c};--ki:${ink}` : '', onclick: () => { tool = id; if (id >= 0) { playing = false; closeInfo(); } panel(); } }, p, h('span', {}, n, h('small', {}, says))))),
        mine || '');
    } else if (tab === 'rules') {
      pane.replaceChildren(head('Rules'), h('p', {}, `A change counts from the ${sim.unit.toLowerCase()} you’re looking at. Go back to ${sim.unit.toLowerCase()} 0 to change the whole history.`),
        ...sim.rules.map((r) => {
          const out = h('output'), input = h('input', { type: 'range', min: r.min, max: r.max, step: r.step, id: `rule-${r.key}`, 'aria-describedby': `help-${r.key}` }) as HTMLInputElement;
          const set = (v: number) => { if (document.activeElement !== input || !held) input.value = String(v); out.textContent = r.show(held && document.activeElement === input ? Number(input.value) : v); };
          let held = false;
          input.addEventListener('input', () => { held = true; playing = false; out.textContent = r.show(Number(input.value)); });
          input.addEventListener('change', () => { held = false; const y = shown(); t.addEdit({ y, t: 'rule', key: r.key, v: Number(input.value) }); const top = pane.scrollTop; changed(y); pane.scrollTop = top; document.getElementById(`rule-${r.key}`)?.focus(); });
          sliders.push({ key: r.key, set });
          return h('div', { cls: 'rule' }, h('label', { for: `rule-${r.key}` }, r.label, out), input, h('small', { id: `help-${r.key}` }, r.help));
        }), mine || '');
    } else {
      const ms = moments();
      pane.replaceChildren(head('Choose a start'),
        ...sim.worlds.map((w) => h('button', { cls: 'world cut', 'aria-pressed': String(w === world), onclick: () => { playing = false; open(w, w.seed); } }, h('b', {}, w.name), h('span', {}, w.note))),
        h('div', { cls: 'row' }, h('span', {}, `Seed ${seed}`), h('button', { cls: 'btn cut', style: '--fill:var(--panel2)', onclick: () => { const s = 1 + Math.floor(Math.random() * 99999); const at = world.from; open(world, s, { off: [...t.off], edits: [...t.edits] }, at); setPlaying(true); } }, 'New seed')),
        h('p', {}, 'Same rules, different luck. The same seed always gives the same history.'),
        world.acts.length > 0 ? h('div', {}, h('h2', { style: 'margin-bottom:6px' }, 'What if it never happened?'), h('ul', { cls: 'acts' }, ...world.acts.map((a, i) => h('li', {}, h('label', {}, h('input', { type: 'checkbox', checked: !t.off.has(i), onchange: () => { t.toggleAct(i); const y = a.year; if (year > y) year = y; changed(y); } }), h('span', { cls: 'd' }, `${a.year}`), a.label))))) : '',
        mine || '',
        ms.length > 0 ? h('div', {}, h('h2', { style: 'margin-bottom:6px' }, 'Moments'), h('ul', { cls: 'moments' }, ...ms.map((m) => h('li', {}, h('button', { 'data-year': m.year, onclick: () => visit(m) }, h('span', { cls: 'd' }, `${m.year}`), m.title))))) : '');
    }
    sync();
  }

  // ---- numbers and buttons that follow the year
  function sync() {
    const f = frame(), y = shown();
    yearNum.textContent = `${y}`;
    for (const c of chips) { c.n.textContent = num(f.count[c.k.id]); c.el!.classList.toggle('out', !f.count[c.k.id]); }
    playBtn.replaceChildren(icon(playing ? I.pause : I.play), playing ? 'Pause' : 'Play');
    speeds.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === speed)));
    facts.replaceChildren(h('span', {}, `${sim.lineLabel} `, h('b', {}, num(f.total))), ...f.facts.map(([a, b]) => h('span', {}, `${a} `, h('b', {}, num(b)))));
    for (const s of sliders) s.set(f.rules[s.key]);
    more.hidden = y < end || end >= MAX_YEAR;
    map.classList.toggle('aim', tool >= 0);
    chart.setAttribute('aria-valuenow', `${y}`); chart.setAttribute('aria-valuemax', `${end}`);
    for (const el of document.querySelectorAll<HTMLElement>('.pin[data-year], .moments button')) el.classList.toggle('on', Number(el.dataset.year) === y);
    dirty = true;
  }
  async function share() {
    const p = new URLSearchParams({ w: world.id, s: String(seed), y: String(shown()) });
    if (t.off.size) p.set('off', [...t.off].sort().join('.'));
    if (t.edits.length) p.set('e', packEdits(t.edits));
    const url = `${location.origin}${location.pathname}#${entry.id}?${p}`;
    let ok = true;
    try { await navigator.clipboard.writeText(url); } catch { ok = false; }
    if (ok) say('Link copied. It opens this exact history.'); else prompt('Copy this link', url);
  }

  // ---- every frame
  let live = true, before = performance.now(), shownAt = 0;
  const tick = (now: number) => {
    if (!live) return;
    const dt = Math.min(0.1, (now - before) / 1000); before = now;
    const was = shown();
    if (target !== null) {
      // mostly calculate; show the island growing a few times a second
      if (t.reach(target, 60)) { year = target; target = null; sync(); } else { year = t.last; if (now - shownAt > 200) { shownAt = now; sync(); } else dirty = false; }
    } else if (playing) {
      year = Math.min(end, year + dt * SPEEDS[speed][1]);
      if (!t.reach(Math.floor(year), 22)) year = t.last;
      if (shown() !== was) {
        const m = moments().filter((m) => m.year > was && m.year <= shown()).pop();
        if (m) { banner = m; bannerUntil = now + 4500; closeInfo(); showBanner(); }
        sync();
      }
      if (year >= end) { playing = false; sync(); }
    }
    if (banner && now > bannerUntil) { banner = null; showBanner(); }
    if (picked >= 0 && !playing) showInfo();
    busy.hidden = target === null; if (target !== null) busy.textContent = `Simulating ${sim.unit.toLowerCase()} ${t.last}`;
    if (glide) {
      const k = 1 - Math.exp(-dt * 6);
      zoom *= (glide.z / zoom) ** k; cx += (glide.x - cx) * k; cy += (glide.y - cy) * k;
      if (Math.abs(glide.z - zoom) < 0.004 * glide.z && Math.hypot(glide.x - cx, glide.y - cy) < 0.02) { zoom = glide.z; cx = glide.x; cy = glide.y; glide = null; }
      keep();
    }
    if (fit(map)) dirty = true;
    if (dirty) {
      dirty = false;
      const ctx = map.getContext('2d')!, v = view();
      painter.paint(ctx, frame(), v, hover >= 0 && tool >= 0 ? painter.near(hover, amount) : hover >= 0 ? [hover] : []);
      const spot = picked >= 0 ? cellXY(picked) : banner?.at && zoom > 2.5 ? ([banner.at[0] + 0.5, banner.at[1] + 0.5] as [number, number]) : null;
      if (spot) { const s = v.s, X = v.ox + (spot[0] - 0.5) * s, Y = v.oy + (spot[1] - 0.5) * s, p = s * 0.12; for (const [c, w] of [['#05060c', 7], ['#fff', 3.5]] as const) { ctx.strokeStyle = c; ctx.lineWidth = (w * map.width) / map.clientWidth; ctx.strokeRect(X - p, Y - p, s + 2 * p, s + 2 * p); } }
      drawChart();
    }
    requestAnimationFrame(tick);
  };
  const keys = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement;
    if (e.metaKey || e.ctrlKey || e.altKey || about.open || el.tagName === 'INPUT') return;
    if (e.key === ' ' && el.tagName !== 'BUTTON' && el.tagName !== 'A') { e.preventDefault(); setPlaying(!playing); }
    else if (e.key === 'ArrowRight') go(shown() + (e.shiftKey ? 10 : 1));
    else if (e.key === 'ArrowLeft') go(shown() - (e.shiftKey ? 10 : 1));
    else if (e.key === 'Escape') { closeInfo(); if (tool >= 0) { tool = -1; panel(); } }
  };
  addEventListener('keydown', keys);
  stop = () => { live = false; removeEventListener('keydown', keys); };

  const w0 = sim.worlds.find((w) => w.id === link.world) ?? sim.worlds[0];
  open(w0, link.seed || w0.seed, valid(sim, w0, painter, link), link.year);
  if (link.year === undefined && !calm.matches) setPlaying(true);
  requestAnimationFrame(tick);
  // for tests: the history as the browser computed it
  Object.assign(window, { __sim: { timeline: () => t, year: () => shown(), busy: () => target !== null } });
}

// ---------- start ----------
const sims = (await (await fetch('sims.json')).json()) as Entry[];
async function route() {
  stop(); stop = () => {}; document.querySelector('.toast')?.remove();
  const l = readLink(location.hash), e = l && sims.find((s) => s.id === l.id);
  try { if (e) await play(e, l!); else await home(sims); }
  catch (err) { console.error(err); app.replaceChildren(h('main', { cls: 'home' }, h('h1', {}, 'That broke'), h('p', {}, 'This simulation could not start. Reload the page to try again.'))); }
}
addEventListener('hashchange', route);
await route();
