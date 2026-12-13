// full-worker.ts - one of full.ts's Node worker threads: the same prefixJob as the page's worker.ts.
import fs from 'node:fs';
import path from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';
import { parseWorld } from './duel.ts';
import { pair, pairJob, prefixJob, runner } from './jobs.ts';

const world = parseWorld(fs.readFileSync(path.join(import.meta.dirname, 'web', 'world19.bin')));
const p = workerData.a ? pair(world, workerData.a, workerData.b, workerData.rot) : null;   // pair.ts: two planets, the same winds
const r = p ? null : runner(world, workerData.builds, workerData.rot, workerData.anyMask);
parentPort!.on('message', (t: number) => { const res = p ? pairJob(p, t) : prefixJob(r!, t); parentPort!.postMessage(res, [res.masks.buffer, res.hist.buffer]); });
