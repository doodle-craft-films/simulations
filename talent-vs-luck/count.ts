// count.ts - "who wins more often?" for any two people, without running all 12.6 million lives: random lives from every
// ordinary street, in groups of four that share their first 18 winds (a group costs about as much as one life). The page's
// workers (count-worker.ts) and Node (test-count.ts) both run this file.
// Checked against the video's full runs (test-count.ts): Maya vs the Lucky One on the video's planet, 2,759 groups -> 23.99%
// (every life: 23.92%), give or take 0.76 points. The page stops at give or take 0.35 points, or at 4,000 groups (16,000 lives).
import { GU, better, makePlanet, runPrefix, start } from './duel.ts';
import type { Planet, State, World } from './duel.ts';
import type { Side } from './match.ts';

export const CPRE = GU - 2, LIVES_PER_GROUP = 1 << (GU - CPRE);
export const MIN_GROUPS = 400, MAX_GROUPS = 4000, SE_STOP = 0.0035, PER_JOB = 25;

type One = { P: Planet; s0: State; pool?: State[]; p: number };
export type Counter = { rot: number; a: One; b: One | null };
const one = (w: World, s: Side, rot: number): One => { const P = makePlanet(w, s.builds, rot); return { P, s0: start(P), p: P.builds[s.c].person }; };
/** the planet(s) of a duel in one street (rotation); b = null when both live on the same planet */
export function counter(w: World, a: Side, b: Side, rot: number): Counter {
  const A = one(w, a, rot);
  return { rot, a: A, b: a.builds.join() === b.builds.join() ? { ...A, p: A.P.builds[b.c].person } : one(w, b, rot) };
}
/** the streets a duel needs: all 12, or only one when nobody lives in an ordinary house (both in house 140) */
export const streetsOf = (a: Side, b: Side) => ([...a.builds, ...b.builds].every((t) => t.includes('@')) ? [0] : Array.from({ length: 12 }, (_, i) => i));

/** a group's first 18 winds: a fixed scramble of (street, group number), so the same pair always gets the same count */
export const groupWinds = (rot: number, j: number) => {
  let x = (Math.imul(rot + 1, 0x9e3779b1) ^ Math.imul(j + 1, 0x85ebca6b)) >>> 0;
  x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16;
  return (x >>> 0) & ((1 << CPRE) - 1);
};

/** what some groups found: lives, A ends richer, B ends richer, and B's share per group (sum, sum of squares) for the error */
export type Tally = { rot: number; groups: number; n: number; aw: number; bw: number; s: number; sq: number };
export const emptyTally = (rot: number): Tally => ({ rot, groups: 0, n: 0, aw: 0, bw: 0, s: 0, sq: 0 });

/** groups from .. from + count - 1 of one street */
export function countJob(k: Counter, from: number, count: number): Tally {
  const t = emptyTally(k.rot), ma = new Float64Array(LIVES_PER_GROUP), aa = new Float64Array(LIVES_PER_GROUP);
  for (let j = from; j < from + count; j++) {
    const pre = groupWinds(k.rot, j), base = pre * LIVES_PER_GROUP;
    let n = 0, bw = 0, aw = 0;
    if (!k.b || k.b.P === k.a.P) {
      const pb = k.b ? k.b.p : k.a.p;
      k.a.pool = runPrefix(k.a.P, k.a.s0, pre, CPRE, (s) => { n++; if (better(s, pb, k.a.p)) bw++; else if (better(s, k.a.p, pb)) aw++; }, k.a.pool);
    } else {
      const B = k.b;
      k.a.pool = runPrefix(k.a.P, k.a.s0, pre, CPRE, (s, id) => { ma[id - base] = s.m[k.a.p]; aa[id - base] = s.area[k.a.p]; }, k.a.pool);
      B.pool = runPrefix(B.P, B.s0, pre, CPRE, (s, id) => {
        const i = id - base, m = s.m[B.p], ar = s.area[B.p];
        n++;
        if (m > ma[i] || (m === ma[i] && ar > aa[i])) bw++; else if (ma[i] > m || (m === ma[i] && aa[i] > ar)) aw++;
      }, B.pool);
    }
    t.groups++; t.n += n; t.aw += aw; t.bw += bw; const f = bw / n; t.s += f; t.sq += f * f;
  }
  return t;
}
export const add = (x: Tally, y: Tally) => { x.groups += y.groups; x.n += y.n; x.aw += y.aw; x.bw += y.bw; x.s += y.s; x.sq += y.sq; };

/** the estimate over the streets counted so far: every street weighs the same (as in the video's numbers) */
export function estimate(per: Tally[]) {
  const got = per.filter((t) => t.groups > 1);
  if (!got.length) return null;
  let a = 0, b = 0, v = 0, groups = 0, n = 0;
  for (const t of got) {
    a += t.aw / t.n; b += t.bw / t.n; groups += t.groups; n += t.n;
    const m = t.s / t.groups; v += Math.max(0, (t.sq / t.groups - m * m) * t.groups / (t.groups - 1)) / t.groups;
  }
  const R = got.length;
  return { a: a / R, b: b / R, se: Math.sqrt(v) / R, groups, n };
}
