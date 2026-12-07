// story-facts.ts - the main facts of the story, measured on the story history (seed 1), run on to year 1200.
//   node story-facts.ts [seed] [toYear]   -> prints JSON, writes runs/STORY/facts-seed-N.json
// The history is identical to `node run.ts story 1` (same seed, same reseeding at every intervention).
import fs from 'node:fs';
import path from 'node:path';
import { NAMES, THIEF, SAINT, FORGIVER, neighbourCounts } from './sim.ts';
import type { World } from './sim.ts';
import { runVariant } from './run.ts';

const seed = Number(process.argv[2] ?? 1), to = Number(process.argv[3] ?? 1201); // years 0 .. to-1
const HERE = import.meta.dirname;
const xy = (w: World, c: number) => [c % w.W, Math.floor(c / w.W)];

const mutantThieves: { pid: number; cell: number; xy: number[]; year: number; dyn: number; died?: number; age?: number }[] = [];
const alive = new Map<number, { cell: number; idx: number }>();
let firstForgiver: Record<string, unknown> | null = null;
let gregRing: Record<string, unknown> | null = null;
const feudYears: number[] = [];
// the record feud (found on the first pass) is followed year by year on this pass
const FEUD = { a: 1971, b: 2091, d: 2 }; // (51,16) and its south neighbour (51,17)
const pairLog: { year: number; pidA: number; pidB: number; feud: number; memA: number; memB: number; ageA: number; ageB: number; lifeA: number; lifeB: number; wealthA: number; wealthB: number }[] = [];
let watch: { pid: number; cell: number; dyn: number; lineSizes: number[]; from: number; log: Record<string, unknown>[]; nbPrev: Map<number, { pid: number; strat: number; age: number; life: number; wealth: number }>; saintDeaths: Record<string, unknown>[]; died?: number; cause?: string } | null = null;
const saints: Record<number, number> = {};

const { w, summary } = await runVariant('STORY', 'main', seed, { years: String(to) }, {
  onYear: (w) => {
    const y = w.year - 1;
    const h = w.hist[w.hist.length - 1];
    if (y >= 650) feudYears.push(h.feuds);
    if ([1000, 1100, 1200, 1199].includes(y)) saints[y] = h.count[SAINT];
    // Greg's ring in year 83
    if (y === 83) {
      const c = 4265, ring = [] as unknown[];
      let own = 0;
      for (let d = 0; d < 8; d++) { const m = w.nb[c * 8 + d]; const s = m >= 0 ? w.strat[m] : 0; if (s && w.dyn[m] === w.dyn[c]) own++; ring.push(m >= 0 ? `${NAMES[s]}/d${w.dyn[m]}` : 'sea'); }
      gregRing = { year: 83, gregPid: w.pid[c], gregWealth: Math.round(w.wealth[c]), gregKids: w.kids[c], ownLineAround: own, ring };
    }
    // newborns this year
    for (const c of w.landCells) {
      if (!w.strat[c] || w.born[c] !== y || w.bornAs[c] === 0) continue;
      if (w.strat[c] === FORGIVER && !firstForgiver) firstForgiver = { year: y, cell: c, xy: xy(w, c), mutant: w.bornAs[c] === 2, neighbours: neighbourCounts(w, c) };
      if (w.strat[c] === THIEF && w.bornAs[c] === 2 && y >= 650 && y <= 1000) {
        mutantThieves.push({ pid: w.pid[c], cell: c, xy: xy(w, c), year: y, dyn: w.dyn[c] });
        alive.set(w.pid[c], { cell: c, idx: mutantThieves.length - 1 });
      }
      if (w.strat[c] === THIEF && y > 1000 && !watch) {
        watch = { pid: w.pid[c], cell: c, dyn: w.dyn[c], lineSizes: [], from: y, log: [], nbPrev: new Map(), saintDeaths: [] };
      }
    }
    for (const [pid, a] of alive) if (w.pid[a.cell] !== pid || !w.strat[a.cell]) { const m = mutantThieves[a.idx]; m.died = y; m.age = y - m.year; alive.delete(pid); }
    // the record feud pair
    if (y >= 680 && y <= 770) pairLog.push({ year: y, pidA: w.pid[FEUD.a], pidB: w.pid[FEUD.b], feud: w.feud[FEUD.a * 4 + FEUD.d], memA: w.mem[FEUD.a * 8 + FEUD.d], memB: w.mem[FEUD.b * 8 + FEUD.d + 4], ageA: w.age[FEUD.a], ageB: w.age[FEUD.b], lifeA: w.life[FEUD.a], lifeB: w.life[FEUD.b], wealthA: Math.round(w.wealth[FEUD.a]), wealthB: Math.round(w.wealth[FEUD.b]) });
    // the first thief born after 1000: his life, his line, and the saints around him
    if (watch) {
      watch.lineSizes.push(w.dynasties[watch.dyn].size);
      const c = watch.cell, here = w.pid[c] === watch.pid && w.strat[c] === THIEF;
      if (here || watch.died === undefined) {
        if (!here && watch.died === undefined) { watch.died = y; const last = watch.log[watch.log.length - 1]; watch.cause = last && (last.age as number) + 1 >= (last.life as number) ? 'old age' : 'hunger'; }
        if (here) watch.log.push({ year: y, age: w.age[c], life: w.life[c], wealth: Math.round(w.wealth[c]), kids: w.kids[c], line: w.dynasties[w.dyn[c]].size, nb: neighbourCounts(w, c) });
      }
      // saints next door who disappear while he lives
      if (here) {
        for (let d = 0; d < 8; d++) {
          const m = w.nb[c * 8 + d]; if (m < 0) continue;
          const prev = watch.nbPrev.get(m);
          if (prev && prev.strat === SAINT && w.pid[m] !== prev.pid) watch.saintDeaths.push({ year: y, cell: xy(w, m), age: prev.age + 1, cause: prev.age + 1 >= prev.life ? 'old age' : 'hunger', lastWealth: prev.wealth });
          watch.nbPrev.set(m, { pid: w.pid[m], strat: w.strat[m], age: w.age[m], life: w.life[m], wealth: Math.round(w.wealth[m]) });
        }
      }
    }
  },
});

const S = summary.series as Record<string, number[]>;
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const sel = range(330, 489);
const towersShare59 = S.tower[59] / S.pop[59];
const peakParadise = Math.max(...S.total.slice(0, 60));
const meanSelfishWealth = sel.reduce((a, y) => a + S.total[y], 0) / sel.length;
const lines = new Map<number, { founded: number; ended: number; peak: number; members: number }>();
for (const m of mutantThieves) { const D = w.dynasties[m.dyn]; lines.set(m.dyn, { founded: D.founded, ended: D.ended, peak: D.peak, members: D.members }); }
const W = watch as NonNullable<typeof watch> | null;
const wl = W ? w.dynasties[W.dyn] : null;
let pairs = 0; for (const c of w.landCells) for (let d = 0; d < 4; d++) if (w.nb[c * 8 + d] >= 0) pairs++;
const sel0 = range(330, 429);
const facts = {
  a_paradise: { familiesYear10: S.pop[10], familiesYear20: S.pop[20], familiesYear50: S.pop[50], towerShareYear59: Math.round(towersShare59 * 1000) / 10 + '%', towersYear59: S.tower[59], popYear59: S.pop[59] },
  b_selfishEra_330_489: {
    richestBest: Math.max(...sel.map((y) => S.richest[y])), richestBestYear: sel[sel.map((y) => S.richest[y]).indexOf(Math.max(...sel.map((y) => S.richest[y])))],
    homesHouseOrBetterMax: Math.max(...sel.map((y) => S.house[y] + S.townhouse[y] + S.tower[y])),
    beforeAnySaintDrop_330_429: { richestBest: Math.max(...sel0.map((y) => S.richest[y])), homesHouseOrBetterMax: Math.max(...sel0.map((y) => S.house[y] + S.townhouse[y] + S.tower[y])), starvingPerYearMean: Math.round(sel0.reduce((a, y) => a + S.hunger[y], 0) / sel0.length) },
    starvingPerYearMean: Math.round(sel.reduce((a, y) => a + S.hunger[y], 0) / sel.length),
    familiesMean: Math.round(sel.reduce((a, y) => a + S.pop[y], 0) / sel.length),
    totalWealthMean: Math.round(meanSelfishWealth), paradisePeakTotal: peakParadise, ratio: '1 : ' + (peakParadise / meanSelfishWealth).toFixed(1),
  },
  c_thieves: {
    thievesAliveMaxYears650to720: Math.max(...range(650, 720).map((y) => S.THIEF[y])),
    thievesAliveByYear: Object.fromEntries([650, 660, 670, 680, 690, 700, 710, 720].map((y) => [y, S.THIEF[y]])),
    mutantThievesBorn650to1000: mutantThieves.length,
    longestMutantLife: mutantThieves.reduce((b, m) => ((m.age ?? to - m.year) > (b.age ?? to - b.year) ? m : b), mutantThieves[0]),
    longestMutantLine: [...lines.entries()].map(([d, l]) => ({ dyn: d, ...l, lasted: (l.ended < 0 ? to : l.ended) - l.founded })).sort((a, b) => b.lasted - a.lasted)[0],
    biggestMutantLine: [...lines.entries()].map(([d, l]) => ({ dyn: d, ...l })).sort((a, b) => b.peak - a.peak)[0],
  },
  d_feud: { record: summary.records && (summary.records as Record<string, unknown>).longestFeud, pairLog: pairLog.filter((p, i) => i === 0 || p.pidA !== pairLog[i - 1].pidA || p.pidB !== pairLog[i - 1].pidB || p.feud === 0 || p.year % 10 === 0 || (pairLog[i - 1].feud > 0 && p.feud === 0)) },
  e_feudPeak: { neighbourPairsOnIsland: pairs, maxPairs: Math.max(...feudYears), year: 650 + feudYears.indexOf(Math.max(...feudYears)), pairsYear649: S.feuds[649], pairsYear1000: S.feuds[1000] },
  f_forgivers: { firstBorn: firstForgiver, year700: S.FORGIVER[700], year800: S.FORGIVER[800], year900: S.FORGIVER[900], year1000: S.FORGIVER[1000] },
  g_greg: { ...(summary.people as Record<string, unknown>)['Greg is born a thief'] as object, ring83: gregRing },
  h_firstThiefAfter1000: W ? { pid: W.pid, cell: xy(w, W.cell), born: W.from, died: W.died ?? null, cause: W.cause ?? null, life: W.log.length, log: W.log.filter((_, i) => i % 5 === 0 || i === W.log.length - 1), saintsNextDoorWhoDied: W.saintDeaths, line: wl && { dyn: wl.id, founded: wl.founded, ended: wl.ended, peak: wl.peak, peakYear: wl.peakYear, members: wl.members, sizeEvery5: W.lineSizes.filter((_, i) => i % 5 === 0) } } : null,
  h_saints: saints,
};
fs.mkdirSync(path.join(HERE, 'runs', 'STORY'), { recursive: true });
fs.writeFileSync(path.join(HERE, 'runs', 'STORY', `facts-seed-${seed}.json`), JSON.stringify(facts, null, 1));
console.log(JSON.stringify(facts, null, 1));
