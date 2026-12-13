// view.ts - draws the planet: a globe seen from above one house (orthographic), its land, the houses (one floor per doubling of
// money), everybody's net, the golden balls and storms, the wind as moving streaks, and what happens (catches, storms).
import { AM, FR, MINM, N, SUB, TH, sn } from './duel.ts';
import type { Planet, State } from './duel.ts';

export type V3 = [number, number, number];
const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const FONT = '"Avenir Next Condensed", "Barlow Condensed", "Arial Narrow", sans-serif';

/** a seeded random (the land is the same every time) */
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const onBall = (r: () => number): V3 => { const y = 2 * r() - 1, w = 2 * Math.PI * r(), q = Math.sqrt(1 - y * y); return [Math.cos(w) * q, y, Math.sin(w) * q]; };

type Blob = { p: V3; r: number; c: string };
const LAND: Blob[] = (() => {
  const r = rng(19), out: Blob[] = [], greens = ['#7cc96a', '#6bbd5e', '#8fd170', '#5fb257', '#9ed67a', '#79c46b'];
  for (let i = 0; i < 70; i++) out.push({ p: onBall(r), r: 0.12 + r() * 0.22, c: greens[i % greens.length] });
  for (let i = 0; i < 26; i++) out.push({ p: onBall(r), r: 0.05 + r() * 0.08, c: i % 3 ? '#b5df86' : '#e8d69a' });
  for (let i = 0; i < 12; i++) out.push({ p: onBall(r), r: 0.04 + r() * 0.06, c: '#63c3e0' });
  return out;
})();

/** the wind streaks: points on the ball, carried by the same wind as the balls (only for the eye) */
export class Streaks {
  p: Float64Array; age: Float64Array; life: Float64Array; r = rng(7); d = 0; k = 0; ph: Float64Array | null = null;
  n: number;
  constructor(n = 1400) {
    this.n = n;
    this.p = new Float64Array(n * 3); this.age = new Float64Array(n); this.life = new Float64Array(n);
    for (let i = 0; i < n; i++) this.spawn(i, true);
  }
  spawn(i: number, any = false) { const v = onBall(this.r); this.p.set(v, i * 3); this.life[i] = 1.2 + this.r() * 2.2; this.age[i] = any ? this.r() * this.life[i] : 0; }
  /** steps = how many of the simulation's small steps of wind pass (fractions allowed) */
  move(steps: number, k: number, d: number, ph: Float64Array, dt: number) {
    this.d = d; this.k = k; this.ph = ph;
    const A = d ? 1 : 2, B = d ? 2 : 0, p = this.p;
    for (let i = 0; i < this.n; i++) {
      const o = i * 3, t = TH * (1 + AM * sn(FR * p[o + (d ? 0 : 1)] + ph[k * 2 + d])) / SUB * steps, c = Math.cos(t), s = Math.sin(t), a = p[o + A] * c - p[o + B] * s, b = p[o + A] * s + p[o + B] * c;
      p[o + A] = a; p[o + B] = b;
      this.age[i] += dt;
      if (this.age[i] > this.life[i]) this.spawn(i);
    }
  }
}

export type Fx = { house: number; t0: number; gold: boolean; text: string; big: boolean; color: string };
export type Who = { house: number; person: number; color: string; ink: string; name: string; money: number; floors: number; golds: number; storms: number; c: number };

export class Globe {
  cx = 0; cy = 0; R = 100;
  fwd: V3 = [0, 0, 1]; right: V3 = [1, 0, 0]; up: V3 = [0, 1, 0];
  aim(f: V3) {
    this.fwd = norm(f);
    const ref: V3 = Math.abs(this.fwd[2]) < 0.92 ? [0, 0, 1] : [0, 1, 0];
    this.right = norm(cross(ref, this.fwd)); this.up = cross(this.fwd, this.right);
  }
  /** turn a little towards f (the Mover's new house) */
  ease(f: V3, a: number) { this.aim([this.fwd[0] + (f[0] - this.fwd[0]) * a, this.fwd[1] + (f[1] - this.fwd[1]) * a, this.fwd[2] + (f[2] - this.fwd[2]) * a]); }
  /** screen x, y and depth (0 = the edge, 1 = facing us) */
  pr(p: ArrayLike<number>, o = 0): V3 {
    const x = p[o] * this.right[0] + p[o + 1] * this.right[1] + p[o + 2] * this.right[2], y = p[o] * this.up[0] + p[o + 1] * this.up[1] + p[o + 2] * this.up[2], z = p[o] * this.fwd[0] + p[o + 1] * this.fwd[1] + p[o + 2] * this.fwd[2];
    return [this.cx + x * this.R, this.cy - y * this.R, z];
  }
}

/** an ellipse for a small circle of angular radius r on the ball around a point seen at (x, y, z) */
function cap(ctx: CanvasRenderingContext2D, g: Globe, x: number, y: number, z: number, r: number) {
  const dx = x - g.cx, dy = y - g.cy, ang = Math.atan2(dy, dx);
  ctx.ellipse(x, y, Math.max(0.5, r * g.R * Math.max(0.05, z)), r * g.R, ang, 0, Math.PI * 2);
}

export type Look = { scale: number; t: number; showNets: boolean; text: number; clip?: [number, number, number, number] };
/** floors as drawn: they grow and shrink smoothly */
export class Floors {
  v = new Float64Array(N).fill(5);
  set(s: State) { for (let i = 0; i < N; i++) this.v[i] = fl(s.m[s.inn[i]]); }
  ease(s: State, dt: number) { const a = 1 - Math.exp(-dt * 9); for (let h = 0; h < N; h++) this.v[h] += (fl(s.m[s.inn[h]]) - this.v[h]) * a; }
}
const fl = (m: number) => Math.max(0, Math.log2(m / MINM));

const shade = (hex: string, f: number) => {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};

/** the whole globe: land, nets, wind, houses, balls, storms, effects, name tags */
export function drawGlobe(ctx: CanvasRenderingContext2D, g: Globe, P: Planet, s: State, fl: Floors, wind: Streaks | null, fx: Fx[], who: Who[], look: Look, born: Float64Array) {
  const { R, cx, cy } = g, H = P.world.H, U = look.scale, now = look.t, TS = look.text;
  const [X0, Y0, X1, Y1] = look.clip ?? [-1e9, -1e9, 1e9, 1e9], inside = (x: number, y: number, m: number) => x > X0 - m && x < X1 + m && y > Y0 - m && y < Y1 + m * 3;
  ctx.save();
  if (look.clip) { ctx.beginPath(); ctx.rect(X0, Y0, X1 - X0, Y1 - Y0); ctx.clip(); }
  // halo and the ball
  const halo = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.12);
  halo.addColorStop(0, 'rgba(255,255,255,0.55)'); halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  const sea = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
  sea.addColorStop(0, '#9fe08a'); sea.addColorStop(1, '#4fa95a');
  ctx.fillStyle = sea; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  for (const b of LAND) {
    const [x, y, z] = g.pr(b.p);
    if (z < -b.r) continue;
    ctx.globalAlpha = 0.55; ctx.fillStyle = b.c; ctx.beginPath(); cap(ctx, g, x, y, Math.max(0.06, z), b.r); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // which houses face us, back to front
  const vis: [number, number, number, number][] = [];
  for (let h = 0; h < N; h++) { const [x, y, z] = g.pr(H, h * 3); if (z > 0.04 && inside(x, y, 60 * U)) vis.push([h, x, y, z]); }
  vis.sort((a, b) => a[2] - b[2]);
  const mine = new Map(who.map((w) => [w.house, w]));
  // nets: talent is the size of the circle
  if (look.showNets) {
    ctx.lineWidth = Math.max(1, 1.1 * U); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    for (const [h, x, y, z] of vis) { if (mine.has(h)) continue; const pp = s.inn[h]; ctx.moveTo(x + P.re[pp] * P.gr[pp] * R, y); cap(ctx, g, x, y, z, P.re[pp] * P.gr[pp]); }
    ctx.fill(); ctx.stroke();
  }
  for (const w of who) {
    const [x, y, z] = g.pr(H, w.house * 3); if (z <= 0) continue;
    const pp = s.inn[w.house], r = P.re[pp] * P.gr[pp];
    ctx.beginPath(); cap(ctx, g, x, y, z, r); ctx.fillStyle = w.color + '66'; ctx.fill(); ctx.lineWidth = 3.5 * U; ctx.strokeStyle = w.color; ctx.stroke();
    ctx.setLineDash([4 * U, 4 * U]); ctx.lineWidth = 1.5 * U; ctx.strokeStyle = '#ffffffcc'; ctx.beginPath(); cap(ctx, g, x, y, z, r); ctx.stroke(); ctx.setLineDash([]);
  }
  // the wind: each streak points the way the air moves (the same turn as the balls), longer where it blows harder
  if (wind) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const p = wind.p, d = wind.d, ax = d ? 0 : 1, ph = wind.ph ? wind.ph[wind.k * 2 + d] : 0, L = 26;
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let i = 0; i < wind.n; i++) {
        const o = i * 3, a = wind.age[i] / wind.life[i], fade = Math.min(1, a * 4, (1 - a) * 4);
        if ((fade > 0.5 ? 1 : 0) !== pass) continue;
        const [x, y, z] = g.pr(p, o); if (z < 0.1 || !inside(x, y, 20)) continue;
        const w = TH * (1 + AM * sn(FR * p[o + ax] + ph)) / SUB * L;
        const v: V3 = d ? [0, -p[o + 2], p[o + 1]] : [p[o + 2], 0, -p[o]];
        const [tx, ty] = g.pr([p[o] - v[0] * w, p[o + 1] - v[1] * w, p[o + 2] - v[2] * w]);
        const vx = x - tx, vy = y - ty, l = Math.hypot(vx, vy); if (l < 1) continue;
        ctx.moveTo(tx, ty); ctx.lineTo(x, y);
        const ux = vx / l, uy = vy / l, ah = Math.min(4.5 * U, l * 0.45);
        ctx.moveTo(x - ux * ah - uy * ah * 0.75, y - uy * ah + ux * ah * 0.75); ctx.lineTo(x, y); ctx.lineTo(x - ux * ah + uy * ah * 0.75, y - uy * ah - ux * ah * 0.75);
      }
      ctx.lineWidth = (pass ? 2 : 1.4) * U; ctx.strokeStyle = pass ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.32)'; ctx.stroke();
    }
  }
  // houses
  for (const [h, x, y, z] of vis) {
    const w = mine.get(h), sc = (0.5 + 0.5 * z) * U * (w ? 1.5 : 1), f = fl.v[h];
    const bw = 6.5 * sc, d = 2.6 * sc, fh = 2.3 * sc, hgt = 2.4 * sc + Math.min(f, 34) * fh;
    const front = w ? w.color : '#fff6e6', side = w ? shade(w.color, -0.3) : '#e2cfae', roof = w ? shade(w.color, 0.35) : '#e46b4f';
    ctx.fillStyle = 'rgba(20,40,20,0.25)'; ctx.beginPath(); ctx.ellipse(x + d * 0.5, y + 0.6 * sc, bw * 0.8, bw * 0.28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = side; ctx.beginPath(); ctx.moveTo(x + bw / 2, y); ctx.lineTo(x + bw / 2 + d, y - d * 0.6); ctx.lineTo(x + bw / 2 + d, y - hgt - d * 0.6); ctx.lineTo(x + bw / 2, y - hgt); ctx.fill();
    ctx.fillStyle = front; ctx.fillRect(x - bw / 2, y - hgt, bw, hgt);
    ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(x - bw / 2, y - hgt); ctx.lineTo(x + bw / 2, y - hgt); ctx.lineTo(x + bw / 2 + d, y - hgt - d * 0.6); ctx.lineTo(x - bw / 2 + d, y - hgt - d * 0.6); ctx.fill();
    if (fh > 2.2) { ctx.fillStyle = w ? 'rgba(0,0,0,0.22)' : 'rgba(120,90,60,0.28)'; const nf = Math.floor(Math.min(f, 34)); for (let j = 1; j <= nf; j++) ctx.fillRect(x - bw / 2, y - 2.4 * sc - j * fh, bw, Math.max(0.6, 0.5 * sc)); }
    ctx.lineWidth = Math.max(0.6, 0.9 * U * (w ? 1.6 : 1)); ctx.strokeStyle = 'rgba(5,6,12,0.55)'; ctx.strokeRect(x - bw / 2, y - hgt, bw, hgt);
  }
  // golden balls and storms
  const M = P.M, GOLD = P.world.gold;
  for (let i = 0; i < M; i++) {
    const [x, y, z] = g.pr(s.p, i * 3); if (z < 0.02 || !inside(x, y, 30 * U)) continue;
    const fade = Math.min(1, (now - born[i]) / 0.35, z * 6), sc = (0.55 + 0.45 * z) * U;
    ctx.globalAlpha = Math.max(0, fade);
    if (i < GOLD) {
      const gl = ctx.createRadialGradient(x, y, 0, x, y, 14 * sc); gl.addColorStop(0, 'rgba(255,230,110,0.95)'); gl.addColorStop(1, 'rgba(255,200,40,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, 14 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFC21A'; ctx.beginPath(); ctx.arc(x, y, 5.6 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 1.2 * sc; ctx.strokeStyle = '#8a5a00'; ctx.stroke();
      ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.arc(x - 1.5 * sc, y - 1.6 * sc, 1.5 * sc, 0, Math.PI * 2); ctx.fill();
    } else {
      const r = P.world.rb * R * 1.25 * Math.max(0.6, z);
      ctx.fillStyle = 'rgba(40,44,70,0.28)'; ctx.beginPath(); ctx.arc(x + 2 * sc, y + 3 * sc, r * 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a4f72';
      ctx.beginPath(); ctx.arc(x - r * 0.45, y + r * 0.1, r * 0.62, 0, Math.PI * 2); ctx.arc(x + r * 0.42, y + r * 0.12, r * 0.58, 0, Math.PI * 2); ctx.arc(x, y - r * 0.25, r * 0.72, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b7199'; ctx.beginPath(); ctx.arc(x - r * 0.1, y - r * 0.42, r * 0.38, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.moveTo(x + r * 0.1, y + r * 0.2); ctx.lineTo(x - r * 0.18, y + r * 0.75); ctx.lineTo(x + r * 0.04, y + r * 0.7); ctx.lineTo(x - r * 0.1, y + r * 1.15); ctx.lineTo(x + r * 0.32, y + r * 0.5); ctx.lineTo(x + r * 0.1, y + r * 0.55); ctx.closePath(); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // what just happened
  for (const e of fx) {
    const [x, y, z] = g.pr(H, e.house * 3); if (z <= 0.02) continue;
    const a = (now - e.t0) / (e.big ? 1.8 : 0.8); if (a < 0 || a > 1) continue;
    const sc = (0.5 + 0.5 * z) * U * (e.big ? 1.7 : 1);
    ctx.globalAlpha = (1 - a) * (e.big ? 1 : 0.8);
    ctx.lineWidth = (e.big ? 5 : 2.2) * sc * (1 - a) + 1; ctx.strokeStyle = e.gold ? '#ffd23a' : '#3b3f63';
    ctx.beginPath(); ctx.arc(x, y - 4 * sc, (e.big ? 6 + 34 * Math.sqrt(a) : 4 + 13 * Math.sqrt(a)) * sc, 0, Math.PI * 2); ctx.stroke();
    if (e.text) {
      ctx.font = `800 ${Math.round((e.big ? 40 : 18) * TS)}px ${FONT}`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      const ty = y - (e.big ? 60 : 26) * sc - 20 * TS - a * 40 * TS;
      ctx.lineWidth = (e.big ? 7 : 4) * TS; ctx.strokeStyle = '#05060c'; ctx.strokeText(e.text, x, ty);
      ctx.fillStyle = e.gold ? '#ffd23a' : e.color; ctx.fillText(e.text, x, ty);
    }
  }
  ctx.globalAlpha = 1;
  // the night side and the rim
  const lim = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.2, cx, cy, R * 1.02);
  lim.addColorStop(0, 'rgba(255,255,240,0.10)'); lim.addColorStop(0.7, 'rgba(0,30,40,0)'); lim.addColorStop(1, 'rgba(0,40,60,0.38)');
  ctx.fillStyle = lim; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  ctx.restore();
  ctx.lineWidth = 4 * TS; ctx.strokeStyle = '#05060c'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

