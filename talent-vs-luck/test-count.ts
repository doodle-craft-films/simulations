// test-count.ts - the page's "who wins more often?" (count.ts) against the video's full runs (every life, film.ts), for pairs
// the video counted, on the video's planets. The page shows the video's own number for these pairs; this checks that the
// sampler it uses for every other pair lands on the truth.   node talent-vs-luck/test-count.ts   (about a minute, one thread)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseWorld } from './duel.ts';
import { MAX_GROUPS, MIN_GROUPS, PER_JOB, SE_STOP, add, countJob, counter, emptyTally, estimate, streetsOf } from './count.ts';
import { CAST, setup } from './match.ts';

const world = parseWorld(fs.readFileSync(path.join(import.meta.dirname, 'web', 'world19.bin')));
const who = (n: string) => CAST.find((c) => c.name === n)!.p;
for (const [A, B] of [['The Lucky One', 'Maya'], ['The Lucky Rich Kid', 'The Rich Kid'], ['The Lucky One', 'The Gambler']]) {
  const s = setup(who(A), who(B)), rots = streetsOf(s.a, s.b), per = rots.map(emptyTally), ks = rots.map((r) => counter(world, s.a, s.b, r));
  assert.ok(s.video, `${A} vs ${B} is a pair from the video`);
  const t0 = performance.now(); let e = null;
  for (let j = 0; ; j += PER_JOB) {
    for (const [i, k] of ks.entries()) add(per[i], countJob(k, j, PER_JOB));
    e = estimate(per)!;
    if ((e.groups >= MIN_GROUPS && e.se <= SE_STOP) || e.groups >= MAX_GROUPS) break;
  }
  const got = 100 * e.b, want = s.video!.pct, se = 100 * e.se;
  console.log(`${Math.abs(got - want) <= 3 * se + 0.3 ? 'ok ' : 'BAD'} ${B} vs ${A}: ${got.toFixed(2)}% from ${e.n} lives (give or take ${se.toFixed(2)}), every life ${want.toFixed(2)}%  ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  assert.ok(Math.abs(got - want) <= 3 * se + 0.3, `${B} vs ${A}: the count is off`);
}
