// web.ts - Good vs Evil on the web page: the same sim.ts and exp.ts, with a map to look at and things to change.
import { DEFAULTS, NS, SAINT, THIEF, MIRROR, GRUDGER, FORGIVER, kill, makeIsland, makeWorld, neighbourCounts, reseed, rngFrom, step, xy } from './sim.ts';
import type { Rng, World as Island } from './sim.ts';
import { EXPS, STORY_YEARS, cluster } from './exp.ts';
import type { Variant } from './exp.ts';
import { gridPainter } from '../site/grid.ts';
import type { Frame, Kind, Model, Moment, Rule, Sim, World } from '../site/types.ts';

const kinds: Kind[] = [
  { id: SAINT, name: 'Saint', plural: 'Saints', color: '#F2B42C', ink: '#2A1D00', says: 'Always shares', pic: 'web/saint.webp' },
  { id: THIEF, name: 'Thief', plural: 'Thieves', color: '#C92F25', ink: '#fff', says: 'Never shares', pic: 'web/thief.webp' },
  { id: MIRROR, name: 'Mirror', plural: 'Mirrors', color: '#2F6FD6', ink: '#fff', says: 'Copies what you did last time', pic: 'web/mirror.webp' },
  { id: GRUDGER, name: 'Grudger', plural: 'Grudgers', color: '#8A46C2', ink: '#fff', says: 'Rob him once and he never shares again', pic: 'web/grudger.webp' },
  { id: FORGIVER, name: 'Forgiver', plural: 'Forgivers', color: '#1F9D5C', ink: '#fff', says: 'A Mirror who lets one in three go', pic: 'web/forgiver.webp' },
];

const pct = (d: number) => (v: number) => `${(v * 100).toFixed(d)}%`;
const loaves = (v: number) => `${v} ${v === 1 ? 'loaf' : 'loaves'}`;
const rules: Rule[] = [
  { key: 'cost', label: 'Sharing costs you', help: 'What you give up each time you share', min: 0, max: 4, step: 0.5, show: loaves },
  { key: 'benefit', label: 'Your neighbour gets', help: 'What each gift is worth to them', min: 0, max: 8, step: 0.5, show: loaves },
  { key: 'living', label: 'Living costs', help: 'What every family eats in a year', min: 0, max: 30, step: 1, show: loaves },
  { key: 'forgive', label: 'Forgivers forgive', help: 'How often a Forgiver lets a theft go', min: 0, max: 1, step: 0.05, show: pct(0) },
  { key: 'eps', label: 'Mistakes', help: 'How often someone means to share and drops the bread', min: 0, max: 0.2, step: 0.005, show: pct(1) },
  { key: 'mu', label: 'Kids who grow up different', help: 'How often a child does not copy its parents', min: 0, max: 0.05, step: 0.001, show: pct(1) },
];

const t = (m: number, s: number) => m * 60 + s;
const storyMoments: Moment[] = [
  { year: 0, title: 'Twenty Saints land', text: 'They share everything with everyone.', video: t(3, 6) },
  { year: 60, title: 'Greg is born', text: 'One baby in the middle of 5,000 Saints. He will never share.', video: t(3, 57), at: [65, 35, 7] },
  { year: 70, title: 'Greg is the richest person ever', text: 'Eight Saints bring him bread every year.', video: t(4, 35), at: [65, 35, 7] },
  { year: 83, title: 'Greg is surrounded by Gregs', text: 'His whole family lives next door, and none of them share. Next year he starves.', video: t(5, 2), at: [65, 35, 7] },
  { year: 180, title: 'The ring of fire', text: 'The Thieves on the edge are rich. Behind them, nobody has anything.', video: t(5, 53) },
  { year: 232, title: 'More Thieves than Saints', text: 'It took Greg’s family 172 years.', video: t(6, 12) },
  { year: 327, title: 'The last Saint dies', text: 'Down on the south coast. Paradise is over.', video: t(6, 16), at: [86, 77, 4] },
  { year: 400, title: 'Selfish Island', text: 'Not one real house. About 400 families starve every year.', video: t(6, 53) },
  { year: 460, title: 'The third rescue', text: 'Ten Saints, side by side. They last three years.', video: t(7, 48), at: [65, 36, 5] },
  { year: 492, title: 'The Mirrors land', text: 'Ten Mirrors and three Grudgers against 3,000 Thieves.', video: t(9, 3), at: [65, 36, 4] },
  { year: 540, title: 'The pinwheel', text: 'Nobody programmed this.', video: t(9, 35) },
  { year: 629, title: 'The last Thief dies', text: 'Greg’s family lasted 569 years.', video: t(9, 52) },
  { year: 655, title: 'People start making mistakes', text: 'One dropped loaf in a hundred, and wealth falls off a cliff.', video: t(10, 57) },
  { year: 669, title: 'The first Forgiver is born', text: 'To a family of Mirrors, on the east coast.', video: t(12, 31), at: [98, 51, 7] },
  { year: 698, title: 'Everyone is feuding', text: '72% of all neighbours, with one single Thief on the whole island.', video: t(12, 10) },
  { year: 989, title: 'The Forgivers take the lead', text: 'From one baby in year 669.', video: t(13, 25) },
  { year: 999, title: 'A thousand years', text: 'Forgivers first, Mirrors second, not one Thief.', video: t(13, 35) },
  { year: 1020, title: 'Greg Two', text: 'A baby is born right next to seven Saints.', video: t(15, 37), at: [62, 68, 7] },
];

// the island without anyone on it
const empty: Variant = { years: 1000, note: '', setup: () => ({}) };
const variant: Record<string, Variant> = { story: EXPS.STORY.main, five: EXPS.E4.all, mirror: EXPS.E2['one-mirror'], empty };

const worlds: World[] = [
  { id: 'story', name: 'The story from the video', note: 'Seed 1, exactly as it happened. Change something and it won’t.', seed: 1, until: STORY_YEARS - 1,
    acts: [
      { year: 60, label: 'Greg is born selfish' }, { year: 430, label: 'One Saint is sent in' }, { year: 445, label: 'Ten Saints, all over the island' },
      { year: 460, label: 'Ten Saints, side by side' }, { year: 490, label: 'Ten Mirrors and three Grudgers' }, { year: 650, label: 'Mistakes and mutations begin' },
    ], moments: storyMoments },
  { id: 'five', name: 'All five from day one', note: 'Everyone starts together, mistakes included. In 100 runs the Forgivers won 100.', seed: 1, until: 999, acts: [], moments: [] },
  { id: 'mirror', name: 'One Mirror, alone', note: 'Dropped onto Selfish Island in year 300. He saves it one time in five, so roll a new island and see.', seed: 1, until: 599, from: 299,
    acts: [{ year: 300, label: 'One Mirror is dropped in' }], moments: [] },
  { id: 'empty', name: 'An empty island', note: 'Nobody lives here. That’s up to you.', seed: 1, until: 999, acts: [], moments: [] },
];

const land = makeIsland(DEFAULTS.W, DEFAULTS.H, DEFAULTS.mapSeed);
const full = land.reduce((a, b) => a + b, 0);

function open(world: World, seed: number): Model<Island> {
  const v = variant[world.id], story = world.id === 'story';
  const blank = makeWorld({ ...DEFAULTS }, 0); // the parts that never change: land, neighbours
  return {
    start() {
      const w = makeWorld({ ...DEFAULTS, ...(v.params ?? {}) }, seed);
      if (story) reseed(w, seed * 100);
      v.setup(w);
      return w;
    },
    act(w, i) {
      if (story) reseed(w, seed * 100 + i + 1); // like run.ts
      (v.actions ?? [])[i].fn(w);
    },
    step,
    edit(w, e) {
      if (e.t === 'rule') { (w.P as Record<string, unknown>)[e.key] = e.v; return; }
      const [x, y] = xy(w, e.cell);
      if (e.kind) cluster(w, e.kind, e.n, x, y, 'dropped');
      else for (const c of painter().near(e.cell, e.n)) kill(w, c, 'lightning');
    },
    record(w) {
      const L = w.landCells, cells = new Uint8Array(L.length), T = w.P.tiers, count = new Array(NS).fill(0);
      let total = 0;
      for (let i = 0; i < L.length; i++) {
        const c = L[i], s = w.strat[c], m = w.wealth[c];
        if (!s) continue;
        cells[i] = s | ((m < T[0] ? 0 : m < T[1] ? 1 : m < T[2] ? 2 : 3) << 4);
        count[s]++; total += m;
      }
      const h = w.hist[w.hist.length - 1];
      w.hist.length = 0; w.events.length = 0; // the page keeps its own history
      const rules = { cost: w.P.cost, benefit: w.P.benefit, living: w.P.living, forgive: w.P.forgive, eps: w.P.eps, mu: w.P.mu };
      return { cells, count, total, line: total, facts: [['Starved this year', h.hunger], ['Born this year', h.births], ['Feuds', h.feuds]], rules } satisfies Frame;
    },
    save(w) {
      const { rnd, land, landCells, nb, hadChild, ...rest } = w;
      return structuredClone({ ...rest, rng: (rnd as Rng).state() });
    },
    load(saved) {
      const { rng, ...o } = structuredClone(saved) as Omit<Island, 'rnd'> & { rng: number[] };
      return { ...o, rnd: rngFrom(rng), land: blank.land, landCells: blank.landCells, nb: blank.nb, hadChild: new Uint8Array(o.N) } as Island;
    },
    inspect(w, c) {
      const around = [5, 6, 7, 4, -1, 0, 3, 2, 1].map((d) => { if (d < 0) return w.strat[c]; const m = w.nb[c * 8 + d]; return m < 0 ? -1 : w.strat[m]; });
      const s = w.strat[c];
      if (!s) return { kind: 0, title: 'Empty land', rows: [['Neighbours', `${8 - neighbourCounts(w, c)[0]}`]], around };
      const home = ['a hut', 'a house', 'a town house', 'a tower'][[...w.P.tiers, Infinity].findIndex((x) => w.wealth[c] < x)];
      const inc = Math.round(w.income[c]);
      return {
        kind: s, title: `A ${kinds[s - 1].name} family`, around,
        rows: [
          ['Lives in', home], ['Savings', `${Math.round(w.wealth[c])} loaves`],
          ...(w.age[c] ? [[inc < 0 ? 'Lost to neighbours' : 'From neighbours', `${Math.abs(inc)} loaves this year`], ['Here for', `${w.age[c]} ${w.age[c] === 1 ? 'year' : 'years'}`]] as [string, string][] : [['Here for', 'just moved in']] as [string, string][]),
          ['Children', `${w.kids[c]}`],
        ],
      };
    },
  };
}

let P: ReturnType<typeof gridPainter> | null = null;
const painter = () => (P ??= gridPainter({
  W: DEFAULTS.W, H: DEFAULTS.H, land,
  colors: Object.fromEntries(kinds.map((k) => [k.id, k.color])),
  ground: { [THIEF]: '#B9925F' },
}));

const sim: Sim<Island> = {
  title: 'Good vs Evil',
  tagline: '5,000 families share bread with their neighbours, or don’t. Run it for a thousand years.',
  about: [
    'Every plot is one family. Each year it farms the free land around it and meets its eight neighbours, ten times each.',
    'Sharing costs you 2 loaves and gives your neighbour 3. Not sharing costs nothing, and you keep what they give you.',
    'Children copy their parents. Run out of bread and you starve. When a plot is free, the richest neighbour’s child gets it.',
  ],
  video: undefined, // the YouTube link goes here, e.g. 'https://youtu.be/...'
  unit: 'Year', lineLabel: 'Wealth',
  kinds, rules, worlds, full, open, painter,
};
export default sim;
