// exp.ts - the experiments: who lands where, and what the "god" does in which year.
import { place, xy, NAMES, SAINT, THIEF, MIRROR, GRUDGER, FORGIVER } from './sim.ts';
import type { World, Params } from './sim.ts';

export type Action = { year: number; label: string; fn: (w: World) => Record<string, unknown> };
export type Variant = {
  years: number; params?: Partial<Params>; setup: (w: World) => Record<string, unknown>; actions?: Action[];
  key?: string; // which outcome picks the representative seed (closest to the median)
  note: string;
};

// ---------- helpers (all deterministic: order by distance, ties by cell index; randomness only from w.rnd) ----------
export function centre(w: World): [number, number] {
  let sx = 0, sy = 0;
  for (const c of w.landCells) { const [x, y] = xy(w, c); sx += x; sy += y; }
  return [Math.round(sx / w.landCells.length), Math.round(sy / w.landCells.length)];
}
export function near(w: World, x: number, y: number, n: number, ok: (c: number) => boolean = () => true): number[] {
  const cs = [...w.landCells].filter(ok);
  const d = (c: number) => { const [cx, cy] = xy(w, c); return (cx - x) ** 2 + (cy - y) ** 2; };
  cs.sort((a, b) => d(a) - d(b) || a - b);
  return cs.slice(0, n);
}
const randAge = (w: World) => 18 + Math.floor(w.rnd() * 23);

// n households land together around (x, y); returns their dynasty ids
export function landing(w: World, strats: number[], n: number, x: number, y: number) {
  const cells = near(w, x, y, n);
  const dyns = cells.map((c, i) => place(w, c, strats[i % strats.length], w.P.startWealth, randAge(w), 0, 'settler'));
  return { cells, dyns };
}
// fill the island at random: each land cell gets a household with probability `density`, strategy from `mix`
export function fill(w: World, density: number, mix: number[]) {
  let n = 0;
  for (const c of w.landCells) if (w.rnd() < density) { place(w, c, mix[Math.floor(w.rnd() * mix.length)], w.P.startWealth, Math.floor(w.rnd() * 50), 0, 'settler'); n++; }
  return { households: n };
}
// the god drops a group: one family line, the n land cells nearest (x, y), replacing whoever lived there
export function cluster(w: World, strat: number, n: number, x: number, y: number, why = 'dropped') {
  const cells = near(w, x, y, n);
  let dyn = 0;
  for (const c of cells) dyn = place(w, c, strat, w.P.startWealth, 20, dyn, why);
  return { cells, dyns: [dyn], strat: NAMES[strat] };
}
// the god drops n lone households at random land cells (each its own family)
export function scatter(w: World, strat: number, n: number, why = 'dropped') {
  const cells: number[] = [], dyns: number[] = [];
  const L = w.landCells.length;
  while (cells.length < n) {
    const c = w.landCells[Math.floor(w.rnd() * L)];
    if (cells.includes(c)) continue;
    cells.push(c); dyns.push(place(w, c, strat, w.P.startWealth, 20, 0, why));
  }
  return { cells, dyns, strat: NAMES[strat] };
}
// one child near the centre turns out different (the god's touch)
export function newborn(w: World, strat: number, why: string) {
  const [x, y] = centre(w);
  // a child (age 5 or under) living nearest the island centre
  const c = near(w, x, y, 1, (c) => w.strat[c] !== 0 && w.strat[c] !== strat && w.age[c] <= 5)[0];
  if (c === undefined) return { cells: [], dyns: [] }; // nobody to change (possible on the web page, where history can be edited)
  const wealth = w.wealth[c], age = w.age[c], parentStrat = w.strat[c];
  const dyn = place(w, c, strat, wealth, age, 0, why);
  return { cells: [c], dyns: [dyn], pid: w.pid[c], strat: NAMES[strat], age, wealth: Math.round(wealth), parentStrat: NAMES[parentStrat] };
}
export const ALL = [SAINT, THIEF, MIRROR, GRUDGER, FORGIVER];

// ---------- the experiments ----------
const C = (w: World) => centre(w);
export const EXPS: Record<string, Record<string, Variant>> = {
  E1: {
    paradise: {
      years: 300, note: '20 saints land at the island centre; nothing else happens', key: 'final.pop',
      setup: (w) => landing(w, [SAINT], 20, ...C(w)),
    },
    'one-thief': {
      years: 1000, note: '20 saints land; in year 100 the youngest household nearest the centre is born a THIEF', key: 'saintsGoneYear',
      setup: (w) => landing(w, [SAINT], 20, ...C(w)),
      actions: [{ year: 100, label: 'one thief is born', fn: (w) => newborn(w, THIEF, 'first thief') }],
    },
  },
  E2: {
    selfish: {
      years: 1000, note: '20 thieves land at the island centre; nothing else happens', key: 'final.pop',
      setup: (w) => landing(w, [THIEF], 20, ...C(w)),
    },
    'one-saint': {
      years: 600, note: 'selfish world; in year 300 the god drops 1 saint at the centre', key: 'dropAlive100',
      setup: (w) => landing(w, [THIEF], 20, ...C(w)),
      actions: [{ year: 300, label: '1 saint dropped', fn: (w) => cluster(w, SAINT, 1, ...C(w)) }],
    },
    'ten-scattered': {
      years: 600, note: 'selfish world; in year 300 the god drops 10 saints at random places', key: 'dropAlive100',
      setup: (w) => landing(w, [THIEF], 20, ...C(w)),
      actions: [{ year: 300, label: '10 scattered saints', fn: (w) => scatter(w, SAINT, 10) }],
    },
    'saint-cluster': {
      years: 600, note: 'selfish world; in year 300 the god drops 10 saints side by side at the centre', key: 'dropAlive100',
      setup: (w) => landing(w, [THIEF], 20, ...C(w)),
      actions: [{ year: 300, label: '10 saints together', fn: (w) => cluster(w, SAINT, 10, ...C(w)) }],
    },
    'mirror-cluster': {
      years: 600, note: 'selfish world; in year 300 the god drops 10 mirrors side by side at the centre', key: 'final.strat.MIRROR',
      setup: (w) => landing(w, [THIEF], 20, ...C(w)),
      actions: [{ year: 300, label: '10 mirrors together', fn: (w) => cluster(w, MIRROR, 10, ...C(w)) }],
    },
    'one-mirror': {
      years: 600, note: 'selfish world; in year 300 the god drops 1 mirror at the centre', key: 'final.strat.MIRROR',
      setup: (w) => landing(w, [THIEF], 20, ...C(w)),
      actions: [{ year: 300, label: '1 mirror dropped', fn: (w) => cluster(w, MIRROR, 1, ...C(w)) }],
    },
  },
};

// E3: memory - mirrors and grudgers against thieves, from several starting mixes (a fifth of the land settled at random)
for (const th of [50, 80, 90, 95, 99]) {
  const n = 100 - th, mix: number[] = [];
  for (let i = 0; i < th; i++) mix.push(THIEF);
  for (let i = 0; i < n; i++) mix.push(i % 2 ? GRUDGER : MIRROR);
  EXPS.E3 ??= {};
  EXPS.E3[`thieves-${th}`] = {
    years: 400, note: `a fifth of the land settled at random: ${th}% thieves, ${Math.ceil(n / 2)}% mirrors, ${Math.floor(n / 2)}% grudgers`, key: 'final.good',
    setup: (w) => fill(w, 0.2, mix),
  };
}
// the border: a settled selfish world (300 years), then the god fills the whole east half with a town of one kind
for (const [name, s] of [['border-mirror', MIRROR], ['border-grudger', GRUDGER], ['border-saint', SAINT]] as [string, number][]) {
  EXPS.E3[name] = {
    years: 700, note: `selfish world for 300 years; in year 300 every land cell of the east half becomes a ${NAMES[s]} household`, key: `final.strat.${NAMES[s]}`,
    setup: (w) => landing(w, [THIEF], 20, ...centre(w)),
    actions: [{ year: 300, label: `east half becomes ${NAMES[s]}`, fn: (w) => {
      const [cx] = centre(w);
      let dyn = 0, n = 0;
      for (const c of w.landCells) if (xy(w, c)[0] >= cx) { dyn = place(w, c, s, w.P.startWealth, Math.floor(w.rnd() * 50), dyn, 'east town'); n++; }
      return { split: cx, households: n, dyns: [dyn] };
    } }],
  };
}

// E4: good vs evil for 1000 years - every strategy, mutation and mistakes on
EXPS.E4 = {
  all: {
    years: 1000, params: { eps: 0.01, mu: 0.002 }, note: 'a fifth of the land settled at random, all 5 strategies equally; mistakes 1%, mutation 0.2%', key: 'final.good',
    setup: (w) => fill(w, 0.2, ALL),
  },
};

// E5: mistakes - mirrors vs forgivers at several mistake rates
EXPS.E5 = {};
for (const e of [0, 0.01, 0.03, 0.05]) {
  EXPS.E5[`mix-eps${e}`] = {
    years: 500, params: { eps: e }, note: `a fifth of the land settled at random, 50% mirrors 50% forgivers; mistakes ${e * 100}%`, key: 'final.strat.FORGIVER',
    setup: (w) => fill(w, 0.2, [MIRROR, FORGIVER]),
  };
}
for (const s of [MIRROR, FORGIVER, GRUDGER, SAINT]) {
  EXPS.E5[`only-${NAMES[s].toLowerCase()}`] = {
    years: 300, params: { eps: 0.03 }, note: `an island of only ${NAMES[s]}s with 3% mistakes (how rich does it get?)`, key: 'final.pop',
    setup: (w) => landing(w, [s], 20, ...centre(w)),
  };
}

// ---------- STORY: one island, one 1000-year history, a meddling god ----------
// The schedule (year: what the god does). The RNG is reseeded at every intervention (seed*100 + i), so any
// intervention can be replayed from its saved state with other seeds (run.ts branch) - the story is one of those futures.
export const STORY_YEARS = 1100; // the video ends at year 1000; the last 100 years only look for the first thief born after 1000
export const STORY: Action[] = [
  { year: 60, label: 'Greg is born a thief', fn: (w) => newborn(w, THIEF, 'Greg') },
  { year: 430, label: 'one saint dropped', fn: (w) => cluster(w, SAINT, 1, ...centre(w), 'lone saint') },
  { year: 445, label: '10 saints scattered', fn: (w) => scatter(w, SAINT, 10, 'scattered saints') },
  { year: 460, label: '10 saints together', fn: (w) => cluster(w, SAINT, 10, ...centre(w), 'saint village') },
  { year: 490, label: '10 mirrors + 3 grudgers together', fn: (w) => {
    const [x, y] = centre(w);
    const cells = near(w, x, y, 13);
    let dm = 0, dg = 0;
    cells.forEach((c, i) => { if (i < 10) dm = place(w, c, MIRROR, w.P.startWealth, 20, dm, 'mirror band'); else dg = place(w, c, GRUDGER, w.P.startWealth, 20, dg, 'mirror band'); });
    return { cells, dyns: [dm, dg], strat: 'MIRROR+GRUDGER' };
  } },
  { year: 650, label: 'age of mistakes: mutation + slips on', fn: (w) => { w.P.mu = 0.002; w.P.eps = 0.01; return { mu: 0.002, eps: 0.01 }; } },
];
EXPS.STORY = {
  main: {
    years: STORY_YEARS, note: '20 saints land at the centre in year 0; then the god intervenes (see STORY schedule)', key: 'final.pop',
    setup: (w) => landing(w, [SAINT], 20, ...centre(w)), actions: STORY,
  },
};
