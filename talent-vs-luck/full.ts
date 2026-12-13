// full.ts - every one of the 1,048,576 futures, in every house rotation, on Node's worker threads (at most 4: the Mac overheats).
//   node talent-vs-luck/full.ts <name> <BUILDS> [ANY=1,2,3] [ROTS=0-11] [MASKS=0]
// -> talent-vs-luck/results/<name>.json (per rotation: futures, beats per build, "at least one" / "all", money histograms),
//    and with MASKS=r the beat masks of rotation r (uint16 per future) in results/<name>.r<r>.masks (not committed).
// Same counts as duel.c + duelrun.py (rough/talent-vs-luck/planet): run duelrun.py's companies to get the film's numbers.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { HB, JOBS, PER, median } from './jobs.ts';
import type { JobResult } from './jobs.ts';

const [name, builds, ...rest] = process.argv.slice(2);
if (!name || !builds) { console.log('usage: node talent-vs-luck/full.ts <name> <BUILDS> [ANY=1,2,3] [ROTS=0-11] [MASKS=0]'); process.exit(1); }
const opt = Object.fromEntries(rest.map((a) => a.split('=')));
const anyMask = (opt.ANY ?? '').split(',').filter(Boolean).reduce((m: number, c: string) => m | (1 << Number(c)), 0);
const [r0, r1] = (opt.ROTS ?? '0-11').split('-').map(Number), rots = Array.from({ length: (r1 ?? r0) - r0 + 1 }, (_, i) => r0 + i);
const THREADS = Math.min(4, Number(process.env.THREADS ?? 4), os.availableParallelism());
const DIR = path.join(import.meta.dirname, 'results'), OUT = path.join(DIR, `${name}.json`);
fs.mkdirSync(DIR, { recursive: true });
const names = builds.split(','), NB = names.length;
const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null;
const out = prev?.builds === builds && prev.any === (opt.ANY ?? '') ? prev : { builds, any: opt.ANY ?? '', rotations: [] as unknown[] };

async function rotation(rot: number) {
  const masks = Number(opt.MASKS) === rot ? new Uint16Array(JOBS * PER) : null;
  const tot = { rot, n: 0, beat: new Array(NB).fill(0), any: 0, all: 0, hist: new Array(NB * HB).fill(0) };
  let next = 0, done = 0;
  const t0 = Date.now();
  await new Promise<void>((resolve, reject) => {
    for (let w = 0; w < THREADS; w++) {
      const wk = new Worker(new URL('./full-worker.ts', import.meta.url), { workerData: { builds, rot, anyMask } });
      const give = () => { if (next < JOBS) wk.postMessage(next++); else wk.terminate(); };
      wk.on('message', (r: JobResult) => {
        tot.n += r.n; tot.any += r.any; tot.all += r.all;
        r.beat.forEach((v, c) => (tot.beat[c] += v)); r.hist.forEach((v, i) => (tot.hist[i] += v));
        if (masks) masks.set(r.masks, r.t * PER);
        done++;
        if (done % 32 === 0) process.stderr.write(`  rot ${rot}: ${done}/${JOBS} jobs, ${((Date.now() - t0) / 1000).toFixed(0)} s\n`);
        if (done === JOBS) resolve();
        give();
      });
      wk.on('error', reject);
      give();
    }
  });
  if (masks) fs.writeFileSync(path.join(DIR, `${name}.r${rot}.masks`), Buffer.from(masks.buffer));
  console.log(`rot ${rot}: ${((Date.now() - t0) / 1000).toFixed(0)} s | ` + names.map((b, c) => `${b} ${(100 * tot.beat[c] / tot.n).toFixed(2)}%`).join(' '));
  return tot;
}

for (const rot of rots) {
  if (out.rotations.some((r: { rot: number }) => r.rot === rot)) { console.log(`rot ${rot}: already in ${OUT}`); continue; }
  out.rotations.push(await rotation(rot));
  out.rotations.sort((a: { rot: number }, b: { rot: number }) => a.rot - b.rot);
  fs.writeFileSync(OUT, JSON.stringify(out));
}
// the table duelrun.py prints
const R = out.rotations as { n: number; beat: number[]; any: number; all: number; hist: number[] }[], T = R.reduce((s, r) => s + r.n, 0);
const hist = new Array(NB * HB).fill(0); R.forEach((r) => r.hist.forEach((v, i) => (hist[i] += v)));
console.log(`at least one challenger beats ${names[0]}: ${(100 * R.reduce((s, r) => s + r.any, 0) / T).toFixed(2)}% | every challenger beats ${names[0]}: ${(100 * R.reduce((s, r) => s + r.all, 0) / T).toFixed(2)}%`);
console.log(`${T} build-futures (${R.length} rotations)`);
names.forEach((b, c) => console.log(`${b.padEnd(6)} ${(100 * R.reduce((s, r) => s + r.beat[c], 0) / T).toFixed(2).padStart(9)}%  median ${median(hist, c, T).toFixed(0)}`));
