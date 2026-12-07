// check-video.ts - every number said in the video, measured again from scratch.
//   node check-video.ts          the main history only (seed 1), a few seconds
//   node check-video.ts --full   also the 100-run replays and the 100,000-year run, a few minutes on all cores
// Nothing is read from saved results: the island is simulated again, then each claim is compared with what happened.
// "ok" = the video says what the simulation did. "SLIP" = it does not, and the note says what really happened.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { NAMES, NS, SAINT, THIEF, MIRROR, GRUDGER, FORGIVER, step } from './sim.ts';
import type { World } from './sim.ts';
import { runVariant, branch } from './run.ts';

const STATES = path.join(import.meta.dirname, 'runs', 'STORY', 'states');
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const n = (x: number) => x.toLocaleString('en-US');

// ---------- one slice of seeds, in its own process (--job=kind:from-to) ----------
type Row = Record<string, number | string | boolean | null>;
const JOBS: Record<string, (seed: number) => Promise<Row>> = {
  // the year-60 world replayed with another seed: when does Greg die, when does the last saint die?
  greg: async (s) => {
    const { summary } = await branch(0, s, 430);
    const g = (summary.people as Record<string, Row>)['Greg is born a thief'];
    return { died: g.died, cause: g.cause, lastSaint: summary.saintsGoneYear as number | null };
  },
  // the year-650 world replayed: who has the most families at the end?
  end: async (s) => ({ leader: ((await branch(5, s, 1000)).summary.final as Row).leader }),
  // a brand new island, all five kinds from day one, mistakes and mutation on
  fair: async (s) => ({ leader: ((await runVariant('E4', 'all', s)).summary.final as Row).leader }),
  // a selfish island, one mirror dropped in year 300
  mirror: async (s) => {
    let him = { pid: 0, cell: -1 }, died: number | null = null;
    const { summary } = await runVariant('E2', 'one-mirror', s, {}, { onYear: (w: World) => {
      const y = w.year - 1;
      if (y < 300) return;
      if (y === 300) { const d = w.dynasties.find((d) => d.strat === MIRROR)!; him = { pid: d.founderPid, cell: d.founderCell }; }
      if (died === null && (!w.strat[him.cell] || w.pid[him.cell] !== him.pid)) died = y - 300;
    } });
    return { won: (summary.final as { strat: Record<string, number> }).strat.MIRROR > 0, died, familyGone: (summary.drops as Row[])[0].gone };
  },
  // only forgivers, 3% mistakes: the longest feud on the island
  feud: async (s) => ({ years: ((await runVariant('E5', 'only-forgiver', s)).summary.records as { longestFeud: Row | null }).longestFeud?.years ?? 0 }),
  // the main history run on to year 100,000
  long: async (s) => {
    const { w } = await runVariant('STORY', 'main', s, { years: '1000' });
    let prev = w.count.slice(), saintsGone = 0, maxThieves = 0, thiefLed = 0, noThiefYears = 0, forgiverLed = 0;
    while (w.year < 100000) {
      step(w);
      const c = w.hist[w.hist.length - 1].count;
      if (prev[SAINT] > 0 && c[SAINT] === 0) saintsGone++;
      if (c[THIEF] > maxThieves) maxThieves = c[THIEF];
      if (c[THIEF] === 0) noThiefYears++;
      const best = Math.max(...c);
      if (c[THIEF] === best) thiefLed++;
      if (c[FORGIVER] === best) forgiverLed++;
      prev = c; w.hist.length = 0; // keep memory flat
      if (w.year % 1000 === 0) w.events.length = 0;
    }
    return { saintsGone, maxThieves, thiefLed, noThiefYears, forgiverLed };
  },
};
const job = process.argv.find((a) => a.startsWith('--job='))?.slice(6);
if (job) {
  const [kind, span] = job.split(':'), [a, b] = span.split('-').map(Number);
  const rows: Row[] = [];
  for (let s = a; s <= b; s++) rows.push(await JOBS[kind](s));
  fs.writeSync(1, JSON.stringify(rows));
  process.exit(0);
}

// ---------- the report ----------
let ok = 0, slips = 0;
const line = (t: string, said: string, got: string, good: boolean, note = '') => {
  if (good) ok++; else slips++;
  console.log(`${good ? '  ok  ' : ' SLIP '} ${t.padStart(5)}  ${said.padEnd(64)} ${got}${note ? `\n${' '.repeat(14)}-> ${note}` : ''}`);
};

const t0 = Date.now();
console.log('Simulating the main history (seed 1), years 0-1099 ...\n');
fs.mkdirSync(STATES, { recursive: true });
type P = { pid: number; cell: number; died: number | null };
let greg: P & { income: number; ring: number } = { pid: 0, cell: -1, died: null, income: 0, ring: 0 };
let baby: (P & { saints: number; nb: Map<number, { pid: number; starving: boolean }>; starved: number; old: number; ring: number }) | null = null;
let firstForgiver = -1, maxPid = 0;
const lives = new Map<number, { cell: number; kids: number }>(); // mutant thieves after 650
const village = { born: 0 }; // saints born in the years after the 460 drop
let oldestAtGregs = -1;
const { w, summary } = await runVariant('STORY', 'main', 1, {}, { onYear: (w) => {
  const y = w.year - 1;
  // Greg: whoever the god placed in year 60
  if (y === 59) oldestAtGregs = w.rec.oldest!.cell;
  if (y === 60) { const d = w.dynasties.find((d) => d.cause === 'Greg')!; greg = { ...greg, pid: d.founderPid, cell: d.founderCell }; }
  if (greg.pid && greg.died === null) {
    if (w.pid[greg.cell] === greg.pid && w.strat[greg.cell]) {
      greg.income = Math.max(greg.income, w.income[greg.cell]);
      greg.ring = range(0, 7).filter((d) => { const m = w.nb[greg.cell * 8 + d]; return m >= 0 && w.strat[m] && w.dyn[m] === w.dyn[greg.cell]; }).length;
    } else greg.died = y;
  }
  for (const c of w.landCells) {
    if (!w.strat[c] || w.born[c] !== y || w.bornAs[c] === 0 || w.pid[c] <= maxPid) continue;
    if (w.strat[c] === FORGIVER && firstForgiver < 0) firstForgiver = y;
    if (w.strat[c] === THIEF && w.bornAs[c] === 2 && y >= 650 && y < 1000) lives.set(w.pid[c], { cell: c, kids: 0 });
    if (w.strat[c] === SAINT && y >= 460 && y < 465) village.born++;
    if (w.strat[c] === THIEF && y > 1000 && !baby) baby = { pid: w.pid[c], cell: c, died: null, saints: range(0, 7).filter((d) => { const m = w.nb[c * 8 + d]; return m >= 0 && w.strat[m] === SAINT; }).length, nb: new Map(), starved: 0, old: 0, ring: 0 };
  }
  maxPid = w.nextPid - 1;
  for (const [pid, l] of lives) if (w.pid[l.cell] === pid && w.strat[l.cell]) l.kids = Math.max(l.kids, w.kids[l.cell]);
  if (baby && baby.died === null) {
    const b = baby;
    const here = w.pid[b.cell] === b.pid && w.strat[b.cell] === THIEF;
    if (!here) b.died = y;
    b.ring = here ? range(0, 7).filter((d) => { const m = w.nb[b.cell * 8 + d]; return m >= 0 && w.strat[m] && w.dyn[m] === w.dyn[b.cell]; }).length : b.ring;
    for (let d = 0; here && d < 8; d++) {
      const m = w.nb[b.cell * 8 + d];
      if (m < 0) continue;
      const p = b.nb.get(m);
      if (p && (w.pid[m] !== p.pid || !w.strat[m])) { if (p.starving) b.starved++; else b.old++; b.nb.delete(m); }
      if (w.strat[m] === SAINT) b.nb.set(m, { pid: w.pid[m], starving: w.age[m] + 1 < w.life[m] });
    }
  }
} }, STATES);

const H = w.hist, c = (y: number, s: number) => H[y].count[s];
const people = (summary.people as Record<string, Row>)['Greg is born a thief'];
const rich = w.rec.richest!, gone = (s: number, from: number) => H.findIndex((h, y) => y >= from && h.count[s] === 0);
const avg = (ys: number[], f: (y: number) => number) => sum(ys.map(f)) / ys.length;

console.log('PARADISE');
line('3:14', 'Year ten, six hundred families', n(H[10].pop), Math.round(H[10].pop / 100) === 6);
line('3:16', 'Year twenty, nearly two thousand', n(H[20].pop), H[20].pop > 1900 && H[20].pop < 2000);
line('3:18', 'Year fifty, every bit of land has a house on it', `${n(H[50].pop)} families on ${n(w.landCells.length)} plots`, H[50].pop === w.landCells.length);
line('3:22', 'Nine homes out of ten turn into towers', `${(100 * H[59].tiers[3] / H[59].pop).toFixed(1)}% in year 59`, H[59].tiers[3] / H[59].pop >= 0.9);
line('3:33', 'Nobody starves', `${sum(range(0, 59).map((y) => H[y].hunger))} starved in years 0-59`, sum(range(0, 59).map((y) => H[y].hunger)) === 0);

console.log('\nGREG');
line('4:09', 'Born into the house of the oldest man ever', `record age ${w.rec.oldest!.age}, same plot: ${oldestAtGregs === greg.cell}`, oldestAtGregs === greg.cell && w.rec.oldest!.cell === greg.cell);
line('4:32', '240 loaves a year', `${greg.income}`, greg.income === 240);
line('4:36', 'By year 70 the richest person in a thousand years', `${rich.wealth} loaves in year ${rich.year}, is Greg: ${rich.pid === greg.pid}`, rich.pid === greg.pid && rich.year <= 70);
line('5:17', 'Greg has thirteen loaves', `${people.wealth}`, people.wealth === 13);
line('5:20', 'Year 84, Greg starved to death', `year ${greg.died}, ${people.cause}`, greg.died === 84 && people.cause === 'hunger');
line('5:24', 'Surrounded by his own kids', `${greg.ring} of 8 neighbours are his family`, greg.ring === 8, `he had ${people.kids} children himself; the others are later generations`);

console.log('\nTHE FALL');
const take = H.findIndex((h) => h.count[THIEF] > h.count[SAINT]);
line('6:12', 'Year 232, more Thieves than Saints', `${n(c(232, THIEF))} vs ${n(c(232, SAINT))} in 232`, c(232, THIEF) > c(232, SAINT), take === 232 ? '' : `the first such year is ${take} (${n(c(take, THIEF))} vs ${n(c(take, SAINT))})`);
line('6:16', 'Year 327, the last Saint of paradise dies', `year ${gone(SAINT, 60)}`, gone(SAINT, 60) === 327);
line('6:30', 'Thieves, nearly three thousand', n(c(327, THIEF)), c(327, THIEF) > 2850 && c(327, THIEF) < 3000);

console.log('\nSELFISH ISLAND (years 330-429)');
const sel = range(330, 429);
line('6:58', 'Population nearly three thousand', n(Math.round(avg(sel, (y) => H[y].pop))), avg(sel, (y) => H[y].pop) > 2850);
line('7:00', 'Houses, zero', `${Math.max(...sel.map((y) => H[y].pop - H[y].tiers[0]))}`, sel.every((y) => H[y].pop === H[y].tiers[0]));
line('7:02', 'About four hundred families starve every year', `${Math.round(avg(sel, (y) => H[y].hunger))} a year`, Math.abs(avg(sel, (y) => H[y].hunger) - 400) < 30);
line('7:05', 'Nearly half the land is empty', `${(100 - 100 * avg(sel, (y) => H[y].pop) / w.landCells.length).toFixed(0)}%`, avg(sel, (y) => H[y].pop) / w.landCells.length < 0.6);
line('7:10', 'The richest family has twenty loaves', `${Math.max(...sel.map((y) => H[y].richest))}`, Math.max(...sel.map((y) => H[y].richest)) === 20);

console.log('\nTHE RESCUES');
line('7:33', 'Year 430, one Saint: didn\'t last a year', `${c(430, SAINT)} alive at the end of 430`, c(430, SAINT) === 0);
line('7:44', 'Year 445, ten Saints: all dead within the year', `${c(445, SAINT)} alive at the end of 445`, c(445, SAINT) === 0);
const vEnd = gone(SAINT, 460);
line('7:53', 'Year 460, ten side by side: two kids, twelve funerals', `${village.born} kids, ${10 + village.born} funerals, all dead in ${vEnd}`, village.born === 2, `there were ${c(460, SAINT)} of them at the end of the first year (10 plus two), which is where "two" and "twelve" come from`);
line('9:12', 'About three thousand Thieves against thirteen', `${n(c(489, THIEF))} in 489`, Math.abs(c(489, THIEF) - 3000) < 150);
const lastThief = gone(THIEF, 490), line0 = w.dynasties.find((d) => d.cause === 'Greg')!;
line('9:51', 'Year 629, the last Thief dies', `year ${lastThief}`, lastThief === 629);
line('9:57', '569 years and 141 thousand Gregs', `${line0.ended - line0.founded} years, ${n(line0.members)} family members`, line0.ended - line0.founded === 569 && Math.floor(line0.members / 1000) === 141);
const big = H[629].tiers[2] + H[629].tiers[3];
line('10:01', 'Every home is a tower or a town house again', `${n(big)} of ${n(H[629].pop)} (${(100 * big / H[629].pop).toFixed(0)}%)`, big === H[629].pop, `the other ${H[629].pop - big} are ordinary houses; there are no huts left`);

console.log('\nTHE AGE OF MISTAKES');
const w650 = Math.max(...range(600, 650).map((y) => H[y].total)), low = Math.min(...range(650, 720).map((y) => H[y].total));
line('11:07', 'Within seventy years the island loses 60% of its wealth', `${(100 - 100 * low / w650).toFixed(0)}%`, Math.abs(1 - low / w650 - 0.6) < 0.015);
line('11:12', 'Never more than one Thief alive at a time', `most at once in 650-720: ${Math.max(...range(650, 720).map((y) => c(y, THIEF)))}`, Math.max(...range(650, 720).map((y) => c(y, THIEF))) === 1);
line('11:15', 'Not one of them ever had a kid', `${lives.size} Thieves born 650-999, ${sum([...lives.values()].map((l) => l.kids))} kids`, sum([...lives.values()].map((l) => l.kids)) === 0);
const f = w.rec.longestFeud!;
line('11:52', 'Two Mirrors feud for seventy five years', `${f.years} years (${f.from}-${f.to}), ${NAMES[f.strat]} and ${NAMES[f.otherStrat as number]}`, f.years === 75 && f.strat === MIRROR && f.otherStrat === MIRROR);
let pairs = 0; for (const a of w.landCells) for (let d = 0; d < 4; d++) if (w.nb[a * 8 + d] >= 0) pairs++;
line('12:10', 'Year 698, 72% of all neighbours are in a feud', `${n(H[698].feuds)} of ${n(pairs)} pairs = ${(100 * H[698].feuds / pairs).toFixed(1)}%`, Math.round(100 * H[698].feuds / pairs) === 72);

console.log('\nTHE FORGIVERS');
line('12:30', 'Year 669, the first Forgiver is born', `year ${firstForgiver}`, firstForgiver === 669);
line('13:07', 'Year 700, four Forgiver families', `${c(700, FORGIVER)}`, c(700, FORGIVER) === 4);
line('13:11', 'Year 800, a hundred and seventy six', `${c(800, FORGIVER)}`, c(800, FORGIVER) === 176);
line('13:13', 'Year 900, a thousand', n(c(900, FORGIVER)), Math.round(c(900, FORGIVER) / 100) === 10);
const lead = H.findIndex((h, y) => y > 669 && h.count[FORGIVER] > h.count[MIRROR]);
line('13:25', 'Year 989, the Forgivers take the lead', `year ${lead}`, lead === 989);
const E = H[999].count; // years 0-999 are the thousand years
line('13:37', 'Forgivers first, Mirrors a close second', `${n(E[FORGIVER])} and ${n(E[MIRROR])}`, E[FORGIVER] > E[MIRROR] && E[MIRROR] > E[SAINT]);
line('13:40', 'About three hundred Saints, seven Grudgers, zero Thieves', `${E[SAINT]}, ${E[GRUDGER]}, ${E[THIEF]}`, Math.round(E[SAINT] / 100) === 3 && E[GRUDGER] === 7 && E[THIEF] === 0);

console.log('\nGREG TWO');
const b = baby! as NonNullable<typeof baby>;
const bornAt = H.findIndex((h, y) => y > 1000 && h.count[THIEF] > 0);
line('15:37', 'Year 1020, a baby is born next to seven Saints', `year ${bornAt}, ${b.saints} Saint neighbours`, bornAt === 1020 && b.saints === 7);
line('16:07', 'Six of his seven Saint neighbours starved', `${b.starved} starved, ${b.old} died of old age`, b.starved === 6 && b.old === 1);
line('16:11', 'He starved in year 1039, surrounded by his own kids', `year ${b.died}, ${b.ring} of 7 land neighbours are his family`, b.died === 1039 && b.ring === 7);

// ---------- the replays ----------
if (process.argv.includes('--full')) {
  const cores = Math.max(1, Math.min(10, os.availableParallelism() - 1));
  console.log(`\nReplaying on ${cores} processes (this takes a few minutes) ...\n`);
  const tasks: { kind: string; from: number; to: number }[] = [{ kind: 'long', from: 1, to: 1 }];
  for (const kind of ['fair', 'mirror', 'end', 'greg', 'feud']) for (let s = 1; s <= 100; s += 10) tasks.push({ kind, from: s, to: s + 9 });
  const out: Record<string, Row[]> = { greg: [], end: [], fair: [], mirror: [], feud: [], long: [] };
  const run = (t: (typeof tasks)[number]) => new Promise<void>((res, rej) => {
    const p = spawn(process.execPath, [import.meta.filename, `--job=${t.kind}:${t.from}-${t.to}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let buf = ''; p.stdout.on('data', (d) => (buf += d));
    p.on('error', rej);
    p.on('close', (code) => { if (code) return rej(new Error(`${t.kind} ${t.from}-${t.to} failed`)); (JSON.parse(buf) as Row[]).forEach((r, i) => (out[t.kind][t.from - 1 + i] = r)); res(); });
  });
  await Promise.all(range(1, cores).map(async () => { for (let t = tasks.shift(); t; t = tasks.shift()) await run(t); }));
  const tally = (rows: Row[]) => NAMES.slice(1, NS).map((k) => rows.filter((r) => r.leader === k).length); // saint thief mirror grudger forgiver
  console.log('THE 100 REPLAYS');
  const g84 = out.greg.filter((r) => r.died === 84 && r.cause === 'hunger').length, fell = out.greg.filter((r) => r.lastSaint !== null).length;
  line('5:31', 'Greg starves in year 84 in every single one', `${g84} of ${out.greg.length}`, g84 === 100);
  line('6:39', 'Paradise fell in all one hundred', `${fell} of ${out.greg.length}`, fell === 100);
  const won = out.mirror.filter((r) => r.won).length, lost = out.mirror.filter((r) => !r.won);
  const y1 = lost.filter((r) => r.died === 0).length;
  line('10:11', 'One Mirror alone saves the island one time in five', `${won} of ${out.mirror.length}`, won === 20);
  line('10:14', 'The other four times he\'s dead in his first year', `${y1} of ${lost.length} lost runs`, y1 === lost.length, `his whole family is gone within ${Math.max(...lost.map((r) => (r.familyGone as number) - 300 + 1))} years in every lost run`);
  const [eS, eT, eM, eG, eF] = tally(out.end);
  line('13:54', 'From year 650: Evil zero, Mirrors 60, Forgivers 32, Saints 8', `Thieves ${eT}, Grudgers ${eG}, Mirrors ${eM}, Forgivers ${eF}, Saints ${eS}`, eT === 0 && eG === 0 && eM === 60 && eF === 32 && eS === 8);
  line('14:12', 'All five from day one: Forgivers won 100 out of 100', `${tally(out.fair)[4]} of ${out.fair.length}`, tally(out.fair)[4] === 100);
  const fd = median(out.feud.map((r) => r.years as number));
  line('13:18', 'The longest feud between two Forgivers, about 16 years', `median of 100 all-Forgiver islands: ${fd}`, Math.abs(fd - 16) <= 1, 'this one comes from a side test with 3% mistakes, not from the main island');
  const L = out.long[0];
  console.log('\nYEAR 100,000');
  line('14:24', 'Saints went extinct 34 times and kept coming back', `${L.saintsGone} times`, L.saintsGone === 34);
  line('15:22', 'The Thieves never took over again', `most alive in any year: ${L.maxThieves}; years they led: ${L.thiefLed}`, L.thiefLed === 0);
  line('15:25', 'But they never died out either', `${L.noThiefYears} Thief-free years, all before Greg Two`, (L.noThiefYears as number) <= 20);
}
console.log(`\n${ok} ok, ${slips} slips, ${((Date.now() - t0) / 1000).toFixed(0)} s${process.argv.includes('--full') ? '' : '   (add --full for the 100-run replays and year 100,000)'}`);
