// web.ts - Talent vs Luck on the web page: pick two people (A and B), mix their traits, watch one of their lives side by side
// on the planet, and see who ends richer more often. The same simulation as the video (duel.ts = duel.c, test-web.ts).
// Pairs the video counted show the video's own number (every life, film.ts); any other pair is counted live in Web Workers
// from random lives on every ordinary street (count.ts, checked against the video's full runs by test-count.ts).
import { FUTURES, GU, SUB, begin, end, floors, gust, makePlanet, parseWorld, start, step } from './duel.ts';
import type { Hit, Planet, State, World } from './duel.ts';
import { CAST, F_COMPANY, LUCKY_HOUSE, LUCKY_RULE, OPENING, TRAITS, canon, castName, colors, fromLink, nameOf, setup, toLink, trait, twoPlanets } from './match.ts';
import type { Person, Setup, Side } from './match.ts';
import { MAX_GROUPS, MIN_GROUPS, PER_JOB, SE_STOP, add, emptyTally, estimate, streetsOf } from './count.ts';
import type { Tally } from './count.ts';
import { COUNT_WORKER } from './count-worker.ts';
import { FONT, Floors, Globe, Streaks, drawGlobe } from './view.ts';
import type { Fx, Who } from './view.ts';
import { calm, fit, h, say, watch } from '../site/ui.ts';
import type { Page } from '../site/types.ts';

// ---------- the look (only this page's parts; the rest is site/style.css)
const CSS = `
.tvl { height: 100%; display: grid; grid-template-columns: 320px minmax(0, 1fr) 320px; grid-template-rows: auto minmax(0, 1fr) auto clamp(110px, 15vh, 170px) auto; background: linear-gradient(180deg, #8fd8ea 0%, #bdeef0 70%, #d7f6ee 100%); color: #fff; }
.tvl .head { grid-column: 1 / 4; grid-row: 1; display: flex; align-items: center; gap: 18px; padding: 10px 16px; background: var(--panel); border-bottom: 4px solid var(--ink); }
.tvl .head .back { color: var(--gold); font: 800 17px/1 var(--display); text-transform: uppercase; text-decoration: none; white-space: nowrap; }
.tvl .head h1 { font-size: 36px; white-space: nowrap; }
.tvl .head h1 em { font-style: normal; color: var(--gold); }
.tvl .head p { color: var(--soft); font-size: 16px; flex: 1; }
.tvl .head .btn { --fill: var(--panel2); }
.tvl .pick { grid-row: 2 / 5; background: var(--panel); display: flex; flex-direction: column; gap: 7px; padding: 12px; overflow: auto; min-height: 0; }
.tvl .pick > * { flex-shrink: 0; }
.tvl .pick.pa { grid-column: 1; border-right: 4px solid var(--ink); }
.tvl .pick.pb { grid-column: 3; border-left: 4px solid var(--ink); }
.tvl .who { --fill: var(--tc); color: var(--tk); padding: 10px 14px 13px 12px; display: grid; grid-template-columns: auto 1fr; gap: 3px 12px; align-items: center; min-height: 74px; }
.tvl .who i { grid-row: 1 / 3; font: 800 46px/1 var(--display); font-style: normal; }
.tvl .who b { font: 800 24px/1 var(--display); text-transform: uppercase; }
.tvl .who span { font: 600 13px/1.25 var(--body); opacity: .9; }
.tvl .pick h4 { font: 800 15px/1 var(--display); text-transform: uppercase; color: var(--soft); letter-spacing: .04em; margin-top: 6px; }
.tvl .pick select { width: 100%; background: var(--panel2); color: #fff; border: 2px solid var(--line); padding: 9px 10px; font: 800 19px/1 var(--display); text-transform: uppercase; cursor: pointer; }
.tvl .tr { --fill: var(--panel2); display: grid; grid-template-columns: 26px 1fr; gap: 2px 10px; padding: 7px 10px; text-align: left; align-items: center; color: #fff; }
.tvl .tr i { grid-row: 1 / 3; width: 26px; height: 26px; border: 3px solid var(--line); display: grid; place-items: center; font: 800 17px/1 var(--display); font-style: normal; }
.tvl .tr b { font: 800 19px/1 var(--display); text-transform: uppercase; }
.tvl .tr span { font: 500 12.5px/1.25 var(--body); color: var(--soft); }
.tvl .tr[aria-pressed=true] { --fill: var(--tc); color: var(--tk); }
.tvl .tr[aria-pressed=true] i { background: #fff; color: #05060c; border-color: #fff; }
.tvl .tr[aria-pressed=true] span { color: inherit; opacity: .85; }
.tvl .tr.lk:not([aria-pressed=true]) b { color: var(--gold); }
.tvl .stage { grid-column: 2; grid-row: 2; position: relative; min-height: 0; overflow: hidden; }
.tvl .stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.tvl .plate { position: absolute; top: 10px; display: flex; flex-direction: column; align-items: flex-start; pointer-events: none; max-width: calc(50% - 26px); }
.tvl .plate .nm { --fill: var(--tc); color: var(--tk); padding: 7px 14px 6px; font: 800 26px/1 var(--display); text-transform: uppercase; display: grid; align-content: center; white-space: nowrap; }
.tvl .plate .nm.long { font-size: 19px; white-space: normal; max-width: 260px; }
.tvl .plate .nm small { font-size: 14px; opacity: .85; }
.tvl .plate .mo { --fill: var(--panel); padding: 6px 14px 5px; margin-top: -3px; display: grid; align-content: center; }
.tvl .plate .mo b { font: 800 36px/1 var(--display); font-variant-numeric: tabular-nums; }
.tvl .plate .mo span { font: 700 14px/1.2 var(--body); color: var(--soft); white-space: nowrap; }
.tvl .vs { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%) rotate(-6deg); font: 800 60px/1 var(--display); color: #fff; -webkit-text-stroke: 3px var(--ink); paint-order: stroke; text-shadow: 4px 5px 0 var(--ink); pointer-events: none; }
.tvl .twin { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); --fill: var(--panel); padding: 8px 14px; font: 700 15px/1.2 var(--body); white-space: nowrap; pointer-events: none; }
.tvl .flash { position: absolute; left: 50%; bottom: 62px; transform: translateX(-50%); --fill: var(--gold); color: #2a1d00; padding: 8px 18px; font: 800 26px/1 var(--display); text-transform: uppercase; pointer-events: none; transition: opacity .35s; white-space: nowrap; }
.tvl .result { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); --fill: var(--panel); padding: 14px 22px 16px; display: grid; gap: 8px; justify-items: center; text-align: center; width: max-content; max-width: 92%; }
.tvl .result h2 { font-size: 36px; }
.tvl .result p { color: var(--soft); font-size: 17px; }
.tvl .result .row { display: flex; gap: 8px; }
.tvl .bar { grid-column: 2; grid-row: 3; display: flex; align-items: center; gap: 8px; padding: 8px 12px; background: var(--panel); border-top: 4px solid var(--ink); }
.tvl .bar .btn { --fill: var(--panel2); min-height: 42px; font-size: 18px; white-space: nowrap; }
.tvl .bar .btn.gold { --fill: var(--gold); min-width: 112px; }
.tvl .bar .grow { flex: 1; }
.tvl .bar .wind { color: var(--soft); font: 800 17px/1 var(--display); text-transform: uppercase; white-space: nowrap; }
.tvl .bar .yr { font: 800 30px/1 var(--display); font-variant-numeric: tabular-nums; min-width: 0; text-align: right; white-space: nowrap; }
.tvl .bar .yr small { font-size: 16px; color: var(--soft); }
.tvl .race { grid-column: 2; grid-row: 4; position: relative; background: var(--panel); border-top: 2px solid var(--line); }
.tvl .race canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.tvl .verdict { grid-column: 1 / 4; grid-row: 5; background: var(--ink); padding: 10px 16px 12px; display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 7px 18px; align-items: center; }
.tvl .verdict h3 { font: 800 27px/1 var(--display); text-transform: uppercase; color: #fff; grid-row: 1 / 3; }
.tvl .split { display: flex; height: 44px; border: 3px solid #fff; background: #232a52; }
.tvl .split div { display: flex; align-items: center; padding: 0; font: 800 24px/1 var(--display); white-space: nowrap; overflow: hidden; transition: flex-grow .5s; min-width: 0; flex-basis: 0; }
.tvl .split .sb { justify-content: flex-end; }
.tvl .split div.tx { padding: 0 12px; }
.tvl .split div[data-empty] { display: none; }
.tvl .split.wait div { opacity: .55; }
.tvl .verdict p { color: var(--soft); font-size: 15px; }
.tvl .verdict p b { color: #fff; font-size: 17px; }
.tvl .verdict p em { font-style: normal; color: var(--gold); font-weight: 700; }
.tvl .rules { position: fixed; inset: 0; background: rgba(5, 6, 12, .62); display: grid; place-items: center; z-index: 20; }
.tvl .rules[hidden] { display: none; }
.tvl .rules .card { --fill: var(--panel); padding: 22px 26px; width: min(760px, 92vw); max-height: 88vh; overflow: auto; display: grid; gap: 10px; }
.tvl .rules h2 { font-size: 36px; display: flex; justify-content: space-between; align-items: center; }
.tvl .rules ul { display: grid; gap: 8px; }
.tvl .rules li { color: var(--soft); font-size: 16px; line-height: 1.45; margin-left: 20px; }
.tvl .rules li b { color: #fff; }
@media (max-width: 1100px) {
  .tvl { grid-template-columns: 1fr 1fr; grid-template-rows: auto 52vh auto 150px auto auto; height: auto; min-height: 100%; }
  .tvl .head { grid-column: 1 / 3; flex-wrap: wrap; } .tvl .head h1 { flex: 1; } .tvl .head p { flex-basis: 100%; order: 3; } .tvl .stage, .tvl .bar, .tvl .race { grid-column: 1 / 3; }
  .tvl .verdict { grid-column: 1 / 3; grid-template-columns: 1fr; } .tvl .verdict h3 { grid-row: auto; }
  .tvl .pick.pa { grid-column: 1; grid-row: 6; } .tvl .pick.pb { grid-column: 2; grid-row: 6; }
  .tvl .pick { border: 0 !important; border-top: 4px solid var(--ink) !important; }
  .tvl .bar { flex-wrap: wrap; } .tvl .bar .grow { display: none; }
  body:has(.tvl) { overflow: auto; }
}
@media (max-width: 640px) {
  .tvl { grid-template-columns: 1fr; grid-template-rows: auto 46vh auto 130px auto auto auto; }
  .tvl .head { grid-column: 1; gap: 8px 12px; } .tvl .head .back { flex: 1; } .tvl .head h1 { font-size: 30px; flex: 1 1 60%; order: 1; } .tvl .head .watch { order: 2; } .tvl .head p { font-size: 14px; }
  .tvl .stage, .tvl .bar, .tvl .race, .tvl .verdict { grid-column: 1; }
  .tvl .pick.pa { grid-column: 1; grid-row: 6; } .tvl .pick.pb { grid-column: 1; grid-row: 7; }
  .tvl .plate { max-width: calc(50% - 14px); } .tvl .plate .nm, .tvl .plate .nm.long { font-size: 16px; padding: 5px 8px; white-space: normal; }
  .tvl .plate .nm small { font-size: 10px; } .tvl .plate .mo { padding: 4px 8px; } .tvl .plate .mo b { font-size: 20px; } .tvl .plate .mo span { font-size: 10px; white-space: normal; }
  .tvl .vs { font-size: 40px; } .tvl .twin { white-space: normal; width: 90%; font-size: 12px; } .tvl .flash { font-size: 18px; bottom: 70px; }
  .tvl .result h2 { font-size: 24px; } .tvl .result p { font-size: 14px; }
  .tvl .bar .btn { min-height: 38px; font-size: 15px; padding: 6px 10px; } .tvl .bar .yr { font-size: 24px; min-width: 0; }
  .tvl .verdict h3 { font-size: 22px; } .tvl .split div { font-size: 19px; }
}
`;

// ---------- small helpers
const VIDEO = 'https://youtu.be/Vd4QIOjGAPs';
export const money = (v: number) => v >= 1e9 ? `$${(v / 1e9).toFixed(v >= 1e10 ? 1 : 2)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(v >= 1e7 ? 1 : 2)}M` : `$${Math.round(v).toLocaleString('en-US')}`;
const DIR = ['across', 'down'], ARROW = ['→', '↓'];
const bits = (f: number, k: number) => (f >> (GU - 1 - k)) & 1;
/** replaceChildren that skips the parts left out (null) */
const fill = (el: HTMLElement, ...kids: (Node | string | null | false)[]) => el.replaceChildren(...kids.filter((k): k is Node | string => k !== null && k !== false));
/** a share of lives: the video's exact numbers with one decimal, a count rounded to whole percent */
const fmt = (p: number, exact: boolean) => (p <= 0 ? '0%' : exact ? `${p < 0.1 ? p.toFixed(2) : p.toFixed(1)}%` : p < 1 ? `${p.toFixed(1)}%` : p > 99 && p < 100 ? `${p.toFixed(1)}%` : `${Math.round(p)}%`);
const ALL_LIVES = (12 * FUTURES).toLocaleString('en-US');

let WORLD: World | null = null, RAW: ArrayBuffer | null = null;
let loading: Promise<void> | null = null;
/** the planet's day one, fetched once (never at import: the build imports this file in Node) */
const ready = () => (loading ??= (async () => {
  const buf = await fetch(new URL('./web/world19.bin', import.meta.url)).then((r) => r.arrayBuffer());
  RAW = buf; WORLD = parseWorld(buf);
})());

// ---------- one life being watched: A and B on one planet, or on two copies of it over the same winds (both in house 140)
type Track = { t: number; m: [number, number]; ev: 0 | 1 | 2 }[];   // money after each change (t in years)
class Duel {
  P: Planet; s!: State; ca: number; pa: number;   // A's planet, A's build and person
  Pb: Planet; sb!: State; cb: number; pb: number; // B's planet (the same one unless both live in house 140), B's build and person
  two: boolean; k = 0; u = 0; future: number; track: [Track, Track];
  constructor(w: World, a: Side, b: Side, rot: number, future: number) {
    this.P = makePlanet(w, a.builds, rot); this.ca = a.c; this.pa = this.P.builds[a.c].person; this.future = future;
    this.two = twoPlanets({ a, b });
    this.Pb = this.two ? makePlanet(w, b.builds, rot) : this.P; this.cb = b.c; this.pb = this.Pb.builds[b.c].person;
    this.track = this.two ? [this.whole(this.P, [this.pa])[0], this.whole(this.Pb, [this.pb])[0]] : this.whole(this.P, [this.pa, this.pb]) as [Track, Track];
    this.jump(0);
  }
  /** the whole life in one go, for the money race */
  whole(P: Planet, who: number[]) {
    const s = start(P), track: Track[] = who.map((p) => [{ t: 0, m: [s.m[p], 0], ev: 0 }]);
    for (let k = 0; k < GU; k++) {
      gust(P, s, k, bits(this.future, k), (e) => { const i = who.indexOf(e.person); if (i >= 0) track[i].push({ t: 2 * (k + (e.u + 1) / SUB), m: [e.after, 0], ev: e.gold ? 1 : 2 }); });
      who.forEach((p, i) => { if (track[i].at(-1)!.m[0] !== s.m[p]) track[i].push({ t: 2 * (k + 1), m: [s.m[p], 0], ev: 0 }); });
    }
    return track;
  }
  jump(k: number) {
    const go = (P: Planet) => { const s = start(P); for (let j = 0; j < k; j++) gust(P, s, j, bits(this.future, j)); if (k < GU) begin(P, s, k, bits(this.future, k)); return s; };
    this.s = go(this.P); this.sb = this.two ? go(this.Pb) : this.s; this.k = k; this.u = 0;
  }
  get t() { return 2 * (this.k + this.u / SUB); }
  get done() { return this.k >= GU; }
  /** who ends better: duel.c's better() (more money; the same money, more floors over the years), across both planets */
  get bWins() { const mb = this.sb.m[this.pb], ma = this.s.m[this.pa]; return mb > ma || (mb === ma && this.sb.area[this.pb] > this.s.area[this.pa]); }
  get aWins() { const mb = this.sb.m[this.pb], ma = this.s.m[this.pa]; return ma > mb || (mb === ma && this.s.area[this.pa] > this.sb.area[this.pb]); }
  /** n small steps of wind; on(hit, planet) hears every catch and storm (planet 0 = A's, 1 = B's copy) */
  advance(n: number, on: (e: Hit, side: number) => void) {
    const d = () => bits(this.future, this.k);
    for (let i = 0; i < n && this.k < GU; i++) {
      step(this.P, this.s, this.k, d(), this.u, (e) => on(e, 0));
      if (this.two) step(this.Pb, this.sb, this.k, d(), this.u, (e) => on(e, 1));
      if (++this.u === SUB) {
        end(this.P, this.s, this.k); if (this.two) end(this.Pb, this.sb, this.k);
        this.k++; this.u = 0;
        if (this.k < GU) { begin(this.P, this.s, this.k, d()); if (this.two) begin(this.Pb, this.sb, this.k, d()); }
        return 'gust';
      }
    }
    return '';
  }
}

// ---------- the page
const page: Page['page'] = (root, at) => {
  if (!document.getElementById('tvl-css')) document.head.append(h('style', { id: 'tvl-css' }, CSS));
  const q = at.query, num = (k: string, d: number, max: number) => { const v = Number(q.get(k)); return /^\d+$/.test(q.get(k) ?? '') && v <= max ? v : d; };
  const opening = !q.has('a') && !q.has('b');
  const st = {
    A: fromLink(q.get('a'), OPENING.A), B: fromLink(q.get('b'), OPENING.B),
    rot: num('s', OPENING.rot + 1, 12) - 1, future: num('f', OPENING.future, FUTURES - 1),
    life: (opening || q.get('c') === 'F' ? 'F' : undefined) as string | undefined, speed: 2, playing: false,
  };
  const cols = () => colors(st.A, st.B);
  let live = true, D: Duel | null = null, raf = 0, last = performance.now();
  const fl = new Floors(), flB = new Floors(), wind = new Streaks(1500), born = new Float64Array(400).fill(-9), bornB = new Float64Array(400).fill(-9), fxA: Fx[] = [], fxB: Fx[] = [];
  const resetLook = () => { fl.set(D!.s); flB.set(D!.sb); fxA.length = 0; fxB.length = 0; };
  const gA = new Globe(), gB = new Globe();

  // DOM
  const cv = h('canvas', { 'aria-label': 'The planet: A on the left, B on the right' }), race = h('canvas', { 'aria-label': 'The money race' });
  const plateA = h('div', { cls: 'plate sh' }), plateB = h('div', { cls: 'plate sh' }), vs = h('div', { cls: 'vs' }, 'VS');
  const twin = h('div', { cls: 'twin cut sh', hidden: true }, 'Both live in house 140: each lives these 40 years in its own copy of the planet, with the same winds.');
  const flash = h('div', { cls: 'flash cut', style: 'opacity:0' }), result = h('div', { cls: 'result cut sh', hidden: true });
  const yrEl = h('div', { cls: 'yr' }), windEl = h('div', { cls: 'wind' });
  const playBtn = h('button', { cls: 'btn gold cut', onclick: () => setPlaying(!st.playing) });
  const speeds = h('div', { cls: 'seg', role: 'group', 'aria-label': 'Speed' }, ...[1, 2, 4, 8].map((v) => h('button', { 'data-v': v, onclick: () => { st.speed = v; sync(); } }, `${v}×`)));
  const pickA = h('section', { cls: 'pick pa', 'aria-label': 'Person A' }), pickB = h('section', { cls: 'pick pb', 'aria-label': 'Person B' });
  const verdict = h('div', { cls: 'verdict', 'aria-live': 'polite' });
  const rules = h('div', { cls: 'rules', hidden: true, onclick: (e: Event) => { if (e.target === rules) rules.hidden = true; } }, rulesCard(() => (rules.hidden = true)));
  root.replaceChildren(h('main', { cls: 'tvl' },
    h('header', { cls: 'head' }, h('a', { cls: 'back', href: '#', title: 'All simulations' }, `← ${at.channel}`), h('h1', {}, 'Talent ', h('em', {}, 'vs'), ' Luck'),
      h('p', {}, 'Build two people, watch one of their lives, and see who ends richer more often.'),
      watch(VIDEO), h('button', { cls: 'btn cut', onclick: () => (rules.hidden = false) }, 'How it works')),
    pickA, h('div', { cls: 'stage' }, cv, plateA, plateB, vs, twin, flash, result), pickB,
    h('div', { cls: 'bar' }, playBtn, h('button', { cls: 'btn cut', title: 'Watch this life again from year 0', onclick: () => { D?.jump(0); resetLook(); setPlaying(true); } }, '↺'), speeds,
      h('button', { cls: 'btn cut', onclick: () => another() }, '🎲 Another life'), h('div', { cls: 'grow' }), windEl, yrEl),
    h('div', { cls: 'race' }, race),
    verdict, rules));

  // ---------- the two people
  function renderPick(el: HTMLElement, side: 0 | 1) {
    const P = side ? st.B : st.A, [tc, tk] = cols()[side], cname = castName(P);
    const set = (p: Person) => { if (side) st.B = p; else st.A = p; changed(); };
    const sel = h('select', { 'aria-label': `Person ${side ? 'B' : 'A'}: someone from the video`, onchange: () => { const c = CAST[Number(sel.value)]; if (c) set({ ...c.p }); } },
      cname ? null : h('option', { value: '-1', selected: true }, 'Your own mix'),
      ...CAST.map((c, i) => h('option', { value: String(i), selected: cname === c.name }, c.name)));
    const toggle = (k: string) => {
      let t = P.t;
      if (t.includes(k)) t = t.replace(k, ''); else { t += k; if (k === 'G') t = t.replace('S', ''); if (k === 'S') t = t.replace('G', ''); }
      set({ t: canon(t), lucky: P.lucky });
    };
    const traits = P.t ? [...P.t].map((k) => trait(k).name).join(', ') : 'No traits: an average net, $10,000';
    fill(el,
      h('div', { cls: 'who cut', style: `--tc:${tc};--tk:${tk}` }, h('i', {}, side ? 'B' : 'A'), h('b', {}, nameOf(P)), h('span', {}, `${traits} · ${P.lucky ? 'the lucky street' : 'an ordinary street'}`)),
      h('h4', {}, 'Someone from the video'), sel,
      h('h4', {}, 'Or mix traits'),
      ...TRAITS.map((t) => h('button', { cls: 'tr cut', style: `--tc:${tc};--tk:${tk}`, 'aria-label': `${side ? 'B' : 'A'}: ${t.name}`, 'aria-pressed': String(P.t.includes(t.k)), onclick: () => toggle(t.k) }, h('i', {}, P.t.includes(t.k) ? '✓' : ''), h('b', {}, t.name), h('span', {}, t.rule))),
      h('button', { cls: 'tr lk cut', style: `--tc:${tc};--tk:${tk}`, 'aria-label': `${side ? 'B' : 'A'}: Lucky street`, 'aria-pressed': String(P.lucky), onclick: () => set({ t: P.t, lucky: !P.lucky }) }, h('i', {}, P.lucky ? '★' : ''), h('b', {}, '★ Lucky street'), h('span', {}, LUCKY_RULE)));
  }
  const renderPicks = () => { renderPick(pickA, 0); renderPick(pickB, 1); };
  function changed() { st.life = undefined; renderPicks(); rebuild(true); startCount(); }

  // ---------- one life
  function rebuild(play = false) {
    if (!WORLD) return;
    const s = setup(st.A, st.B, st.life);
    D = new Duel(WORLD, s.a, s.b, st.rot, st.future);
    resetLook(); born.fill(-9); bornB.fill(-9);
    gA.aim(at3(D.s.mh[D.ca])); gB.aim(at3(D.sb.mh[D.cb]));
    plateA.dataset.key = plateB.dataset.key = '';
    result.hidden = true; flash.style.opacity = '0'; flashT = 0;
    link();
    setPlaying(play && !calm.matches);
    sync();
  }
  function another() { st.future = Math.floor(Math.random() * FUTURES); st.rot = Math.floor(Math.random() * 12); st.life = undefined; rebuild(true); }
  /** the address bar always holds a link to this exact life */
  const link = () => history.replaceState(null, '', `#${at.id}?a=${toLink(st.A)}&b=${toLink(st.B)}&f=${st.future}&s=${st.rot + 1}${st.life ? `&c=${st.life}` : ''}`);
  const at3 = (house: number): [number, number, number] => { const H = WORLD!.H; return [H[house * 3], H[house * 3 + 1], H[house * 3 + 2]]; };
  let flashT = 0;
  function showFlash(text: string) { flash.textContent = text; flash.style.opacity = '1'; flashT = performance.now(); }
  function setPlaying(on: boolean) {
    if (on && D?.done) { D.jump(0); resetLook(); }
    st.playing = on; result.hidden = !D?.done || on; sync();
  }
  function sync() {
    for (const b of speeds.children) b.setAttribute('aria-pressed', String(Number((b as HTMLElement).dataset.v) === st.speed));
    playBtn.textContent = st.playing ? '❚❚ Pause' : D?.done ? '▶ Again' : '▶ Play';
  }
  function hud() {
    if (!D) return;
    const k = Math.min(D.k, GU - 1), d = bits(st.future, k);
    yrEl.replaceChildren(h('small', {}, 'Year '), String(Math.floor(D.t)), h('small', {}, ' / 40'));
    windEl.textContent = D.done ? 'All 40 years done' : `Wind ${ARROW[d]} ${DIR[d]}`;
    const [ca, cb] = cols();
    [plateA, plateB].forEach((el, i) => {
      const S = i ? D!.sb : D!.s, c = i ? D!.cb : D!.ca, p = i ? D!.pb : D!.pa, m = S.m[p], [color, ink] = i ? cb : ca, name = nameOf(i ? st.B : st.A);
      const sub = `${i ? 'B' : 'A'} · house ${S.mh[c]}${S.mh[c] === LUCKY_HOUSE ? ' · the lucky street' : ''}`;
      const key = `${name}|${color}|${m}|${S.gc[c]}|${S.sc[c]}|${S.mh[c]}`;
      if (el.dataset.key === key) return; el.dataset.key = key;
      el.style.cssText = `--tc:${color}; --tk:${ink}${i ? '; left: calc(50% + 14px)' : '; left: 12px'}`;
      el.replaceChildren(h('div', { cls: `nm cut${name.length > 16 ? ' long' : ''}` }, name, h('small', {}, sub)), h('div', { cls: 'mo cut' }, h('b', {}, money(m)), h('span', {}, `${floors(m)} floors · ${S.gc[c]} caught · ${S.sc[c]} storms`)));
    });
    twin.hidden = !D.two || st.playing === false && D.done;
  }
  function finish() {
    st.playing = false;
    const ma = D!.s.m[D!.pa], mb = D!.sb.m[D!.pb], [ca, cb] = cols(), na = nameOf(st.A), nb = nameOf(st.B);
    const w = D!.bWins ? 1 : D!.aWins ? 0 : -1, hi = Math.max(ma, mb), lo = Math.min(ma, mb), ratio = hi / Math.max(1, lo);
    result.replaceChildren(h('h2', { style: `color:${w === 1 ? cb[0] : w === 0 ? ca[0] : '#fff'}` }, w < 0 ? 'A tie' : `${w ? nb : na} ends richer`),
      h('p', {}, `${money(hi)} against ${money(lo)}${ratio >= 1.05 ? `: ${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)} times as much` : ''}. One life of 1,048,576.`),
      h('div', { cls: 'row' }, h('button', { cls: 'btn gold cut', onclick: () => another() }, '🎲 Another life'), h('button', { cls: 'btn cut', style: '--fill:var(--panel2)', onclick: () => { D?.jump(0); resetLook(); setPlaying(true); } }, '↺ Watch again')));
    result.hidden = false; sync();
  }

  // ---------- who ends richer more often
  type Run = { key: string; workers: Worker[]; per: Tally[]; rots: number[]; next: number[]; issued: number };
  const counted = new Map<string, NonNullable<ReturnType<typeof estimate>>>();
  let run: Run | null = null, countTimer = 0, verdictDirty = true, verdictAt = 0;
  const pairKey = () => `${toLink(st.A)}|${toLink(st.B)}`;
  /** worker threads: at most 4 (?t=1..4 in the link sets fewer, e.g. while the computer is busy) */
  const threads = () => Math.max(1, Math.min(4, Number(q.get('t')) || 4, (navigator.hardwareConcurrency || 4) - 1));
  function stopCount() { if (!run) return; run.workers.forEach((w) => w.terminate()); run = null; }
  function startCount() {
    stopCount(); clearTimeout(countTimer);
    const s = setup(st.A, st.B);
    verdictDirty = true;
    if (s.video || counted.has(pairKey())) return;
    countTimer = setTimeout(() => go(s), 300) as unknown as number;
  }
  function go(s: Setup) {
    if (!RAW) { ready().then(() => live && go(s)); return; }
    const rots = streetsOf(s.a, s.b), T = threads();
    const R: Run = { key: pairKey(), workers: [], per: rots.map(emptyTally), rots, next: rots.map(() => 0), issued: 0 };
    run = R;
    // each worker counts its own streets (it builds only their planets); every street gets the same number of groups
    const mine = (wi: number) => (rots.length >= T ? rots.map((_, i) => i).filter((i) => i % T === wi) : rots.map((_, i) => i));
    const job = (wi: number) => { const m = mine(wi); let b = m[0]; for (const i of m) if (R.next[i] < R.next[b]) b = i; const from = R.next[b]; R.next[b] += PER_JOB; R.issued += PER_JOB; return { rot: rots[b], from, count: PER_JOB }; };
    for (let i = 0; i < T; i++) {
      const wk = new Worker(new URL(`./${COUNT_WORKER}`, import.meta.url), { type: 'module' });
      R.workers.push(wk);
      wk.onmessage = (e: MessageEvent<{ ready?: boolean; tally?: Tally }>) => {
        if (run !== R) return;
        if (e.data.tally) { const t = e.data.tally; add(R.per[rots.indexOf(t.rot)], t); verdictDirty = true; }
        const est = estimate(R.per);
        if (est && ((est.groups >= MIN_GROUPS && est.se <= SE_STOP) || est.groups >= MAX_GROUPS)) { counted.set(R.key, est); stopCount(); verdictDirty = true; return; }
        if (R.issued < MAX_GROUPS + T * PER_JOB) wk.postMessage(job(i));
      };
      wk.onerror = (e) => { console.error(e); say('Counting failed: this browser may not run module workers.'); stopCount(); };
      wk.postMessage({ init: { world: RAW.slice(0), a: s.a, b: s.b } });
    }
  }
  function renderVerdict() {
    const s = setup(st.A, st.B), na = nameOf(st.A), nb = nameOf(st.B), [ca, cb] = cols(), key = pairKey();
    const est = s.video ? null : counted.get(key) ?? (run?.key === key ? estimate(run.per) : null);
    const done = !!s.video || counted.has(key), exact = !!s.video;
    const a = s.video ? 100 - s.video.pct : est ? 100 * est.a : 0, b = s.video ? s.video.pct : est ? 100 * est.b : 0, tie = s.video ? 0 : est ? Math.max(0, 100 - a - b) : 100;
    const part = (cls: string, v: number, c: [string, string], text: string) => h('div', { cls: `${cls}${v >= 9 && text ? ' tx' : ''}`, 'data-empty': v <= 0 ? '' : undefined, style: `flex-grow:${v};background:${c[0]};color:${c[1]}` }, v >= 9 ? text : '');
    const split = h('div', { cls: `split${done ? '' : ' wait'}` }, part('sa', a, ca, fmt(a, exact)), part('st', tie, ['#39427a', '#fff'], tie >= 9 && done ? 'tie' : ''), part('sb', b, cb, fmt(b, exact)));
    let line: (Node | string)[];
    if (!done) line = [h('b', {}, 'Counting random lives in your browser…'), ` ${est ? `${est.n.toLocaleString('en-US')} so far.` : ''}`];
    else if (a + b < 0.5) line = [h('b', {}, 'Every life is a tie: '), 'the same person, in the same house, under the same winds.'];
    else {
      const [hiN, hiV, loN, loV] = a >= b ? [na, a, nb, b] : [nb, b, na, a];
      const mid = (n: string) => n.replace(/^The /, 'the ').replace(/^An /, 'an ');
      line = [h('b', {}, `${hiN} ends richer in ${fmt(hiV, exact)} of lives, ${mid(loN)} in ${fmt(loV, exact)}.`), ' ',
        s.video ? `From the video: every one of the ${ALL_LIVES} lives (all 1,048,576 futures on all 12 ordinary streets).`
          : `Counted from ${est!.n.toLocaleString('en-US')} random lives${est!.n && streetsOf(s.a, s.b).length > 1 ? ' on all 12 ordinary streets' : ''}, give or take ${Math.max(1, Math.ceil(200 * est!.se))}%.`];
      const lrk = (p: Person) => p.lucky && p.t === 'R';
      if ((lrk(st.A) && b >= 90) || (lrk(st.B) && a >= 90)) line.push(' ', h('em', {}, '★ You found a combination the Lucky Rich Kid can’t stand a chance against.'));
    }
    fill(verdict, h('h3', {}, 'Who ends richer more often?'), split, h('p', {}, ...line));
    verdictDirty = false; verdictAt = performance.now();
  }

  // ---------- the money race
  function drawRace() {
    const ctx = race.getContext('2d')!, W = race.width, Hh = race.height, s = W / Math.max(1, race.clientWidth);
    ctx.clearRect(0, 0, W, Hh);
    if (!D) return;
    const L = 84 * s, Rr = 112 * s, T = 14 * s, B = 26 * s, x = (t: number) => L + ((W - L - Rr) * t) / 40;
    const tracks = D.track, all = tracks.flatMap((tr) => tr.map((p) => p.m[0]));
    const lo = Math.log2(Math.max(312.5, Math.min(...all) / 1.3)), hi = Math.log2(Math.max(...all) * 1.3), y = (m: number) => T + (Hh - T - B) * (1 - (Math.log2(m) - lo) / (hi - lo || 1));
    ctx.font = `700 ${13 * s}px ${FONT}`; ctx.textAlign = 'center';
    for (let yr = 0; yr <= 40; yr += 2) { ctx.fillStyle = yr % 10 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.16)'; ctx.fillRect(x(yr), T, 1 * s, Hh - T - B); if (yr % 10 === 0) { ctx.fillStyle = '#b9c6e6'; ctx.fillText(`year ${yr}`, x(yr), Hh - 8 * s); } }
    ctx.textAlign = 'right';
    const stepE = Math.max(1, Math.round((hi - lo) / 3)), e0 = Math.log2(10000);
    for (let e = e0 + Math.ceil((lo - e0) / stepE) * stepE; e <= hi; e += stepE) { const v = 2 ** e; ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(L, y(v), W - L - Rr, 1 * s); ctx.fillStyle = '#b9c6e6'; ctx.fillText(money(v), L - 8 * s, y(v) + 4 * s); }
    const now = D.t, cl = cols().map((c) => c[0]);
    tracks.forEach((tr, i) => {
      ctx.beginPath(); let last = tr[0].m[0];
      ctx.moveTo(x(0), y(last));
      for (const p of tr) { if (p.t > now) break; ctx.lineTo(x(p.t), y(last)); ctx.lineTo(x(p.t), y(p.m[0])); last = p.m[0]; }
      ctx.lineTo(x(now), y(last));
      ctx.lineJoin = 'round'; ctx.lineWidth = 9 * s; ctx.strokeStyle = '#05060c'; ctx.stroke(); ctx.lineWidth = 5 * s; ctx.strokeStyle = cl[i]; ctx.stroke();
      for (const p of tr) { if (p.t > now) break; if (!p.ev) continue; ctx.beginPath(); ctx.arc(x(p.t), y(p.m[0]), 5 * s, 0, Math.PI * 2); ctx.fillStyle = p.ev === 1 ? '#ffd23a' : '#4a4f72'; ctx.fill(); ctx.lineWidth = 2 * s; ctx.strokeStyle = '#05060c'; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(x(now), y(last), 7 * s, 0, Math.PI * 2); ctx.fillStyle = cl[i]; ctx.fill(); ctx.lineWidth = 3 * s; ctx.strokeStyle = '#05060c'; ctx.stroke();
      ctx.textAlign = 'left'; ctx.font = `800 ${21 * s}px ${FONT}`; ctx.lineWidth = 5 * s; ctx.strokeStyle = '#05060c';
      ctx.strokeText(money(last), x(now) + 13 * s, y(last) + 8 * s); ctx.fillStyle = cl[i]; ctx.fillText(money(last), x(now) + 13 * s, y(last) + 8 * s);
    });
    ctx.textAlign = 'left'; ctx.font = `800 ${17 * s}px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText('THE MONEY RACE', L + 10 * s, T + 18 * s);
    ctx.font = `700 ${13 * s}px ${FONT}`; const lx = L + 10 * s, ly = T + 38 * s;
    ctx.fillStyle = '#ffd23a'; ctx.fillText('●', lx, ly); ctx.fillStyle = '#b9c6e6'; ctx.fillText('golden ball', lx + 14 * s, ly);
    ctx.fillStyle = '#7a80a8'; ctx.fillText('●', lx + 96 * s, ly); ctx.fillStyle = '#b9c6e6'; ctx.fillText('storm', lx + 110 * s, ly);
  }

  // ---------- the stage: A's half of the planet on the left, B's on the right
  function layout() {
    const W = cv.width, Hh = cv.height, s = W / Math.max(1, cv.clientWidth), top = 84 * s;
    const R = Math.max(40, Math.min(W * 0.235, (Hh - top - 12 * s) * 0.5)) * zoom;
    gA.R = gB.R = R; gA.cy = gB.cy = top + (Hh - top) / 2 + (zoom > 1.05 ? 30 * s : 0); gA.cx = W * 0.25; gB.cx = W * 0.75;
    return { s };
  }
  function onHit(e: Hit, side: number) {
    if (!D) return;
    const now = performance.now() / 1000, i = D.two ? (e.person === (side ? D.pb : D.pa) ? side : -1) : [D.pa, D.pb].indexOf(e.person), fx = side ? fxB : fxA;
    (side ? bornB : born)[e.ball] = now;
    if (i >= 0) { const diff = e.after - e.before; fx.push({ house: e.house, t0: now, gold: e.gold, big: true, color: '#fff', text: e.gold ? `+${money(diff)}` : diff ? `−${money(-diff)}` : 'storm' }); }
    else fx.push({ house: e.house, t0: now, gold: e.gold, big: false, color: '#fff', text: '' });
    if (fx.length > 160) fx.splice(0, fx.length - 160);
  }
  let acc = 0, zoom = 2;
  try { zoom = Number(localStorage.getItem('tvl-zoom')) || 2; } catch { /* storage blocked: the default */ }
  const setZoom = (z: number) => { zoom = Math.max(1, Math.min(4, z)); try { localStorage.setItem('tvl-zoom', String(zoom)); } catch { /* fine */ } };
  // the wheel zooms only when the page itself does not scroll (the wide layout)
  cv.addEventListener('wheel', (e) => { if (innerWidth <= 1100) return; e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  function frame(now: number) {
    if (!live) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (verdictDirty && now - verdictAt > 200) renderVerdict();
    if (!D) { if (WORLD) rebuild(true); return; }
    fit(cv); fit(race);
    const { s } = layout(), ctx = cv.getContext('2d')!;
    if (flashT && now - flashT > 1400) { flash.style.opacity = '0'; flashT = 0; }
    let steps = 0;
    if (st.playing && !D.done) {
      acc += dt * 100 * st.speed;
      steps = Math.floor(acc); acc -= steps;
      for (let i = 0; i < steps; i++) {
        if (D.advance(1, onHit) === 'gust' && !D.done) showFlash(`Year ${2 * D.k} · wind ${ARROW[bits(st.future, D.k)]} ${DIR[bits(st.future, D.k)]}`);
        if (D.done) { finish(); break; }
      }
    }
    const k = Math.min(D.k, GU - 1);
    wind.move(st.playing ? Math.max(steps, 0.25) : 0.35, k, bits(st.future, k), WORLD!.ph, dt);
    fl.ease(D.s, dt); if (D.two) flB.ease(D.sb, dt);
    const ease = 1 - Math.exp(-dt * 3);
    gA.ease(at3(D.s.mh[D.ca]), ease); gB.ease(at3(D.sb.mh[D.cb]), ease);
    ctx.clearRect(0, 0, cv.width, cv.height);
    const [ca, cb] = cols();
    const mk = (S: State, c: number, person: number, color: string): Who => ({ house: S.mh[c], person, color, ink: '#000', name: '', money: 0, floors: 0, golds: 0, storms: 0, c });
    const whoA = [mk(D.s, D.ca, D.pa, ca[0])], whoB = [mk(D.sb, D.cb, D.pb, cb[0])];
    if (!D.two) { whoA.push(whoB[0]); whoB.unshift(whoA[0]); }
    const W = cv.width, Hh = cv.height, gap = 3 * s, base = { scale: gA.R / 330, t: now / 1000, showNets: true, text: s };
    drawGlobe(ctx, gA, D.P, D.s, fl, wind, fxA, D.two ? whoA : whoB, { ...base, clip: [0, 0, W / 2 - gap, Hh] }, born);
    drawGlobe(ctx, gB, D.Pb, D.sb, D.two ? flB : fl, wind, D.two ? fxB : fxA, whoB, { ...base, clip: [W / 2 + gap, 0, W, Hh] }, D.two ? bornB : born);
    ctx.fillStyle = '#05060c'; ctx.fillRect(W / 2 - gap, 0, 2 * gap, Hh);
    hud(); drawRace();
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') rules.hidden = true;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); setPlaying(!st.playing); }
  };
  addEventListener('keydown', onKey);

  // test-page.ts: with &test=1 the page can be put at the end of any year and read back (the plates as the viewer sees them)
  if (q.get('test') === '1') (globalThis as Record<string, unknown>).tvlTest = {
    ready: () => !!D,
    at: (k: number) => {
      setPlaying(false); D!.jump(k); resetLook(); hud();
      if (D!.done) finish();
      return { A: plateA.innerText, B: plateB.innerText, result: D!.done ? result.innerText : '', towerA: fl.v[D!.s.mh[D!.ca]], towerB: (D!.two ? flB : fl).v[D!.sb.mh[D!.cb]], two: D!.two };
    },
    verdict: () => { renderVerdict(); return { text: verdict.innerText, counting: !!run, done: !!setup(st.A, st.B).video || counted.has(pairKey()) }; },
  };
  ready().then(() => { if (!live) return; rebuild(true); startCount(); }).catch((e) => { console.error(e); say('Could not load the planet.'); });
  renderPicks(); sync();
  raf = requestAnimationFrame(frame);
  return () => { live = false; cancelAnimationFrame(raf); clearTimeout(countTimer); removeEventListener('keydown', onKey); stopCount(); delete (globalThis as Record<string, unknown>).tvlTest; };
};

/** How it works, in plain words */
function rulesCard(close: () => void) {
  const li = (...k: (Node | string)[]) => h('li', {}, ...k);
  return h('div', { cls: 'card cut sh', role: 'dialog', 'aria-label': 'How it works' },
    h('h2', {}, 'How it works', h('button', { cls: 'btn cut', style: '--fill:var(--panel2)', onclick: close }, '✕ Close')),
    h('ul', {},
      li(h('b', {}, '1,000 people'), ' live on a small planet, each in the house they were born in. Everyone holds a net: the more talent, the bigger the net.'),
      li('The wind carries ', h('b', {}, 'golden balls'), ' and ', h('b', {}, 'storms'), '. Catch a golden ball and your money doubles (your house grows a floor). A storm takes half your money (and a floor); no net stops it.'),
      li('Everyone starts with ', h('b', {}, '$10,000'), ' and lives ', h('b', {}, '40 years'), '. Every 2 years the wind over the whole planet blows one of two ways, so there are ', h('b', {}, '1,048,576 possible futures'), '.'),
      li('Gold and storms don’t pass every street equally: that is ', h('b', {}, 'luck'), '. House 140 sits on a street luckier than 99% of the planet; everyone else gets one of 12 ordinary streets.'),
      ...TRAITS.map((t) => li(h('b', {}, `${t.name}: `), t.rule)),
      li(h('b', {}, '★ Lucky street: '), LUCKY_RULE),
      li('Gamble and Shield are two settings of the same thing, so a person has one or the other.'),
      li(h('b', {}, 'Who ends richer more often: '), 'for the pairs in the video, the video’s own count of every life. For any other mix, your browser counts thousands of random lives on all 12 ordinary streets (give or take about 1%).'),
      li('The same code as the video: ', h('code', {}, 'duel.ts'), ' is ', h('code', {}, 'duel.c'), ' line for line.')));
}

// ---------- the moving picture in the list: the planet, the wind and the gold
const demo: { D?: Duel; fl?: Floors; wind?: Streaks; g?: Globe; born?: Float64Array; t?: number } = {};
function poster(ctx: CanvasRenderingContext2D, w: number, hh: number, seconds: number) {
  const bg = ctx.createLinearGradient(0, 0, 0, hh); bg.addColorStop(0, '#8fd8ea'); bg.addColorStop(1, '#d7f6ee');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, hh);
  if (!WORLD) { ready(); return; }
  if (!demo.D) { const b = F_COMPANY.split(','); demo.D = new Duel(WORLD, { builds: b, c: 0 }, { builds: b, c: 1 }, OPENING.rot, OPENING.future); demo.fl = new Floors(); demo.fl.set(demo.D.s); demo.wind = new Streaks(700); demo.g = new Globe(); demo.born = new Float64Array(400).fill(-9); demo.t = seconds; }
  const D = demo.D, dt = Math.max(0, Math.min(0.1, seconds - demo.t!)); demo.t = seconds;
  const n = Math.floor(dt * 100);
  for (let i = 0; i < n; i++) { if (D.done) D.jump(0); D.advance(1, (e) => { demo.born![e.ball] = seconds; }); }
  const k = Math.min(D.k, GU - 1);
  demo.wind!.move(Math.max(n, 0.3), k, bits(D.future, k), WORLD.ph, dt);
  demo.fl!.ease(D.s, dt);
  const g = demo.g!; g.R = Math.min(w * 0.42, hh * 0.62); g.cx = w / 2; g.cy = hh * 0.62; g.aim([WORLD.H[140 * 3], WORLD.H[140 * 3 + 1], WORLD.H[140 * 3 + 2]]);
  const who: Who[] = [0, 1].map((c) => ({ house: D.s.mh[c], person: D.P.builds[c].person, color: c ? '#7B4FD6' : '#F2B42C', ink: '#000', name: '', money: 0, floors: 0, golds: 0, storms: 0, c }));
  drawGlobe(ctx, g, D.P, D.s, demo.fl!, demo.wind!, [], who, { scale: g.R / 330, t: seconds, showNets: true, text: 1 }, demo.born!);
}

const sim: Page = { title: 'Talent vs Luck', video: VIDEO, tagline: 'Build two people, mix their talent, money and luck, and see who ends richer in a million futures.', poster, page };
export default sim;
