// test-web.ts - the page's planet must be the video's planet.   node talent-vs-luck/test-web.ts [--quick]
// 1. Builds duel.c (the video's simulation, copied here unchanged) and replays futures in both: after every gust, every build's
//    money (all 17 digits), golds, storms and house, and the richest person on the planet, must be equal. Bit for bit.
// 2. Runs part of the full run in both (duel.c's SAMPLE=64: 4 of the 256 jobs, 16,384 futures) and compares the counts.
// 3. Checks the full runs in results/ (made by full.ts with this same code) against the numbers the video quotes.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GU, gust, makePlanet, parseWorld, richest, start, winds } from './duel.ts';
import { JOBS, pair, pairJob, prefixJob, runner } from './jobs.ts';
import { FILM } from './film.ts';

const HERE = import.meta.dirname, WORLD = path.join(HERE, 'web', 'world19.bin'), quick = process.argv.includes('--quick');
const world = parseWorld(fs.readFileSync(WORLD));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tvl-')), exe = path.join(tmp, 'duel');
execFileSync('clang', ['-O3', '-march=native', '-ffp-contract=off', path.join(HERE, 'duel.c'), '-o', exe]);
const duel = (env: Record<string, string>, args: string[]) => execFileSync(exe, args, { env: { ...process.env, WORLD, THREADS: process.env.THREADS ?? '2', ...env }, maxBuffer: 1 << 26 }).toString();

// ---------- 1. one future, gust by gust
let rnd = 12345;
const rand = () => { rnd = (Math.imul(rnd, 1103515245) + 12345) >>> 0; return rnd >>> 12; };
const companies: [string, number[]][] = [
  ['L@140,O,OM,P,PM,G,S,H,R', [843023, 12676, 699733]],          // final_A (the Lucky One)
  ['L@140,P,G,S,H', [695038, 695039, 488108, 294768]],           // final_F (Maya's duel, the Gambler's life)
  ['R,O,P,G,S,H', [58510]],                                      // final_E (the Rich Kid)
  ['R@140,P,G,S,H,R,HS,HG,PH,PHS,PHG', [703827]],                // final_B (the Lucky Rich Kid)
  ['R@140,PR,PRH,PRHG,P,PM,PHGM', [313191]],                      // final_C
  ['R,P@140', [359078]],                                         // final_D (the swap)
  ['L@140,PHGM', []], ['R@140,GS,HM,PRSM', []], ['L@140,O', []],  // page-style duels the video never ran
  ['PG@140,P,G,S,H,R,HS,HG,PH,PHS,PHG', []], ['RG@140,P,G,S,H,R,HS,HG,PH,PHS,PHG', []],   // the lucky street (the opponent's slot, LEAD 2026-12-13)
];
let lives = 0;
for (const [builds, picked] of companies) {
  const futures = [...picked, ...Array.from({ length: quick ? 2 : 6 }, () => rand() % (1 << GU))];
  for (const [j, f] of futures.entries()) {
    const rot = j % 12, bits = winds(f).join(''), P = makePlanet(world, builds, rot), s = start(P);
    const rows = duel({ BUILDS: builds, ROT: String(rot), PREC: '1' }, ['20', '-', bits]).trim().split('\n').slice(1);
    assert.equal(rows.length, GU);
    for (let k = 0; k < GU; k++) {
      gust(P, s, k, (f >> (GU - 1 - k)) & 1);
      const cols = rows[k].split(' | ').slice(1).map((c) => c.trim().split(' ').map(Number)), r = richest(s);
      P.builds.forEach((b, c) => {
        const [m, g, st, h] = cols[c], where = `${builds} rot ${rot} future ${f} year ${2 * k + 2} ${b.name}`;
        if (m !== s.m[b.person]) assert.fail(`${where}: money ${s.m[b.person]} here, ${m} in duel.c`);
        assert.deepEqual([s.gc[c], s.sc[c], s.mh[c]], [g, st, h], `${where}: golds, storms, house`);
      });
      assert.deepEqual([r, s.m[r]], cols[P.builds.length], `${builds} future ${f} year ${2 * k + 2}: the richest`);
    }
    lives++;
  }
  console.log(`ok  ${builds}: ${futures.length} futures, every gust equal to duel.c (money to the last bit, golds, storms, houses, the richest)`);
}

// ---------- 2. part of the full run: the same counts as duel.c's leaf()
const sampled = (t: number) => ((t ^ (t >> 4)) & 63) === 0;   // duel.c's SAMPLE=64
for (const [builds, rot, any] of (quick ? [['L@140,O,OM,P,PM,G,S,H,R', 0, '3,5,6,7']] : [['L@140,O,OM,P,PM,G,S,H,R', 0, '3,5,6,7'], ['R@140,PR,PRH,PRHG,P,PM,PHGM', 5, ''], ['L@140,PHGM,GS', 7, '']]) as [string, number, string][]) {
  const env: Record<string, string> = { BUILDS: builds, ROT: String(rot), SAMPLE: '64' };
  if (any) env.ANY = any;
  const c = duel(env, ['20']).split('\n'), B = c.filter((l) => l.startsWith('B ')).map((l) => l.split(' ')), [, ca, cl] = c.find((l) => l.startsWith('ANY'))!.split(' ').map(Number);
  const anyMask = any.split(',').filter(Boolean).reduce((m, x) => m | (1 << Number(x)), 0), r = runner(world, builds, rot, anyMask);
  let n = 0, a = 0, al = 0; const beat = new Array(B.length).fill(0);
  for (let t = 0; t < JOBS; t++) if (sampled(t)) { const j = prefixJob(r, t); n += j.n; a += j.any; al += j.all; j.beat.forEach((v, i) => (beat[i] += v)); }
  assert.equal(n, Number(c.find((l) => l.startsWith('T '))!.split(' ')[1]));
  B.forEach((b, i) => assert.equal(beat[i], Number(b[2]), `${builds} rot ${rot}: ${b[1]} beats`));
  assert.deepEqual([a, al], [ca, cl], `${builds}: at least one / all`);
  console.log(`ok  ${builds} rot ${rot}, ${n} futures: beats ${beat.slice(1).join(' ')}, at least one ${a}, all ${al}: equal to duel.c`);
}


// ---------- 2b. both on the lucky street: two planets over the same winds, compared future by future (what LEAD did with OUTF)
{
  const tail = 'P,G,S,H,R,HS,HG,PH,PHS,PHG', x = 'PG@140', rot = 0, out = path.join(tmp, 'rec');
  const rec = (b: string) => { duel({ BUILDS: `${b},${tail}`, ROT: String(rot), SAMPLE: '64', OUTF: out }, ['20']); return new Float32Array(fs.readFileSync(out).buffer.slice(0)); };
  const NB = tail.split(',').length + 1, rx = rec(x), rr = rec('R@140');
  const p = pair(world, { builds: `R@140,${tail}`, c: 0 }, { builds: `${x},${tail}`, c: 0 }, rot);
  let n = 0, js = 0, c = 0;
  for (let t = 0; t < JOBS; t++) if (sampled(t)) {
    const j = pairJob(p, t); n += j.n; js += j.beat[1];
    for (let i = 0; i < 4096; i++) { const id = t * 4096 + i; if (rx[id * NB * 2] > rr[id * NB * 2]) c++; }
  }
  assert.equal(js, c, `${x} vs R@140: ${js} here, ${c} from duel.c's two runs (OUTF)`);
  console.log(`ok  ${x} vs R@140 (two planets, the same winds), ${n} futures: wins ${js}, equal to comparing duel.c's two runs future by future`);
}

// ---------- 3. the full runs against the video's numbers
const R = path.join(HERE, 'results');
let checked = 0;
for (const f of FILM) {
  const file = path.join(R, `${f.company}.json`);
  if (!fs.existsSync(file)) continue;
  const res = JSON.parse(fs.readFileSync(file, 'utf8')) as { builds: string; rotations: { n: number; beat: number[]; any: number }[] };
  if (res.rotations.length < 12) { console.log(`..  ${f.company}: only ${res.rotations.length} of 12 rotations so far`); continue; }
  const T = res.rotations.reduce((s, r) => s + r.n, 0), c = res.builds.split(',').indexOf(f.build);
  const won = f.build === 'ANY' ? res.rotations.reduce((s, r) => s + r.any, 0) : res.rotations.reduce((s, r) => s + r.beat[c], 0);
  assert.equal(T, 12 * (1 << GU));
  assert.equal((100 * won / T).toFixed(2), f.quoted.toFixed(2), `${f.key}: ${won} of ${T}`);
  checked++;
}
console.log(`ok  ${checked} of ${FILM.length} quoted numbers checked against full runs (results/*.json): all equal to 2 decimals`);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`ok  ${lives} lives replayed`);
