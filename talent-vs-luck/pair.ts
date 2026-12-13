// pair.ts - a challenger on the lucky street against an opponent who lives there too: two planets, the same winds, compared future
// by future (duel.c can't put two builds in house 140). Node worker threads, at most 4.
//   node talent-vs-luck/pair.ts <X@140,...> [OPP=R@140] [TAIL=P,G,S,H,R,HS,HG,PH,PHS,PHG] [ROTS=0-11] [SAMPLE=1]
// Each X runs as "X,<TAIL>" and the opponent as "OPP,<TAIL>" (the video's company B by default), ROT applied to both.
// SAMPLE=16 picks duel.c's cluster sample of jobs ((t ^ t >> 4) & 15 == 0). -> results/pairs.json (added to, keyed by run)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { HB, JOBS, median } from './jobs.ts';
import type { JobResult } from './jobs.ts';

const [list, ...rest] = process.argv.slice(2);
if (!list) { console.log('usage: node talent-vs-luck/pair.ts <X@140,...> [OPP=R@140] [TAIL=...] [ROTS=0-11] [SAMPLE=1]'); process.exit(1); }
const opt = Object.fromEntries(rest.map((a) => a.split('=')));
const OPP = opt.OPP ?? 'R@140', TAIL = (opt.TAIL ?? 'P,G,S,H,R,HS,HG,PH,PHS,PHG').split(','), SAMP = Number(opt.SAMPLE ?? 1);
const [r0, r1] = (opt.ROTS ?? '0-11').split('-').map(Number), rots = Array.from({ length: (r1 ?? r0) - r0 + 1 }, (_, i) => r0 + i);
const THREADS = Math.min(4, Number(process.env.THREADS ?? 4), os.availableParallelism());
const jobs = Array.from({ length: JOBS }, (_, t) => t).filter((t) => SAMP <= 1 || ((t ^ (t >> 4)) & (SAMP - 1)) === 0);
const OUT = path.join(import.meta.dirname, 'results', 'pairs.json');
const out = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};

async function run(x: string, rot: number) {
  const a = { builds: [OPP, ...TAIL].join(','), c: 0 }, b = { builds: [x, ...TAIL].join(','), c: 0 };
  const tot = { n: 0, wins: 0, hist: new Array(2 * HB).fill(0) };
  let next = 0, done = 0;
  await new Promise<void>((resolve, reject) => {
    for (let w = 0; w < THREADS; w++) {
      const wk = new Worker(new URL('./full-worker.ts', import.meta.url), { workerData: { a, b, rot } });
      const give = () => { if (next < jobs.length) wk.postMessage(jobs[next++]); else wk.terminate(); };
      wk.on('message', (r: JobResult) => { tot.n += r.n; tot.wins += r.beat[1]; r.hist.forEach((v, i) => (tot.hist[i] += v)); if (++done === jobs.length) resolve(); give(); });
      wk.on('error', reject);
      give();
    }
  });
  return tot;
}
for (const x of list.split(',')) {
  const key = `${x} vs ${OPP} | ${TAIL.join(',')} | sample ${SAMP}`;
  out[key] ??= {};
  let n = 0, wins = 0; const hist = new Array(2 * HB).fill(0);
  for (const rot of rots) {
    const r = out[key][rot] ?? (out[key][rot] = await run(x, rot));
    fs.writeFileSync(OUT, JSON.stringify(out));
    n += r.n; wins += r.wins; r.hist.forEach((v: number, i: number) => (hist[i] += v));
  }
  console.log(`${x.padEnd(9)} beats ${OPP}: ${(100 * wins / n).toFixed(2)}% of ${n} | medians: ${OPP} $${median(hist, 0, n).toFixed(0)}, ${x} $${median(hist, 1, n).toFixed(0)} (rotations ${rots.join(',')})`);
}
