// sim.ts - the "Good vs Evil" island. One household per land cell; every year each household plays a
// sharing game with its 8 neighbours, farms the free land around it, pays to live, dies (hunger / old age)
// and, when rich, has a child who settles a free cell next door. Deterministic: same seed = same history.
// No imports: the same file runs in Node (run.ts) and in the browser (web.ts).

export const EMPTY = 0, SAINT = 1, THIEF = 2, MIRROR = 3, GRUDGER = 4, FORGIVER = 5;
export const NAMES = ['EMPTY', 'SAINT', 'THIEF', 'MIRROR', 'GRUDGER', 'FORGIVER'];
export const NS = 6; // strategy ids 1..5 (0 = empty)

export type Params = {
  W: number; H: number; mapSeed: number;
  rounds: number; benefit: number; cost: number; // SHARE costs `cost`, gives the other `benefit`
  farm: number; living: number; upkeep: number;   // + farm per free surrounding cell, - living per year, - upkeep x wealth
  birthAt: number;                                // wealth needed to have a child (child takes half)
  lifeMin: number; lifeMax: number;
  eps: number; mu: number; forgive: number;       // mistake rate, mutation rate, forgiver's forgive chance
  mutateTo: number[];                             // strategies a mutant child can become
  tiers: number[];                                // wealth thresholds: hut < t0 <= house < t1 <= town house < t2 <= tower
  startWealth: number;
};

export const DEFAULTS: Params = {
  W: 120, H: 80, mapSeed: 10,
  rounds: 10, benefit: 3, cost: 2,
  farm: 3, living: 10, upkeep: 0.4,
  birthAt: 10,
  lifeMin: 50, lifeMax: 80,
  eps: 0, mu: 0, forgive: 1 / 3,
  mutateTo: [SAINT, THIEF, MIRROR, GRUDGER, FORGIVER],
  tiers: [40, 90, 150],
  startWealth: 20,
};

// ---------- seeded PRNG (sfc32) ----------
export type Rng = (() => number) & { state: () => number[] };
export function makeRng(seed: number): Rng {
  const next = rngFrom([0x9e3779b9 ^ seed, 0x243f6a88 + seed * 7, 0xb7e15162 ^ (seed * 13), 1]);
  for (let i = 0; i < 20; i++) next();
  return next;
}
// continue a generator from a saved state (rng.state()). The state is an Int32Array because browsers are much faster with it.
export function rngFrom(state: number[]): Rng {
  const s = Int32Array.from(state, (x) => x | 0);
  const next = () => {
    const a = s[0], b = s[1], c = s[2], d = s[3];
    const t = (((a + b) | 0) + d) | 0;
    s[3] = (d + 1) | 0;
    s[0] = b ^ (b >>> 9);
    s[1] = (c + (c << 3)) | 0;
    s[2] = (((c << 21) | (c >>> 11)) + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  return Object.assign(next, { state: () => [...s] });
}

// ---------- the island ----------
export const DX = [1, 1, 0, -1, -1, -1, 0, 1]; // E SE S SW W NW N NE ; opposite = (d+4)&7
export const DY = [0, 1, 1, 1, 0, -1, -1, -1];

export function makeIsland(W: number, H: number, seed: number): Uint8Array {
  const r = makeRng(seed * 1000 + 17);
  const val = new Float64Array(W * H);
  let ampSum = 0;
  for (const [cell, amp] of [[28, 1], [14, 0.55], [7, 0.3], [3.5, 0.15]]) {
    ampSum += amp;
    const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2;
    const g = new Float64Array(gw * gh);
    for (let i = 0; i < g.length; i++) g[i] = r();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy);
      let tx = fx - ix, ty = fy - iy;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const v00 = g[iy * gw + ix], v10 = g[iy * gw + ix + 1], v01 = g[(iy + 1) * gw + ix], v11 = g[(iy + 1) * gw + ix + 1];
      val[y * W + x] += amp * ((v00 * (1 - tx) + v10 * tx) * (1 - ty) + (v01 * (1 - tx) + v11 * tx) * ty);
    }
  }
  const land = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x - W / 2 + 0.5) / (W / 2), dy = (y - H / 2 + 0.5) / (H / 2);
    const d = Math.sqrt(dx * dx + dy * dy);
    const h = (val[y * W + x] / ampSum - 0.5) * 2.2 + 0.98 - 0.9 * d * d;
    land[y * W + x] = (h > 0.5 && x > 1 && y > 1 && x < W - 2 && y < H - 2) ? 1 : 0;
  }
  // keep the largest land mass (4-connected), then fill inland lakes
  const comp = new Int32Array(W * H).fill(-1);
  let best = -1, bestSize = 0, id = 0;
  const stack: number[] = [];
  for (let i = 0; i < W * H; i++) {
    if (!land[i] || comp[i] >= 0) continue;
    let size = 0; stack.push(i); comp[i] = id;
    while (stack.length) {
      const c = stack.pop() as number; size++;
      const x = c % W, y = (c / W) | 0;
      for (let d = 0; d < 8; d += 2) {
        const nx = x + DX[d], ny = y + DY[d];
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx;
        if (land[n] && comp[n] < 0) { comp[n] = id; stack.push(n); }
      }
    }
    if (size > bestSize) { bestSize = size; best = id; }
    id++;
  }
  for (let i = 0; i < W * H; i++) land[i] = comp[i] === best ? 1 : 0;
  const sea = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const x = i % W, y = (i / W) | 0;
    if ((x === 0 || y === 0 || x === W - 1 || y === H - 1) && !land[i]) { sea[i] = 1; stack.push(i); }
  }
  while (stack.length) {
    const c = stack.pop() as number; const x = c % W, y = (c / W) | 0;
    for (let d = 0; d < 8; d += 2) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const n = ny * W + nx;
      if (!land[n] && !sea[n]) { sea[n] = 1; stack.push(n); }
    }
  }
  for (let i = 0; i < W * H; i++) land[i] = sea[i] ? 0 : 1;
  return land;
}

// ---------- world ----------
export type Dynasty = {
  id: number; strat: number; founderPid: number; founderCell: number; founded: number; cause: string;
  size: number; peak: number; peakYear: number; members: number; ended: number; maxDist: number;
};
export type Event = { year: number; kind: string; strat?: number; cell?: number; pid?: number; text: string; [k: string]: unknown };
export type Person = { pid: number; strat: number; cell: number; year: number; born: number; dyn: number; [k: string]: unknown };

export type YearStats = {
  count: number[]; wealth: number[]; pop: number; total: number; tiers: number[];
  births: number; hunger: number; old: number; town: number; richest: number; richestStrat: number;
  feuds: number; mutants: number;
};

export type World = {
  P: Params; W: number; H: number; N: number; seed: number; year: number;
  land: Uint8Array; landCells: Int32Array; order: Int32Array; nb: Int32Array;
  strat: Uint8Array; wealth: Float64Array; age: Uint16Array; life: Uint16Array;
  dyn: Uint32Array; pid: Uint32Array; born: Int32Array; kids: Uint16Array; bornAs: Uint8Array;
  mem: Uint8Array; feud: Uint16Array; feudFrom: Int32Array;
  income: Float64Array; hadChild: Uint8Array;
  rnd: () => number; nextPid: number;
  count: number[];
  dynasties: Dynasty[];
  events: Event[];
  hist: YearStats[];
  rec: {
    richest: Person | null; oldest: Person | null; longestFeud: Person | null; biggestTown: Person | null;
    mostKids: Person | null; last: (Person | null)[]; first: (Person | null)[]; richestBy: (Person | null)[];
  };
};

export function makeWorld(P: Params, seed: number): World {
  const W = P.W, H = P.H, N = W * H;
  const land = makeIsland(W, H, P.mapSeed);
  const cells: number[] = [];
  for (let i = 0; i < N; i++) if (land[i]) cells.push(i);
  const nb = new Int32Array(N * 8).fill(-1);
  for (const c of cells) {
    const x = c % W, y = (c / W) | 0;
    for (let d = 0; d < 8; d++) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const n = ny * W + nx;
      if (land[n]) nb[c * 8 + d] = n;
    }
  }
  return {
    P, W, H, N, seed, year: 0, land, landCells: Int32Array.from(cells), order: Int32Array.from(cells), nb,
    strat: new Uint8Array(N), wealth: new Float64Array(N), age: new Uint16Array(N), life: new Uint16Array(N),
    dyn: new Uint32Array(N), pid: new Uint32Array(N), born: new Int32Array(N), kids: new Uint16Array(N), bornAs: new Uint8Array(N),
    mem: new Uint8Array(N * 8), feud: new Uint16Array(N * 4), feudFrom: new Int32Array(N * 4),
    income: new Float64Array(N), hadChild: new Uint8Array(N),
    rnd: makeRng(seed), nextPid: 1, count: new Array(NS).fill(0),
    dynasties: [{ id: 0, strat: 0, founderPid: 0, founderCell: -1, founded: 0, cause: 'none', size: 0, peak: 0, peakYear: 0, members: 0, ended: 0, maxDist: 0 }],
    events: [], hist: [],
    rec: { richest: null, oldest: null, longestFeud: null, biggestTown: null, mostKids: null, last: new Array(NS).fill(null), first: new Array(NS).fill(null), richestBy: new Array(NS).fill(null) },
  };
}

export const xy = (w: World, c: number) => [c % w.W, (c / w.W) | 0];
const dist = (w: World, a: number, b: number) => {
  const [ax, ay] = xy(w, a), [bx, by] = xy(w, b);
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
};

export function neighbourCounts(w: World, c: number): number[] {
  const n = new Array(NS).fill(0);
  for (let d = 0; d < 8; d++) { const m = w.nb[c * 8 + d]; n[m < 0 ? 0 : w.strat[m]]++; }
  return n;
}

function clearLinks(w: World, c: number) {
  for (let d = 0; d < 8; d++) {
    w.mem[c * 8 + d] = 0;
    const m = w.nb[c * 8 + d];
    if (m >= 0) w.mem[m * 8 + ((d + 4) & 7)] = 0;
    // feud slots: pairs are stored on the cell that owns forward directions 0..3
    if (d < 4) endFeud(w, c * 4 + d, c, m);
    else if (m >= 0) endFeud(w, m * 4 + ((d + 4) & 7), m, c);
  }
}

function endFeud(w: World, slot: number, a: number, b: number) {
  const len = w.feud[slot];
  if (len > 0) {
    const r = w.rec.longestFeud;
    if (!r || len > (r.years as number)) {
      w.rec.longestFeud = {
        pid: w.pid[a], strat: w.strat[a], cell: a, year: w.year, born: w.born[a], dyn: w.dyn[a],
        years: len, from: w.feudFrom[slot], to: w.feudFrom[slot] + len - 1, otherPid: b >= 0 ? w.pid[b] : 0,
        otherStrat: b >= 0 ? w.strat[b] : 0, otherCell: b,
      };
    }
  }
  w.feud[slot] = 0;
}

// place a household (settler, placed agent or child)
export function place(w: World, c: number, strat: number, wealth: number, age: number, dyn: number, cause: string): number {
  if (w.strat[c]) kill(w, c, 'replaced');
  if (dyn === 0) {
    dyn = w.dynasties.length;
    w.dynasties.push({ id: dyn, strat, founderPid: w.nextPid, founderCell: c, founded: w.year, cause, size: 0, peak: 0, peakYear: w.year, members: 0, ended: -1, maxDist: 0 });
  }
  const r = w.rnd;
  w.strat[c] = strat; w.wealth[c] = wealth; w.age[c] = age;
  w.life[c] = w.P.lifeMin + Math.floor(r() * (w.P.lifeMax - w.P.lifeMin + 1));
  if (w.life[c] <= age) w.life[c] = age + 1 + Math.floor(r() * 10);
  w.dyn[c] = dyn; w.pid[c] = w.nextPid++; w.born[c] = w.year - age; w.kids[c] = 0;
  w.bornAs[c] = cause === 'born' ? 1 : cause === 'mutant' ? 2 : 0; // 0 = settler / placed by the god
  clearLinks(w, c);
  w.count[strat]++;
  const D = w.dynasties[dyn];
  D.size++; D.members++;
  if (D.size > D.peak) { D.peak = D.size; D.peakYear = w.year; }
  const dd = dist(w, c, D.founderCell); if (dd > D.maxDist) D.maxDist = dd;
  if (w.year > 0 && !w.rec.first[strat] && cause !== 'settler') {
    w.rec.first[strat] = { pid: w.pid[c], strat, cell: c, year: w.year, born: w.born[c], dyn, cause };
  }
  return dyn;
}

export function kill(w: World, c: number, cause: string) {
  const s = w.strat[c];
  if (!s) return;
  const age = w.age[c];
  const o = w.rec.oldest;
  if (!o || age > (o.age as number)) {
    w.rec.oldest = { pid: w.pid[c], strat: s, cell: c, year: w.year, born: w.born[c], dyn: w.dyn[c], age, kids: w.kids[c] };
  }
  w.count[s]--;
  const D = w.dynasties[w.dyn[c]];
  D.size--;
  if (D.size === 0) D.ended = w.year;
  if (w.count[s] === 0) {
    w.rec.last[s] = { pid: w.pid[c], strat: s, cell: c, year: w.year, born: w.born[c], dyn: w.dyn[c], age, cause, wealth: Math.round(w.wealth[c]) };
    w.events.push({ year: w.year, kind: 'extinct', strat: s, cell: c, pid: w.pid[c], text: `last ${NAMES[s]} dies (${cause})` });
  }
  clearLinks(w, c); // before emptying the cell, so a feud ending here still knows who was in it
  w.strat[c] = 0; w.wealth[c] = 0;
}

const COND = (s: number) => s === MIRROR || s === GRUDGER || s === FORGIVER;

export function tierOf(P: Params, x: number): number {
  return x < P.tiers[0] ? 0 : x < P.tiers[1] ? 1 : x < P.tiers[2] ? 2 : 3;
}

// one year of history
export function step(w: World) {
  const P = w.P, R = P.rounds, B = P.benefit, C = P.cost, eps = P.eps, fg = P.forgive;
  const { strat, mem, nb, income, landCells, rnd } = w;
  const L = landCells.length;
  income.fill(0);
  let feudsNow = 0;
  // 1. trade: every neighbouring pair plays R rounds of share/steal
  for (let i = 0; i < L; i++) {
    const a = landCells[i], sa = strat[a];
    if (!sa) continue;
    for (let d = 0; d < 4; d++) {
      const b = nb[a * 8 + d];
      if (b < 0) continue;
      const sb = strat[b];
      if (!sb) continue;
      const ma = a * 8 + d, mb = b * 8 + d + 4;
      let la = mem[ma], lb = mem[mb]; // bits 0-1: what the other did last (1 share, 2 steal), bit 2: grudge
      let ia = 0, ib = 0, aSt = 0, bSt = 0;
      for (let r = 0; r < R; r++) {
        let A = 1, Bm = 1;
        if (sa === THIEF) A = 0;
        else if (sa === MIRROR) A = (la & 3) === 2 ? 0 : 1;
        else if (sa === GRUDGER) A = la & 4 ? 0 : 1;
        else if (sa === FORGIVER) A = (la & 3) === 2 ? (rnd() < fg ? 1 : 0) : 1;
        if (sb === THIEF) Bm = 0;
        else if (sb === MIRROR) Bm = (lb & 3) === 2 ? 0 : 1;
        else if (sb === GRUDGER) Bm = lb & 4 ? 0 : 1;
        else if (sb === FORGIVER) Bm = (lb & 3) === 2 ? (rnd() < fg ? 1 : 0) : 1;
        if (eps > 0) { if (rnd() < eps) A ^= 1; if (rnd() < eps) Bm ^= 1; }
        if (A) { ia -= C; ib += B; } else aSt = 1;
        if (Bm) { ib -= C; ia += B; } else bSt = 1;
        la = Bm ? (la & 4) | 1 : 6;
        lb = A ? (lb & 4) | 1 : 6;
      }
      mem[ma] = la; mem[mb] = lb;
      income[a] += ia; income[b] += ib;
      // a feud: two "good" (conditional) neighbours who both stole from each other this year
      const slot = a * 4 + d;
      if (aSt && bSt && COND(sa) && COND(sb)) {
        if (w.feud[slot] === 0) w.feudFrom[slot] = w.year;
        w.feud[slot]++; feudsNow++;
      } else if (w.feud[slot]) endFeud(w, slot, a, b);
    }
  }
  // 2. farm the free cells around you, pay the cost of living, grow older
  const { wealth, age } = w;
  for (let i = 0; i < L; i++) {
    const a = landCells[i];
    if (!strat[a]) continue;
    let free = 0;
    for (let d = 0; d < 8; d++) { const m = nb[a * 8 + d]; if (m < 0 || !strat[m]) free++; }
    wealth[a] += income[a] + P.farm * free - P.living - P.upkeep * wealth[a];
    age[a]++;
  }
  // records: the richest person ever
  let richest = -1, rw = -Infinity;
  const bestBy = new Array(NS).fill(-1);
  for (let i = 0; i < L; i++) {
    const a = landCells[i], s = strat[a];
    if (!s) continue;
    if (wealth[a] > rw) { rw = wealth[a]; richest = a; }
    if (bestBy[s] < 0 || wealth[a] > wealth[bestBy[s]]) bestBy[s] = a;
  }
  for (let s = 1; s < NS; s++) {
    const a = bestBy[s], r = w.rec.richestBy[s];
    if (a >= 0 && (!r || wealth[a] > (r.wealth as number))) w.rec.richestBy[s] = { pid: w.pid[a], strat: s, cell: a, year: w.year, born: w.born[a], dyn: w.dyn[a], wealth: Math.round(wealth[a]), income: Math.round(income[a]), neighbours: neighbourCounts(w, a) };
  }
  if (richest >= 0 && (!w.rec.richest || rw > (w.rec.richest.wealth as number))) {
    w.rec.richest = { pid: w.pid[richest], strat: strat[richest], cell: richest, year: w.year, born: w.born[richest], dyn: w.dyn[richest], wealth: Math.round(rw), income: Math.round(income[richest]), neighbours: neighbourCounts(w, richest) };
  }
  // 3. deaths: hunger (wealth below zero) or old age
  let hunger = 0, old = 0;
  for (let i = 0; i < L; i++) {
    const a = landCells[i];
    if (!strat[a]) continue;
    if (wealth[a] < 0) { kill(w, a, 'hunger'); hunger++; }
    else if (age[a] >= w.life[a]) { kill(w, a, 'old age'); old++; }
  }
  // 4. births: every free cell (in random order) goes to the richest neighbour who can afford a child
  const order = w.order;
  for (let i = L - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
  w.hadChild.fill(0);
  let births = 0, mutants = 0;
  for (let i = 0; i < L; i++) {
    const e = order[i];
    if (strat[e]) continue;
    let p = -1, pw = -Infinity, ties = 0;
    for (let d = 0; d < 8; d++) {
      const m = nb[e * 8 + d];
      if (m < 0 || !strat[m] || w.hadChild[m] || w.born[m] === w.year || wealth[m] < P.birthAt) continue;
      if (wealth[m] > pw) { pw = wealth[m]; p = m; ties = 1; }
      else if (wealth[m] === pw) { ties++; if (rnd() * ties < 1) p = m; }
    }
    if (p < 0) continue;
    let s = strat[p], dyn = w.dyn[p], cause = 'born';
    if (P.mu > 0 && rnd() < P.mu) {
      const ns = P.mutateTo[Math.floor(rnd() * P.mutateTo.length)];
      if (ns !== s) { s = ns; dyn = 0; cause = 'mutant'; mutants++; }
    }
    const half = wealth[p] / 2;
    wealth[p] = half;
    w.hadChild[p] = 1; w.kids[p]++;
    if (!w.rec.mostKids || w.kids[p] > (w.rec.mostKids.kids as number)) {
      w.rec.mostKids = { pid: w.pid[p], strat: strat[p], cell: p, year: w.year, born: w.born[p], dyn: w.dyn[p], kids: w.kids[p] };
    }
    place(w, e, s, half, 0, dyn, cause);
    w.born[e] = w.year; w.hadChild[e] = 1;
    births++;
  }
  // 5. yearly statistics
  const count = new Array(NS).fill(0), wsum = new Array(NS).fill(0), tiers = [0, 0, 0, 0];
  let pop = 0, total = 0;
  for (let i = 0; i < L; i++) {
    const a = landCells[i], s = strat[a];
    if (!s) continue;
    pop++; count[s]++; wsum[s] += wealth[a]; total += wealth[a];
    tiers[tierOf(P, wealth[a])]++;
  }
  const town = biggestTown(w);
  w.hist.push({
    count, wealth: wsum.map(Math.round), pop, total: Math.round(total), tiers, births, hunger, old, town,
    richest: Math.round(rw), richestStrat: richest >= 0 ? strat[richest] : 0, feuds: feudsNow, mutants,
  });
  w.year++;
}

// the biggest town: the largest 4-connected block of households living in a house or better
const townSeen: { a: Int32Array | null } = { a: null };
export function biggestTown(w: World): number {
  if (!townSeen.a || townSeen.a.length !== w.N) townSeen.a = new Int32Array(w.N);
  const seen = townSeen.a; seen.fill(0);
  const { strat, wealth, landCells, nb } = w, t0 = w.P.tiers[0];
  let best = 0, bestCells: number[] = [];
  const stack: number[] = [];
  for (let i = 0; i < landCells.length; i++) {
    const a = landCells[i];
    if (!strat[a] || wealth[a] < t0 || seen[a]) continue;
    const cells: number[] = [];
    seen[a] = 1; stack.push(a);
    while (stack.length) {
      const c = stack.pop() as number; cells.push(c);
      for (let d = 0; d < 8; d += 2) {
        const m = nb[c * 8 + d];
        if (m >= 0 && strat[m] && wealth[m] >= t0 && !seen[m]) { seen[m] = 1; stack.push(m); }
      }
    }
    if (cells.length > best) { best = cells.length; bestCells = cells; }
  }
  const r = w.rec.biggestTown;
  if (best > 0 && (!r || best > (r.size as number))) {
    let sx = 0, sy = 0, wsum = 0; const comp = new Array(NS).fill(0);
    for (const c of bestCells) { const [x, y] = xy(w, c); sx += x; sy += y; wsum += wealth[c]; comp[strat[c]]++; }
    const cx = Math.round(sx / best), cy = Math.round(sy / best);
    const dom = comp.indexOf(Math.max(...comp));
    w.rec.biggestTown = { pid: 0, strat: dom, cell: cy * w.W + cx, year: w.year, born: 0, dyn: 0, size: best, meanWealth: Math.round(wsum / best), composition: comp };
  }
  return best;
}

// close open feuds at the end of a run so the record is complete
export function finish(w: World) {
  for (let i = 0; i < w.landCells.length; i++) {
    const a = w.landCells[i];
    for (let d = 0; d < 4; d++) if (w.feud[a * 4 + d]) endFeud(w, a * 4 + d, a, w.nb[a * 8 + d]);
  }
}

// start a new stream of random numbers (the story does this at every intervention, so each can be replayed)
export function reseed(w: World, seed: number) { w.rnd = makeRng(seed); w.seed = seed; }
