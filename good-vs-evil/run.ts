// run.ts - command line.
//   node run.ts batch <EXP> <variant> <seedFrom> <seedTo> [key=value ...]   -> runs/<EXP>/<variant>/seeds/seed-N.json
//   node run.ts show  <EXP> <variant> <seed> [key=value ...]                -> runs/<EXP>/<variant>/rep-seed-N/ (mp4, pngs, chart, replay)
//   node run.ts odds  <EXP> <variant>                                        -> runs/<EXP>/<variant>/odds.json (+ prints)
//   node run.ts list
//   node run.ts story [seed]  /  branch I FROM TO [horizon=Y]   (see RESULTS.md STORY)
// add out=TAG to batch/show to write into runs/<EXP>/<variant>-TAG instead (test runs never overwrite results)
// key=value overrides any model parameter, e.g. eps=0.02 benefit=3 tiers=75,150,300
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { DEFAULTS, makeWorld, step, finish, tierOf, reseed, neighbourCounts, NAMES, NS, THIEF } from './sim.ts';
import type { World, Params, YearStats } from './sim.ts';
import { snapshot, restore } from './state.ts';
import { EXPS } from './exp.ts';
import type { Variant } from './exp.ts';
import { frame, chart, png } from './gfx.ts';

const HERE = import.meta.dirname;
export const VERSION = 'v1';

export function params(v: Variant, over: Record<string, string>): Params {
  const P: Params = { ...DEFAULTS, ...(v.params ?? {}) };
  for (const [k, val] of Object.entries(over)) {
    if (k === 'years' || k === 'horizon' || k === 'out') continue;
    if (!(k in P)) throw new Error(`unknown parameter ${k}`);
    (P as Record<string, unknown>)[k] = val.includes(',') ? val.split(',').map(Number) : Number(val);
  }
  return P;
}

export type RunOut = { w: World; summary: Record<string, unknown> };
type Hooks = { onYear?: (w: World) => void | Promise<void>; onAction?: (w: World, i: number) => void };

// Story runs (exp STORY) reseed the RNG at the setup (seed*100) and at every intervention i (seed*100 + i + 1),
// and can save the full state just before each intervention, so any intervention can be branched with other seeds.
export type Ctx = { exp: string; seed: number; until: number; hooks: Hooks; actOut: Record<string, unknown>[]; tracked: { label: string; dyns: number[]; from: number; sizes: number[] }[]; saveDir?: string; firstThiefAfter?: number; watch?: Record<string, unknown> | null; people?: Record<string, Record<string, unknown>> };
export const story = (exp: string) => exp === 'STORY';

export async function simulate(w: World, v: Variant, ctx: Ctx) {
  const acts = v.actions ?? [];
  while (w.year < ctx.until) {
    const y = w.year;
    for (let i = 0; i < acts.length; i++) {
      if (acts[i].year !== y) continue;
      if (story(ctx.exp)) {
        if (ctx.saveDir) fs.writeFileSync(path.join(ctx.saveDir, `state-${i}-year-${y}.bin`), snapshot(w));
        reseed(w, ctx.seed * 100 + i + 1);
      }
      ctx.hooks.onAction?.(w, i);
      const r = acts[i].fn(w);
      ctx.actOut.push({ index: i, year: y, label: acts[i].label, ...r });
      w.events.push({ year: y, kind: 'god', text: acts[i].label, cell: (r.cells as number[] | undefined)?.[0] });
      if (r.dyns) ctx.tracked.push({ label: acts[i].label, dyns: r.dyns as number[], from: y, sizes: [] });
      if (typeof r.pid === 'number') { ctx.people ??= {}; ctx.people[acts[i].label] = { pid: r.pid, cell: (r.cells as number[])[0], from: y, died: null }; }
    }
    step(w);
    // follow named people (Greg): life, children, wealth, death
    for (const p of Object.values(ctx.people ?? {})) {
      if (p.died !== null) continue;
      const c = p.cell as number;
      if (w.pid[c] === p.pid && w.strat[c]) { p.age = w.age[c]; p.kids = w.kids[c]; p.wealth = Math.round(w.wealth[c]); p.maxWealth = Math.max((p.maxWealth as number) ?? 0, p.wealth as number); p.life = w.life[c]; }
      else { p.died = w.year - 1; p.cause = (p.age as number) + 1 >= (p.life as number) ? 'old age' : 'hunger'; }
    }
    for (const t of ctx.tracked) t.sizes.push(t.dyns.reduce((a, d) => a + w.dynasties[d].size, 0));
    if (ctx.firstThiefAfter !== undefined && !ctx.watch && w.year - 1 >= ctx.firstThiefAfter) {
      // the first thief born after the given year (child of thieves or a mutant)
      const born = [...w.landCells].filter((c) => w.strat[c] === THIEF && w.born[c] === w.year - 1 && w.bornAs[c] > 0);
      if (born.length) {
        const c = born.find((c) => w.bornAs[c] === 2) ?? born[0];
        ctx.watch = { year: w.year - 1, cell: c, pid: w.pid[c], mutant: w.bornAs[c] === 2, dyn: w.dyn[c], thievesAlive: w.count[THIEF], neighbours: neighbourCounts(w, c) };
      }
    }
    if (ctx.hooks.onYear) await ctx.hooks.onYear(w);
  }
}

export async function runVariant(exp: string, name: string, seed: number, over: Record<string, string> = {}, hooks: Hooks = {}, saveDir?: string): Promise<RunOut> {
  const v = EXPS[exp]?.[name];
  if (!v) throw new Error(`no experiment ${exp}/${name}`);
  const P = params(v, over);
  const w = makeWorld(P, seed);
  if (story(exp)) reseed(w, seed * 100);
  const t0 = performance.now();
  const setup = v.setup(w);
  const ctx: Ctx = { exp, seed, until: Number(over.years ?? v.years), hooks, actOut: [], tracked: [], saveDir, firstThiefAfter: story(exp) ? 1000 : undefined, watch: null };
  await simulate(w, v, ctx);
  finish(w);
  const summary = summarize(exp, name, v, w, setup, ctx.actOut, ctx.tracked);
  summary.seed = seed; summary.people = ctx.people ?? {};
  if (story(exp)) summary.firstThiefAfter1000 = ctx.watch;
  summary.ms = Math.round(performance.now() - t0);
  return { w, summary };
}

// branch: restore the state saved just before intervention i, reseed with another seed, run to the horizon
export async function branch(i: number, seed: number, horizon: number): Promise<RunOut> {
  const v = EXPS.STORY.main;
  const dir = path.join(HERE, 'runs', 'STORY', 'states');
  const f = fs.readdirSync(dir).find((x) => x.startsWith(`state-${i}-`));
  if (!f) throw new Error(`no saved state for intervention ${i}: run "node run.ts story" first`);
  const w = restore(fs.readFileSync(path.join(dir, f)), seed);
  const t0 = performance.now();
  const ctx: Ctx = { exp: 'STORY', seed, until: horizon, hooks: {}, actOut: [], tracked: [], firstThiefAfter: horizon > 1000 ? 1000 : undefined, watch: null };
  await simulate(w, v, ctx);
  finish(w);
  const summary = summarize('STORY', `branch-${i}`, { ...v, years: horizon }, w, { branchOf: i, from: f }, ctx.actOut, ctx.tracked);
  summary.seed = seed; summary.firstThiefAfter1000 = ctx.watch; summary.people = ctx.people ?? {};
  summary.ms = Math.round(performance.now() - t0);
  return { w, summary };
}

// ---------- summary ----------
export function series(hist: YearStats[]) {
  const s: Record<string, number[]> = {};
  for (let k = 1; k < NS; k++) s[NAMES[k]] = hist.map((h) => h.count[k]);
  for (let k = 1; k < NS; k++) s[`wealth_${NAMES[k]}`] = hist.map((h) => h.wealth[k]);
  for (const f of ['pop', 'total', 'births', 'hunger', 'old', 'town', 'richest', 'richestStrat', 'feuds', 'mutants'] as const) s[f] = hist.map((h) => h[f] as number);
  ['hut', 'house', 'townhouse', 'tower'].forEach((t, i) => (s[t] = hist.map((h) => h.tiers[i])));
  return s;
}

export function eras(hist: YearStats[]) {
  const n = hist.length;
  // leader by smoothed (21-year) household counts
  const lead: number[] = [];
  for (let y = 0; y < n; y++) {
    const acc = new Array(NS).fill(0);
    for (let k = Math.max(0, y - 10); k <= Math.min(n - 1, y + 10); k++) for (let s = 1; s < NS; s++) acc[s] += hist[k].count[s];
    let b = 1; for (let s = 2; s < NS; s++) if (acc[s] > acc[b]) b = s;
    lead.push(hist[y].pop ? b : 0);
  }
  const reigns: { from: number; to: number; leader: string; peakShare: number }[] = [];
  for (let y = 0; y < n; y++) {
    const last = reigns[reigns.length - 1];
    if (last && last.leader === NAMES[lead[y]]) last.to = y;
    else reigns.push({ from: y, to: y, leader: NAMES[lead[y]], peakShare: 0 });
  }
  for (const r of reigns) for (let y = r.from; y <= r.to; y++) {
    const s = NAMES.indexOf(r.leader); const sh = hist[y].pop ? hist[y].count[s] / hist[y].pop : 0;
    if (sh > r.peakShare) r.peakShare = Math.round(sh * 100) / 100;
  }
  // collapses: population falls 15%+ below its running peak
  const collapses: { from: number; bottomYear: number; peak: number; bottom: number; dropPct: number; hunger: number }[] = [];
  let peak = hist[0]?.pop ?? 0, peakY = 0;
  for (let y = 1; y < n; y++) {
    const p = hist[y].pop;
    if (p > peak) { peak = p; peakY = y; continue; }
    if (p <= 0.85 * peak) {
      let by = y, bottom = p;
      while (by + 1 < n && hist[by + 1].pop <= bottom * 1.05) { by++; if (hist[by].pop < bottom) bottom = hist[by].pop; }
      let hunger = 0; for (let k = peakY; k <= by; k++) hunger += hist[k].hunger;
      collapses.push({ from: peakY, bottomYear: by, peak, bottom, dropPct: Math.round((1 - bottom / peak) * 100), hunger });
      y = by; peak = hist[by].pop; peakY = by;
    }
  }
  // wealth crashes: total wealth falls 30%+ below its running peak (dark ages even when nobody dies)
  const crashes: { from: number; bottomYear: number; peak: number; bottom: number; dropPct: number }[] = [];
  let wp = hist[0]?.total ?? 0, wpy = 0;
  for (let y = 1; y < n; y++) {
    const t = hist[y].total;
    if (t > wp) { wp = t; wpy = y; continue; }
    if (t <= 0.7 * wp) {
      let by = y, bottom = t;
      while (by + 1 < n && hist[by + 1].total <= bottom * 1.05) { by++; if (hist[by].total < bottom) bottom = hist[by].total; }
      crashes.push({ from: wpy, bottomYear: by, peak: wp, bottom, dropPct: Math.round((1 - bottom / wp) * 100) });
      y = by; wp = hist[by].total; wpy = by;
    }
  }
  // golden ages: peaks of total wealth (smoothed 11 years), at least 80% of the best, 60+ years apart
  const tw = hist.map((_, y) => { let a = 0, c = 0; for (let k = Math.max(0, y - 5); k <= Math.min(n - 1, y + 5); k++) { a += hist[k].total; c++; } return a / c; });
  const best = Math.max(...tw);
  const golden: { year: number; total: number; pop: number; leader: string }[] = [];
  const idx = tw.map((v, i) => i).sort((a, b) => tw[b] - tw[a]);
  for (const i of idx) {
    if (tw[i] < 0.8 * best) break;
    if (golden.some((g) => Math.abs(g.year - i) < 60)) continue;
    golden.push({ year: i, total: Math.round(tw[i]), pop: hist[i].pop, leader: NAMES[lead[i]] });
    if (golden.length >= 5) break;
  }
  golden.sort((a, b) => a.year - b.year);
  // thief surges: thief share climbs above 30% after being under 10%
  const surges: { year: number; peakShare: number; peakYear: number }[] = [];
  let armed = true;
  for (let y = 0; y < n; y++) {
    const sh = hist[y].pop ? hist[y].count[THIEF] / hist[y].pop : 0;
    if (sh < 0.1) armed = true;
    if (armed && sh > 0.3) { surges.push({ year: y, peakShare: 0, peakYear: y }); armed = false; }
    const s = surges[surges.length - 1];
    if (s && !armed && sh > s.peakShare) { s.peakShare = Math.round(sh * 100) / 100; s.peakYear = y; }
  }
  return { reigns: reigns.filter((r) => r.to - r.from >= 5), leaderChanges: reigns.length - 1, collapses, crashes, golden, thiefSurges: surges };
}

function summarize(exp: string, name: string, v: Variant, w: World, setup: unknown, actions: Record<string, unknown>[], tracked: { label: string; dyns: number[]; from: number; sizes: number[] }[]): Record<string, any> {
  const hist = w.hist, last = hist[hist.length - 1];
  const S = series(hist);
  const finalStrat: Record<string, number> = {};
  for (let s = 1; s < NS; s++) finalStrat[NAMES[s]] = last.count[s];
  const extinct: Record<string, number | null> = {};
  for (let s = 1; s < NS; s++) {
    let seen = false; extinct[NAMES[s]] = null;
    for (let y = 0; y < hist.length; y++) { if (hist[y].count[s]) seen = true; else if (seen) { extinct[NAMES[s]] = y; break; } }
  }
  let leader = 1; for (let s = 2; s < NS; s++) if (last.count[s] > last.count[leader]) leader = s;
  const dyn = w.dynasties.slice(1).map((d) => ({ ...d, lasted: (d.ended < 0 ? w.year : d.ended) - d.founded, strat: NAMES[d.strat] }));
  const byPeak = [...dyn].sort((a, b) => b.peak - a.peak).slice(0, 5);
  const byLast = [...dyn].sort((a, b) => b.lasted - a.lasted).slice(0, 5);
  const drops = tracked.map((t) => {
    const at = (k: number) => (t.sizes.length > k ? t.sizes[k] : null);
    const endIdx = t.sizes.findIndex((x) => x === 0); // sizes[k] = households at the end of year from+k
    return { label: t.label, from: t.from, dyns: t.dyns, peak: Math.max(...t.sizes), peakYear: t.from + t.sizes.indexOf(Math.max(...t.sizes)), after10: at(9), after50: at(49), after100: at(99), after300: at(299), atEnd: t.sizes[t.sizes.length - 1], gone: endIdx >= 0 ? t.from + endIdx : null, sizes: t.sizes };
  });
  const saintsGoneYear = extinct.SAINT;
  const firstOver = (a: number, b: number) => { const i = hist.findIndex((h) => h.count[a] > h.count[b] && h.count[b] >= 0); return i < 0 ? null : i; };
  return {
    exp, variant: name, seed: w.seed, version: VERSION, note: v.note, years: v.years, params: w.P, land: w.landCells.length,
    setup, actions,
    final: { pop: last.pop, total: last.total, strat: finalStrat, good: last.pop - last.count[THIEF], leader: NAMES[leader], tiers: last.tiers },
    extinct, saintsGoneYear, thievesOutnumberSaints: firstOver(THIEF, 1),
    minPop: Math.min(...hist.map((h) => h.pop)), maxPop: Math.max(...hist.map((h) => h.pop)),
    drops, dropAlive50: drops[0]?.after50 ?? null, dropAlive100: drops[0]?.after100 ?? null,
    records: { ...w.rec, last: Object.fromEntries(w.rec.last.map((r, i) => [NAMES[i], r]).slice(1)), first: Object.fromEntries(w.rec.first.map((r, i) => [NAMES[i], r]).slice(1)), richestBy: Object.fromEntries(w.rec.richestBy.map((r, i) => [NAMES[i], r]).slice(1)) },
    dynasties: { count: dyn.length, biggest: byPeak, longest: byLast },
    eras: eras(hist), events: w.events.slice(0, 200), series: S,
  };
}

// ---------- outputs ----------
function cellXY(w: World, c: unknown) { return typeof c === 'number' && c >= 0 ? [c % w.W, Math.floor(c / w.W)] : null; }
export function addXY(o: unknown, w: World): unknown {
  if (Array.isArray(o)) return o.map((x) => addXY(x, w));
  if (o && typeof o === 'object') {
    const r: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(o)) {
      r[k] = addXY(v, w);
      if ((k === 'cell' || k === 'founderCell' || k === 'otherCell') && typeof v === 'number') r[k + 'XY'] = cellXY(w, v);
      if (k === 'strat' && typeof v === 'number') r[k] = NAMES[v];
      if (k === 'otherStrat' && typeof v === 'number') r[k] = NAMES[v];
      if (k === 'neighbours' && Array.isArray(v)) r[k] = Object.fromEntries(v.map((n, i) => [i ? NAMES[i] : 'free', n]));
    }
    return r;
  }
  return o;
}

export class Replay {
  frames: Buffer[] = [];
  maxDyn = 0;
  add(w: World) {
    const L = w.landCells.length, b = Buffer.alloc(L * 5 + L * 2);
    for (let i = 0; i < L; i++) {
      const c = w.landCells[i], s = w.strat[c];
      b[i] = s ? s | (tierOf(w.P, w.wealth[c]) << 4) : 0;
      b[L + i] = s ? Math.min(255, w.age[c]) : 0;
      b[2 * L + i] = s ? Math.min(255, Math.round(16 * Math.log2(1 + Math.max(0, w.wealth[c])))) : 0;
      const d = s ? w.dyn[c] : 0; if (d > this.maxDyn) this.maxDyn = d;
      b.writeUInt32LE(d, 3 * L + i * 4);
    }
    this.frames.push(b);
  }
  write(file: string, w: World, extra: Record<string, unknown>) {
    const L = w.landCells.length, wide = this.maxDyn > 65535;
    const header = Buffer.from(JSON.stringify({
      format: 'gve-replay-1', W: w.W, H: w.H, years: this.frames.length, land: Array.from(w.landCells),
      planes: ['strat|tier<<4 (u8; strat 0 empty,1 SAINT,2 THIEF,3 MIRROR,4 GRUDGER,5 FORGIVER; tier 0 hut..3 tower)', 'age (u8)', 'wealth byte = round(16*log2(1+wealth)) (u8)', `dynasty id (${wide ? 'u32' : 'u16'} LE)`],
      strategies: NAMES, tiers: w.P.tiers, ...extra,
    }));
    const parts: Buffer[] = [Buffer.from('GVE1'), Buffer.alloc(4), header];
    parts[1].writeUInt32LE(header.length);
    for (const f of this.frames) {
      parts.push(f.subarray(0, 3 * L));
      const d = Buffer.alloc(L * (wide ? 4 : 2));
      for (let i = 0; i < L; i++) { const v = f.readUInt32LE(3 * L + i * 4); if (wide) d.writeUInt32LE(v, i * 4); else d.writeUInt16LE(v, i * 2); }
      parts.push(d);
    }
    fs.writeFileSync(file, zlib.gzipSync(Buffer.concat(parts), { level: 6 }));
  }
}

// the timelapse needs ffmpeg (set FFMPEG=/path/to/ffmpeg if it is not on the PATH); without it everything else is still written
export class Video {
  ff: ReturnType<typeof spawn>;
  done: Promise<void>;
  off = false;
  constructor(file: string, w: number, h: number) {
    this.ff = spawn(process.env.FFMPEG ?? 'ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-r', '30', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    const fail = (why: string) => { if (!this.off) console.log(`no timelapse.mp4 (ffmpeg: ${why})`); this.off = true; };
    this.ff.stdin!.on('error', () => fail('stopped early'));
    this.done = new Promise((res) => {
      this.ff.on('error', (e) => { fail(e.message); this.ff.stdin!.emit('drain'); res(); });
      this.ff.on('close', () => res());
    });
  }
  async push(px: Uint8Array) {
    if (this.off) return;
    const ok = this.ff.stdin!.write(Buffer.from(px));
    if (!ok) await new Promise((r) => this.ff.stdin!.once('drain', r));
  }
  async end() { if (this.off) return; this.ff.stdin!.end(); await this.done; }
}

async function show(exp: string, name: string, seed: number, over: Record<string, string>, snapYears: number[] = []) {
  const dir = path.join(HERE, 'runs', exp, name + (over.out ? `-${over.out}` : ''), `rep-seed-${seed}`); // out=TAG keeps test runs apart
  fs.mkdirSync(dir, { recursive: true });
  const v = EXPS[exp][name];
  const rp = new Replay();
  let vid: Video | null = null;
  const actYears = new Set((v.actions ?? []).map((a) => a.year));
  const snaps = new Set([0, 10, 25, 50, ...snapYears]);
  for (let y = 0; y < v.years; y += 100) snaps.add(y);
  snaps.add(v.years - 1);
  for (const a of actYears) { snaps.add(a); snaps.add(a + 10); snaps.add(a + 50); snaps.add(a - 1); }
  const title = `${exp} ${name} SEED ${seed}`;
  const saveDir = story(exp) ? path.join(HERE, 'runs', 'STORY', 'states') : undefined;
  if (saveDir) fs.mkdirSync(saveDir, { recursive: true });
  const { w, summary } = await runVariant(exp, name, seed, over, {
    onYear: async (w) => {
      rp.add(w);
      const im = frame(w, v.years, title);
      if (!vid) vid = new Video(path.join(dir, 'timelapse.mp4'), im.w, im.h);
      await vid.push(im.px);
      if (snaps.has(w.year - 1)) fs.writeFileSync(path.join(dir, `year-${String(w.year - 1).padStart(4, '0')}.png`), png(im));
    },
  }, saveDir);
  await (vid as Video | null)?.end();
  rp.write(path.join(dir, 'replay.bin.gz'), w, { exp, variant: name, seed, version: VERSION });
  const marks = (v.actions ?? []).map((a) => ({ year: a.year, label: a.label.toUpperCase() }));
  fs.writeFileSync(path.join(dir, 'chart.png'), png(chart(w.hist, `${exp} ${name} - SEED ${seed}`, marks)));
  fs.writeFileSync(path.join(dir, 'summary.json'), JSON.stringify(addXY(summary, w), null, 1));
  console.log(`wrote ${dir}`);
  return summary;
}

// ---------- odds across seeds ----------
const get = (o: unknown, k: string): unknown => k.split('.').reduce((a: unknown, p) => (a && typeof a === 'object' ? (a as Record<string, unknown>)[p] : undefined), o);
const q = (xs: number[], p: number) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
export function odds(exp: string, name: string) {
  const dir = path.join(HERE, 'runs', exp, name, 'seeds');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
  const runs = files.map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  runs.sort((a, b) => a.seed - b.seed);
  const v = EXPS[exp][name] ?? { note: `story branch ${name}`, key: 'final.pop' };
  const out: Record<string, unknown> = { exp, variant: name, runs: runs.length, note: v.note };
  const num = (k: string) => runs.map((r) => get(r, k)).filter((x): x is number => typeof x === 'number');
  const stat = (k: string) => { const xs = num(k); return { median: q(xs, 0.5), p10: q(xs, 0.1), p90: q(xs, 0.9), n: xs.length }; };
  out.finalPop = stat('final.pop');
  out.finalTotalWealth = stat('final.total');
  const strat: Record<string, unknown> = {};
  for (let s = 1; s < NS; s++) {
    const N = NAMES[s];
    const ex = runs.map((r) => r.extinct[N]);
    strat[N] = { final: stat(`final.strat.${N}`), extinctRuns: ex.filter((x) => x !== null).length, extinctYear: { median: q(ex.filter((x) => x !== null), 0.5) }, leaderRuns: runs.filter((r) => r.final.leader === N && r.final.pop > 0).length };
  }
  out.strategies = strat;
  out.emptyIsland = runs.filter((r) => r.final.pop === 0).length;
  if (runs[0].drops?.length) {
    out.drops = runs[0].drops.map((_: unknown, i: number) => {
      const ds = runs.map((r) => r.drops[i]);
      const alive = (k: string) => ds.filter((d) => typeof d[k] === 'number' && d[k] > 0).length;
      return { label: ds[0].label, from: ds[0].from, alive10: alive('after10'), alive50: alive('after50'), alive100: alive('after100'), alive300: alive('after300'), aliveEnd: alive('atEnd'),
        peak: { median: q(ds.map((d) => d.peak), 0.5), p90: q(ds.map((d) => d.peak), 0.9), max: Math.max(...ds.map((d) => d.peak)) },
        goneYear: { median: q(ds.filter((d) => d.gone !== null).map((d) => d.gone), 0.5) } };
    });
  }
  out.saintsGone = { runs: runs.filter((r) => r.saintsGoneYear !== null).length, year: stat('saintsGoneYear') };
  out.thievesOutnumberSaints = stat('thievesOutnumberSaints');
  out.collapses = { median: q(runs.map((r) => r.eras.collapses.length), 0.5), anyRuns: runs.filter((r) => r.eras.collapses.length > 0).length };
  out.leaderChanges = stat('eras.leaderChanges');
  out.thiefSurges = { median: q(runs.map((r) => r.eras.thiefSurges.length), 0.5), max: Math.max(...runs.map((r) => r.eras.thiefSurges.length)) };
  out.richestEverStrat = Object.fromEntries(NAMES.slice(1).map((N) => [N, runs.filter((r) => r.records.richest?.strat === NAMES.indexOf(N) || r.records.richest?.strat === N).length]));
  // representative seed: closest to the median of the key outcome
  const key = v.key ?? 'final.pop';
  const ks = runs.map((r) => { const x = get(r, key); return typeof x === 'number' ? x : x === null ? Infinity : NaN; });
  const finite = ks.filter((x) => Number.isFinite(x));
  const nullRuns = ks.filter((x) => x === Infinity).length;
  const med = nullRuns > runs.length / 2 ? Infinity : q(finite, 0.5);
  let rep = runs[0].seed, bestD = Infinity;
  runs.forEach((r, i) => { const d = med === Infinity ? (ks[i] === Infinity ? 0 : Infinity) : Math.abs(ks[i] - (med as number)); if (d < bestD) { bestD = d; rep = r.seed; } });
  out.representative = { key, median: med === Infinity ? 'null (did not happen in most runs)' : med, seed: rep, value: ks[runs.findIndex((r) => r.seed === rep)] };
  out.ms = stat('ms');
  fs.writeFileSync(path.join(HERE, 'runs', exp, name, 'odds.json'), JSON.stringify(out, null, 1));
  return out;
}

// ---------- CLI ----------
const isMain = process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename;
if (isMain) {
  const [cmd, exp, name, a, b, ...rest] = process.argv.slice(2);
  const kv = (xs: string[]) => Object.fromEntries(xs.filter((x) => x?.includes('=')).map((x) => x.split('=')));
  if (cmd === 'list') {
    for (const [e, vs] of Object.entries(EXPS)) for (const [n, v] of Object.entries(vs)) console.log(e, n, '-', v.note);
  } else if (cmd === 'batch') {
    const o = kv(rest);
    const dir = path.join(HERE, 'runs', exp, name + (o.out ? `-${o.out}` : ''), 'seeds'); // out=TAG keeps test runs apart
    fs.mkdirSync(dir, { recursive: true });
    for (let s = Number(a); s <= Number(b); s++) {
      const { summary } = await runVariant(exp, name, s, kv(rest));
      fs.writeFileSync(path.join(dir, `seed-${s}.json`), JSON.stringify(summary));
    }
  } else if (cmd === 'show') {
    await show(exp, name, Number(a), kv([b, ...rest]));
  } else if (cmd === 'story') {
    await show('STORY', 'main', Number(exp ?? 1), kv([name, a, b, ...rest]));
  } else if (cmd === 'branch') {
    // node run.ts branch I FROM TO [horizon=Y]
    const i = Number(exp), acts = EXPS.STORY.main.actions ?? [];
    const o = kv(rest);
    const horizon = Number(o.horizon ?? (acts[i + 1]?.year ?? 1000));
    const dir = path.join(HERE, 'runs', 'STORY', `branch-${i}`, 'seeds');
    fs.mkdirSync(dir, { recursive: true });
    for (let s = Number(name); s <= Number(a); s++) {
      const { summary } = await branch(i, s, horizon);
      fs.writeFileSync(path.join(dir, `seed-${s}.json`), JSON.stringify(summary));
    }
  } else if (cmd === 'long') {
    // node run.ts long [seed] [years=100000]: the story world from year 1000 on, kept running; per-century shares only
    const seed = Number(exp ?? 1), o = kv([name, a, b, ...rest]);
    const total = Number(o.years ?? 100000);
    const { w } = await runVariant('STORY', 'main', seed, { years: '1000' });
    const cent: { year: number; counts: number[]; total: number; thiefMax: number; goodMin: number }[] = [];
    let cur = { year: 1000, counts: new Array(NS).fill(0), total: 0, thiefMax: 0, goodMin: Infinity };
    const firstZero: Record<string, number[]> = {}; const prev = w.count.slice();
    while (w.year < total) {
      step(w);
      const h = w.hist[w.hist.length - 1];
      for (let k = 1; k < NS; k++) {
        cur.counts[k] += h.count[k];
        if (prev[k] > 0 && h.count[k] === 0) (firstZero[NAMES[k]] ??= []).push(w.year - 1);
        prev[k] = h.count[k];
      }
      cur.total += h.total;
      cur.thiefMax = Math.max(cur.thiefMax, h.count[THIEF]);
      cur.goodMin = Math.min(cur.goodMin, h.pop - h.count[THIEF]);
      if (w.year % 100 === 0) {
        cent.push({ ...cur, counts: cur.counts.map((x) => Math.round(x / 100)), total: Math.round(cur.total / 100) });
        cur = { year: w.year, counts: new Array(NS).fill(0), total: 0, thiefMax: 0, goodMin: Infinity };
        w.hist.length = 0; // keep memory flat: only the century averages are kept
      }
    }
    const dir = path.join(HERE, 'runs', 'STORY', 'long');
    fs.mkdirSync(dir, { recursive: true });
    const lead = cent.map((c) => NAMES[c.counts.indexOf(Math.max(...c.counts.slice(1)))]);
    const out = {
      seed, from: 1000, to: total, centuries: cent.length,
      leaderCenturies: Object.fromEntries(NAMES.slice(1).map((n) => [n, lead.filter((l) => l === n).length])),
      thiefMajorityCenturies: cent.filter((c) => c.thiefMax * 2 > c.counts.reduce((a, b) => a + b, 0)).length,
      maxThievesInAnyYear: Math.max(...cent.map((c) => c.thiefMax)), minGoodInAnyYear: Math.min(...cent.map((c) => c.goodMin)),
      extinctions: Object.fromEntries(Object.entries(firstZero).map(([k, v]) => [k, { times: v.length, first: v[0], last: v[v.length - 1] }])),
      centuriesData: cent.map((c, i) => ({ y: c.year, lead: lead[i], n: c.counts.slice(1), thiefMax: c.thiefMax, wealth: c.total })),
    };
    fs.writeFileSync(path.join(dir, `long-seed-${seed}.json`), JSON.stringify(out));
    const fake = cent.map((c) => ({ count: c.counts, pop: c.counts.reduce((a, b) => a + b, 0), total: c.total }) as unknown as YearStats);
    fs.writeFileSync(path.join(dir, `long-seed-${seed}.png`), png(chart(fake, `STORY WORLD FROM YEAR 1000 TO ${total} - ONE COLUMN PER CENTURY`)));
    console.log(JSON.stringify({ ...out, centuriesData: undefined }, null, 1));
  } else if (cmd === 'odds') {
    console.log(JSON.stringify(odds(exp, name), null, 1));
  } else {
    console.log('usage: node run.ts list | batch EXP VARIANT FROM TO [k=v] | show EXP VARIANT SEED [k=v] | odds EXP VARIANT');
  }
}
