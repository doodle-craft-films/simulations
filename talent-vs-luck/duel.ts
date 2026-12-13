// duel.ts - the planet of "Talent vs Luck", the same simulation as duel.c (the video's), line for line, in TypeScript.
// No DOM here: the page, its workers and Node (test-web.ts, full.ts) all run this file.
//
// The world (world19.bin, float32): day one, the same in every future. 1,000 houses on a ball, each person's net, 70 golden balls,
// 66 storms and where every new one appears. Every 2 years the wind blows one of two ways (0 = across, 1 = down) for 160 small
// steps; 20 gusts = 40 years, 2^20 = 1,048,576 futures. A future's number, written in 20 bits, is its winds (gust 1 first).
//
// A build is a string of letters (duel.c's header):
//   P talent   the planet's longest net instead of the median one
//   G gambler  a golden ball x3, a storm takes three quarters (x0.25)
//   S shield   a golden ball x1.6, a storm takes a quarter (x0.75)
//   H hard worker: gold reach x1.5, storm radius x1.15, costs 1% of the money a year
//   R rich     starts with $100,000 instead of $10,000
//   M mover    after a gust with nothing caught, swaps houses with a random one of the 6 nearest
//   O          nobody special: the median net
// name@house pins a build to a house (the Lucky One is L@140, the Lucky Rich Kid R@140); the others live in one of 12 average
// houses, HL[(i + rot) % 12]. The first build is the opponent.

export const N = 1000, SUB = 160, GU = 20, C = 20, MINM = 312.5, START = 10000;
export const TH = 0.5, AM = 0.75, FR = 5, HG = 1.5, HR = 1.15, HDRAG = 0.9801;
export const HL = [27, 851, 502, 335, 443, 965, 713, 91, 819, 317, 444, 782];
export const FUTURES = 1 << GU;

export type World = { sp: number; gold: number; cloud: number; rb: number; ph: Float64Array; H: Float64Array; re: Float64Array; who: Int32Array; spn: Float64Array };

export function parseWorld(buf: ArrayBuffer | Uint8Array): World {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const q = new Float32Array(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength));
  const sp = q[1], gold = q[2], cloud = q[3], rb = q[4];
  let o = 5;
  const take = (n: number) => { const a = Float64Array.from(q.subarray(o, o + n)); o += n; return a; };
  const ph = take(40), H = take(N * 3), re = take(N), who = Int32Array.from(take(N)), spn = take(sp * 2 * 3);
  return { sp, gold, cloud, rb, ph, H, re, who, spn };
}

// duel.c's own sine (a fixed polynomial, so every machine gets the same bits)
export function sn(x: number) {
  const k = Math.floor(x / 6.283185307179586 + 0.5);
  x -= k * 6.283185307179586;
  if (x > 1.5707963267948966) x = 3.141592653589793 - x; else if (x < -1.5707963267948966) x = -3.141592653589793 - x;
  const y = x * x;
  return x * (1 + y * (-1 / 6 + y * (1 / 120 + y * (-1 / 5040 + y * (1 / 362880 + y * (-1 / 39916800 + y * (1 / 6227020800)))))));
}
export const cs = (x: number) => sn(x + 1.5707963267948966);

/** one person on the planet who is a build (a challenger or the opponent) */
export type Build = { name: string; letters: string; person: number; house: number };

/** everything fixed for a set of builds in one rotation: who lives where, every net, the search grid */
export type Planet = {
  world: World; builds: Build[]; rot: number; M: number;
  re: Float64Array; who: Int32Array; place: Int32Array;
  gm: Float64Array; sm: Float64Array; gr: Float64Array; sr: Float64Array; dr: Float64Array; m0: Float64Array;
  bidx: Int8Array; mv: Uint8Array; nbr: Int32Array;
  cellStart: Int32Array; cellList: Int16Array; cellH: Float64Array;   // the grid: houses near each cell (and where they are)
  rg2: Float64Array; rs2: Float64Array;                              // per person: the net's reach squared, a storm's radius squared
};

/** builds like "L@140,P,G,S,H" (duel.c's BUILDS) */
export function makePlanet(world: World, buildList: string | string[], rot = 0): Planet {
  const names = typeof buildList === 'string' ? buildList.split(',') : buildList;
  if (names.length > HL.length) throw new Error('too many builds');
  const re = Float64Array.from(world.re), who = Int32Array.from(world.who), place = new Int32Array(N);
  for (let i = 0; i < N; i++) place[who[i]] = i;
  const gm = new Float64Array(N).fill(2), sm = new Float64Array(N).fill(0.5), gr = new Float64Array(N).fill(1), sr = new Float64Array(N).fill(1), dr = new Float64Array(N).fill(1), m0 = new Float64Array(N).fill(START);
  const bidx = new Int8Array(N).fill(-1), mv = new Uint8Array(names.length);
  const med = re[place[499]], gen = re[place[0]];
  const builds: Build[] = names.map((tok, c) => {
    // duel.c keeps 7 characters of a name (strncpy); the page's lucky-street builds can be longer ("PHGM@140"), so a pinned name
    // keeps all of it. Every name duel.c can read (7 characters or fewer) is read the same way.
    const name = tok.includes('@') ? tok : tok.slice(0, 7), at = name.indexOf('@');
    const house = at >= 0 ? parseInt(name.slice(at + 1), 10) : HL[(c + rot) % HL.length];
    return { name, letters: at >= 0 ? name.slice(0, at) : name, person: house, house };
  });
  const swapHouses = (a: number, b: number) => { const r = re[a]; re[a] = re[b]; re[b] = r; const t = who[a]; who[a] = who[b]; who[b] = t; for (let i = 0; i < N; i++) place[who[i]] = i; };
  for (let c = 0; c < builds.length; c++) { const pr = place[494 + c]; if (pr !== builds[c].person) swapHouses(pr, builds[c].person); }
  for (let c = 0; c < builds.length; c++) {
    const pr = builds[c].person, tok = builds[c].name;
    bidx[pr] = c;
    re[pr] = tok.includes('P') ? gen : med;
    if (tok.includes('G')) { gm[pr] = 3; sm[pr] = 0.25; }
    if (tok.includes('S')) { gm[pr] = 1.6; sm[pr] = 0.75; }
    if (tok.includes('H')) { gr[pr] = HG; sr[pr] = HR; dr[pr] = HDRAG; }
    if (tok.includes('R')) m0[pr] = 100000;
    if (tok.includes('M')) mv[c] = 1;
  }
  const H = world.H, rb = world.rb;
  let mr = rb * HR;
  for (let i = 0; i < N; i++) { const r = re[i] * gr[i]; if (r > mr) mr = r; if (rb * sr[i] > mr) mr = rb * sr[i]; }
  const cellStart = new Int32Array(C * C * C + 1), lists: number[] = [];
  for (let x = 0; x < C; x++) for (let y = 0; y < C; y++) for (let z = 0; z < C; z++) {
    const id = (x * C + y) * C + z, u = [x, y, z];
    cellStart[id] = lists.length;
    for (let i = 0; i < N; i++) {
      let d = 0;
      for (let a = 0; a < 3; a++) { const lo = u[a] * 2 / C - 1, hi = lo + 2 / C, h = H[i * 3 + a], e = h < lo ? lo - h : h > hi ? h - hi : 0; d += e * e; }
      if (d <= mr * mr) lists.push(i);
    }
  }
  cellStart[C * C * C] = lists.length;
  const nbr = new Int32Array(N * 6);
  for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) {
    let b = -1, bd = 9;
    for (let o = 0; o < N; o++) {
      if (o === i) continue;
      let sk = false; for (let z = 0; z < j; z++) if (nbr[i * 6 + z] === o) sk = true;
      if (sk) continue;
      const x = H[i * 3] - H[o * 3], y = H[i * 3 + 1] - H[o * 3 + 1], zz = H[i * 3 + 2] - H[o * 3 + 2], e = x * x + y * y + zz * zz;
      if (e < bd) { bd = e; b = o; }
    }
    nbr[i * 6 + j] = b;
  }
  const cellH = new Float64Array(lists.length * 3);
  lists.forEach((h, n) => { for (let a = 0; a < 3; a++) cellH[n * 3 + a] = H[h * 3 + a]; });
  const rg2 = new Float64Array(N), rs2 = new Float64Array(N);
  for (let i = 0; i < N; i++) { const g = re[i] * gr[i], c = rb * sr[i]; rg2[i] = g * g; rs2[i] = c * c; }   // = duel.c's r*r, the same roundings
  return { world, builds, rot, M: world.gold + world.cloud, re, who, place, gm, sm, gr, sr, dr, m0, bidx, mv, nbr, cellStart, cellList: Int16Array.from(lists), cellH, rg2, rs2 };
}

/** one planet on one day: duel.c's W */
export type State = {
  p: Float64Array; m: Float64Array; area: Float64Array; inn: Int16Array;
  hist: number; ng: number; nc: number; gc: Uint8Array; sc: Uint8Array; mh: Int32Array; peak: Float64Array;
  cw: Float64Array; sw: Float64Array; g0: Uint8Array;   // scratch of the gust being blown (duel.c's local c[], s[], g0[])
};
export function start(P: Planet): State {
  const { world: w, M } = P, NB = P.builds.length, p = new Float64Array(M * 3);
  for (let i = 0; i < w.gold; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = w.spn[i * 3 + k];
  for (let i = 0; i < w.cloud; i++) for (let k = 0; k < 3; k++) p[(w.gold + i) * 3 + k] = w.spn[(w.sp + i) * 3 + k];
  const inn = new Int16Array(N); for (let i = 0; i < N; i++) inn[i] = i;
  return { p, m: Float64Array.from(P.m0), area: new Float64Array(N), inn, hist: 1, ng: w.gold, nc: w.cloud, gc: new Uint8Array(NB), sc: new Uint8Array(NB), mh: Int32Array.from(P.builds, (b) => b.house), peak: Float64Array.from(P.builds, (b) => P.m0[b.person]), cw: new Float64Array(M), sw: new Float64Array(M), g0: new Uint8Array(NB) };
}
export function copy(s: State): State {
  return { p: s.p.slice(), m: s.m.slice(), area: s.area.slice(), inn: s.inn.slice(), hist: s.hist, ng: s.ng, nc: s.nc, gc: s.gc.slice(), sc: s.sc.slice(), mh: s.mh.slice(), peak: s.peak.slice(), cw: s.cw.slice(), sw: s.sw.slice(), g0: s.g0.slice() };
}
/** copy into an existing state (no allocation: the full run does this two million times) */
export function copyInto(a: State, s: State) {
  a.p.set(s.p); a.m.set(s.m); a.area.set(s.area); a.inn.set(s.inn); a.hist = s.hist; a.ng = s.ng; a.nc = s.nc; a.gc.set(s.gc); a.sc.set(s.sc); a.mh.set(s.mh); a.peak.set(s.peak);
}

/** something that happened during a gust (only reported when somebody listens) */
export type Hit = { u: number; ball: number; gold: boolean; house: number; person: number; before: number; after: number; at: [number, number, number] };

function wind(P: Planet, s: State, i: number, k: number, d: number) {
  const z = s.p[i * 3 + (d ? 0 : 1)], t = TH * (1 + AM * sn(FR * z + P.world.ph[k * 2 + d])) / SUB;
  s.cw[i] = cs(t); s.sw[i] = sn(t);
}

/** gust k (0..19) blowing way d: the 160 steps of the wind, then the year's costs and the movers. on() hears every catch and storm */
export function gust(P: Planet, s: State, k: number, d: number, on?: (h: Hit) => void) {
  begin(P, s, k, d);
  for (let u = 0; u < SUB; u++) step(P, s, k, d, u, on);
  end(P, s, k);
}
/** the page plays a gust step by step: begin, step x 160, end */
export function begin(P: Planet, s: State, k: number, d: number) {
  s.g0.set(s.gc);
  s.hist = ((s.hist << 1) | d) >>> 0;
  for (let i = 0; i < P.M; i++) wind(P, s, i, k, d);
}
export function step(P: Planet, s: State, k: number, d: number, u: number, on?: (h: Hit) => void) {
  const { M, world, gm, sm, bidx, cellStart, cellList, cellH } = P, GOLD = world.gold, SP = world.sp, spn = world.spn;
  const p = s.p, m = s.m, inn = s.inn, CW = s.cw, SW = s.sw, A = d ? 1 : 2, B = d ? 2 : 0;
  for (let i = 0; i < M; i++) {
    const o = i * 3, c = CW[i], sw = SW[i], a = p[o + A] * c - p[o + B] * sw, b = p[o + A] * sw + p[o + B] * c;
    p[o + A] = a; p[o + B] = b;
    let cx = ((p[o] + 1) * (C / 2)) | 0, cy = ((p[o + 1] + 1) * (C / 2)) | 0, cz = ((p[o + 2] + 1) * (C / 2)) | 0;   // |0 = C's (int): truncation
    if (cx > C - 1) cx = C - 1; if (cy > C - 1) cy = C - 1; if (cz > C - 1) cz = C - 1; if (cx < 0) cx = 0; if (cy < 0) cy = 0; if (cz < 0) cz = 0;
    const q = (cx * C + cy) * C + cz, g = i < GOLD, R2 = g ? P.rg2 : P.rs2, px = p[o], py = p[o + 1], pz = p[o + 2];
    let hit = -1, bd = 1;
    for (let n = cellStart[q], e1 = cellStart[q + 1]; n < e1; n++) {
      const x = px - cellH[n * 3], y = py - cellH[n * 3 + 1], z = pz - cellH[n * 3 + 2], e = (x * x + y * y + z * z) / R2[inn[cellList[n]]];
      if (e < bd) { bd = e; hit = cellList[n]; }
    }
    if (hit >= 0) {
      const pp = inn[hit], before = m[pp], at: [number, number, number] | null = on ? [p[o], p[o + 1], p[o + 2]] : null;
      if (g) {
        m[pp] *= gm[pp];
        if (bidx[pp] >= 0 && s.gc[bidx[pp]] < 255) s.gc[bidx[pp]]++;
        const r = (s.ng++ % SP) * 3; p[o] = spn[r]; p[o + 1] = spn[r + 1]; p[o + 2] = spn[r + 2];
      } else {
        if (m[pp] > MINM) { m[pp] *= sm[pp]; if (m[pp] < MINM) m[pp] = MINM; }
        if (bidx[pp] >= 0 && s.sc[bidx[pp]] < 255) s.sc[bidx[pp]]++;
        const r = (SP + s.nc++ % SP) * 3; p[o] = spn[r]; p[o + 1] = spn[r + 1]; p[o + 2] = spn[r + 2];
      }
      wind(P, s, i, k, d);
      if (on) on({ u, ball: i, gold: g, house: hit, person: pp, before, after: m[pp], at: at! });
    }
  }
}
export function end(P: Planet, s: State, k: number) {
  const { dr, mv, builds, nbr, bidx } = P, m = s.m, NB = builds.length;
  for (let i = 0; i < N; i++) {
    if (dr[i] !== 1) { m[i] *= dr[i]; if (m[i] < MINM) m[i] = MINM; }
    s.area[i] += Math.log2(m[i] / MINM);
  }
  for (let c = 0; c < NB; c++) if (mv[c] && k < GU - 1 && s.gc[c] === s.g0[c]) {
    const a = s.mh[c];
    let x = (Math.imul(s.hist, 2654435761) ^ 40503 ^ Math.imul(k, 97) ^ Math.imul(c, 2246822519)) >>> 0;
    x = (x ^ (x >>> 15)) >>> 0; x = Math.imul(x, 2246822519) >>> 0; x = (x ^ (x >>> 13)) >>> 0;
    const b = nbr[a * 6 + (x % 6)], pb = s.inn[b], t = s.inn[a];
    s.inn[a] = pb; s.inn[b] = t; s.mh[c] = b;
    if (bidx[pb] >= 0) s.mh[bidx[pb]] = a;
  }
  for (let c = 0; c < NB; c++) { const v = m[builds[c].person]; if (v > s.peak[c]) s.peak[c] = v; }
}

/** duel.c's better(): richer, or as rich with more floors over the years */
export const better = (s: State, a: number, b: number) => s.m[a] > s.m[b] || (s.m[a] === s.m[b] && s.area[a] > s.area[b]);
export const richest = (s: State) => { let b = 0; for (let i = 1; i < N; i++) if (better(s, i, b)) b = i; return b; };
/** floors of a house: $10,000 = 5, every doubling one more, a shack ($312.50) = 0 */
export const floors = (money: number) => Math.max(0, Math.round(Math.log2(money / MINM)));
/** the 20 winds of future f, gust 1 first */
export const winds = (f: number) => Array.from({ length: GU }, (_, k) => (f >> (GU - 1 - k)) & 1);

/** a whole life of one future: the state after every gust */
export function life(P: Planet, future: number) {
  const s = start(P), out: State[] = [];
  for (let k = 0; k < GU; k++) { gust(P, s, k, (future >> (GU - 1 - k)) & 1); out.push(copy(s)); }
  return out;
}

/** the leaf of every future: per build, does it beat the opponent (bit c of the mask); plus the money of the two followed */
export type Tally = { n: number; beat: number[]; any: number; all: number; anyMask: number };
export const newTally = (nb: number, anyMask = 0): Tally => ({ n: 0, beat: new Array(nb).fill(0), any: 0, all: 0, anyMask });

/**
 * every future that starts with prefix t (PRE gusts, as duel.c's job()): calls leaf(state, futureId) for each of the
 * 2^(20-PRE) futures, depth first, sharing the gusts they have in common (2^21 gusts for all futures instead of 20 x 2^20).
 */
export function runPrefix(P: Planet, s0: State, t: number, pre: number, leaf: (s: State, id: number) => void, pool?: State[]) {
  const levels = pool ?? Array.from({ length: GU + 1 }, () => copy(s0));
  const s = levels[pre]; copyInto(s, s0);
  for (let k = 0; k < pre; k++) gust(P, s, k, (t >> (pre - 1 - k)) & 1);
  const dfs = (k: number, id: number) => {
    if (k === GU) { leaf(levels[k], id); return; }
    for (let d = 0; d < 2; d++) { const x = levels[k + 1]; copyInto(x, levels[k]); gust(P, x, k, d); dfs(k + 1, ((id << 1) | d) >>> 0); }
  };
  dfs(pre, t);
  return levels;
}

/** the beat mask of one finished future: bit c set when build c ends better than build 0 */
export function beatMask(P: Planet, s: State) {
  const opp = P.builds[0].person; let mk = 0;
  for (let c = 1; c < P.builds.length; c++) if (better(s, P.builds[c].person, opp)) mk |= 1 << c;
  return mk;
}
