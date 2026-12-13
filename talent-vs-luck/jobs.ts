// jobs.ts - the full run cut into 256 jobs (duel.c's job(): the first 8 gusts pick the job, then every future below it, depth
// first). Node's full runs (full.ts, full-worker.ts) call prefixJob, so they count the same way as duel.c's leaf().
import { FUTURES, MINM, beatMask, makePlanet, runPrefix, start } from './duel.ts';
import type { Planet, State, World } from './duel.ts';

export const PRE = 8, JOBS = 1 << PRE, PER = FUTURES / JOBS, HB = 400;

/** what one job found. masks[i] = future (t << 12 | i)'s beat mask (bit c: build c ends better than build 0) */
export type JobResult = { t: number; n: number; beat: number[]; any: number; all: number; hist: Uint32Array; masks: Uint16Array };

export type Runner = { P: Planet; s0: State; pool?: State[]; anyMask: number };
export function runner(world: World, builds: string | string[], rot: number, anyMask = 0): Runner {
  const P = makePlanet(world, builds, rot);
  return { P, s0: start(P), anyMask };
}

/** duel.c's leaf() for the builds: beats, "at least one" / "all of them" beat the opponent, and a money histogram (0.05 doublings) */
export function prefixJob(r: Runner, t: number): JobResult {
  const NB = r.P.builds.length, beat = new Array(NB).fill(0), hist = new Uint32Array(NB * HB), masks = new Uint16Array(PER);
  let any = 0, all = 0, n = 0;
  const people = r.P.builds.map((b) => b.person);
  r.pool = runPrefix(r.P, r.s0, t, PRE, (s, id) => {
    n++;
    const mk = beatMask(r.P, s);
    masks[id - t * PER] = mk;
    let a = 0, al = 1;
    for (let c = 1; c < NB; c++) {
      if (mk >> c & 1) beat[c]++;
      if (r.anyMask && !(r.anyMask >> c & 1)) continue;
      if (mk >> c & 1) a = 1; else al = 0;
    }
    any += a; all += al && NB > 1 ? 1 : 0;
    for (let c = 0; c < NB; c++) { let hb = Math.trunc(Math.log2(s.m[people[c]] / MINM) / 0.05); if (hb < 0) hb = 0; if (hb >= HB) hb = HB - 1; hist[c * HB + hb]++; }
  }, r.pool);
  return { t, n, beat, any, all, hist, masks };
}

/** the middle of a histogram, as duel.c prints it */
export function median(hist: ArrayLike<number>, c: number, n: number) {
  let cum = 0;
  for (let h = 0; h < HB; h++) { cum += hist[c * HB + h]; if (cum * 2 >= n) return MINM * 2 ** ((h + 0.5) * 0.05); }
  return 0;
}

/**
 * two planets over the same winds (a challenger on the lucky street against an opponent who lives there too): run the
 * opponent's planet, keep its player's money (and floors-over-time, duel.c's tie-break) per future, then the challenger's
 * planet, and compare future by future. beat = [0, challenger wins]; masks bit 1 = the challenger ends better.
 */
export type Pair = { a: Runner; b: Runner; ca: number; cb: number };
export function pair(world: World, a: { builds: string | string[]; c: number }, b: { builds: string | string[]; c: number }, rot: number): Pair {
  return { a: runner(world, a.builds, rot), b: runner(world, b.builds, rot), ca: a.c, cb: b.c };
}
export function pairJob(p: Pair, t: number): JobResult {
  const ma = new Float64Array(PER), aa = new Float64Array(PER), masks = new Uint16Array(PER), hist = new Uint32Array(2 * HB);
  const pa = p.a.P.builds[p.ca].person, pb = p.b.P.builds[p.cb].person;
  const bin = (m: number) => { let hb = Math.trunc(Math.log2(m / MINM) / 0.05); if (hb < 0) hb = 0; if (hb >= HB) hb = HB - 1; return hb; };
  p.a.pool = runPrefix(p.a.P, p.a.s0, t, PRE, (s, id) => { const i = id - t * PER; ma[i] = s.m[pa]; aa[i] = s.area[pa]; hist[bin(s.m[pa])]++; }, p.a.pool);
  let n = 0, wins = 0;
  p.b.pool = runPrefix(p.b.P, p.b.s0, t, PRE, (s, id) => {
    const i = id - t * PER, m = s.m[pb], w = m > ma[i] || (m === ma[i] && s.area[pb] > aa[i]);
    n++; if (w) { wins++; masks[i] = 2; }
    hist[HB + bin(m)]++;
  }, p.b.pool);
  return { t, n, beat: [0, wins], any: wins, all: wins, hist, masks };
}
