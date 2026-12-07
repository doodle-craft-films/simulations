// gfx.ts - pictures with no libraries: a tiny PNG encoder, a 3x5 pixel font, island frames and charts.
import { deflateSync } from 'node:zlib';
import { NS, NAMES, tierOf } from './sim.ts';
import type { World, YearStats } from './sim.ts';

export const COLORS: number[][] = [
  [0, 0, 0],
  [242, 201, 76],   // SAINT gold
  [214, 48, 49],    // THIEF red
  [52, 120, 219],   // MIRROR blue
  [142, 68, 173],   // GRUDGER purple
  [39, 174, 96],    // FORGIVER green
];
const SEA = [24, 52, 84], SHALLOW = [40, 86, 120], LAND = [196, 184, 140], BG = [18, 20, 26], FG = [235, 235, 235];

export type Img = { w: number; h: number; px: Uint8Array };
export const img = (w: number, h: number, c = BG): Img => {
  const px = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h; i++) { px[i * 3] = c[0]; px[i * 3 + 1] = c[1]; px[i * 3 + 2] = c[2]; }
  return { w, h, px };
};
export function rect(im: Img, x: number, y: number, w: number, h: number, c: number[]) {
  const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(im.w, Math.floor(x + w)), y1 = Math.min(im.h, Math.floor(y + h));
  for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
    const k = (j * im.w + i) * 3; im.px[k] = c[0]; im.px[k + 1] = c[1]; im.px[k + 2] = c[2];
  }
}

// ---------- PNG ----------
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (b: Uint8Array) => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type: string, data: Uint8Array): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, 'latin1'); Buffer.from(data).copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
export function png(im: Img): Buffer {
  const raw = Buffer.alloc((im.w * 3 + 1) * im.h);
  for (let y = 0; y < im.h; y++) { raw[y * (im.w * 3 + 1)] = 0; Buffer.from(im.px.buffer, im.px.byteOffset + y * im.w * 3, im.w * 3).copy(raw, y * (im.w * 3 + 1) + 1); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(im.w, 0); ihdr.writeUInt32BE(im.h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array(0))]);
}

// ---------- 3x5 font ----------
const F: Record<string, string> = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111',
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', ' ': '000000000000000', '-': '000000111000000', '.': '000000000000010', ':': '000010000010000',
  '%': '101001010100101', '/': '001001010100100', '(': '010100100100010', ')': '010001001001010', ',': '000000000010100',
  '=': '000111000111000', '+': '000010111010000',
};
export function text(im: Img, s: string, x: number, y: number, scale: number, c = FG) {
  for (const ch of s.toUpperCase()) {
    const g = F[ch] ?? F[' '];
    for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === '1') rect(im, x + i * scale, y + j * scale, scale, scale, c);
    x += 4 * scale;
  }
}
export const textW = (s: string, scale: number) => s.length * 4 * scale - scale;

// ---------- island frame ----------
// Each household is a square in its strategy's colour; its size grows with wealth (hut, house, town house, tower).
export const SCALE = 8, BAR = 48;
export function frame(w: World, totalYears: number, title = ''): Img {
  const S = SCALE, im = img(w.W * S, w.H * S + BAR);
  for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) {
    const c = y * w.W + x;
    if (!w.land[c]) {
      let coast = false;
      for (let dy = -1; dy <= 1 && !coast; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < w.W && ny < w.H && w.land[ny * w.W + nx]) { coast = true; break; }
      }
      rect(im, x * S, y * S, S, S, coast ? SHALLOW : SEA);
      continue;
    }
    rect(im, x * S, y * S, S, S, LAND);
    const s = w.strat[c];
    if (!s) continue;
    const t = tierOf(w.P, w.wealth[c]);
    const sz = [4, 6, 8, 8][t], off = (S - sz) / 2;
    rect(im, x * S + off, y * S + off, sz, sz, COLORS[s]);
    if (t === 3) rect(im, x * S + 3, y * S + 3, 2, 2, [255, 255, 255]);
  }
  yearBar(im, w.year - 1, totalYears, w.count, title);
  return im;
}

function yearBar(im: Img, year: number, total: number, count: number[], title: string) {
  const y0 = im.h - BAR;
  rect(im, 0, y0, im.w, BAR, BG);
  const label = `YEAR ${String(Math.max(0, year)).padStart(4, ' ')}`;
  text(im, label, 10, y0 + 10, 4);
  const bx = 10 + textW(label, 4) + 24, bw = im.w - bx - 12;
  const pop = count.reduce((a, b) => a + b, 0) - count[0];
  let x = bx;
  for (let s = 1; s < NS; s++) {
    const wpx = pop ? Math.round((count[s] / pop) * bw) : 0;
    rect(im, x, y0 + 8, wpx, 18, COLORS[s]); x += wpx;
  }
  rect(im, bx, y0 + 32, bw, 6, [60, 60, 70]);
  rect(im, bx, y0 + 32, Math.round(bw * Math.min(1, (year + 1) / total)), 6, [200, 200, 210]);
  if (title) text(im, title, bx, y0 + 40, 1, [150, 150, 160]);
}

// ---------- chart: households by strategy (stacked), and total wealth ----------
export function chart(hist: YearStats[], title: string, marks: { year: number; label: string }[] = []): Img {
  const Wd = 1200, Hd = 720, im = img(Wd, Hd);
  const L = 70, Rm = 20, T = 60, H1 = 400, G = 40, H2 = 160;
  const n = hist.length, xw = Wd - L - Rm;
  const X = (i: number) => L + (n <= 1 ? 0 : (i / (n - 1)) * xw);
  text(im, title, L, 16, 3);
  const maxPop = Math.max(1, ...hist.map((h) => h.pop));
  // stacked area, column by column
  for (let px = 0; px < xw; px++) {
    const i = Math.min(n - 1, Math.round((px / xw) * (n - 1)));
    let acc = 0;
    for (let s = 1; s < NS; s++) {
      const v = hist[i].count[s];
      const ya = T + H1 - (acc / maxPop) * H1, yb = T + H1 - ((acc + v) / maxPop) * H1;
      rect(im, L + px, yb, 1, ya - yb + 0.5, COLORS[s]); acc += v;
    }
  }
  rect(im, L - 2, T, 2, H1, FG); rect(im, L - 2, T + H1, xw + 2, 2, FG);
  text(im, String(maxPop), 4, T, 2); text(im, '0', 40, T + H1 - 10, 2);
  text(im, 'HOUSEHOLDS', L + 8, T + 6, 2, [255, 255, 255]);
  // wealth panel
  const y2 = T + H1 + G;
  const maxW = Math.max(1, ...hist.map((h) => h.total));
  for (let px = 0; px < xw; px++) {
    const i = Math.min(n - 1, Math.round((px / xw) * (n - 1)));
    const hgt = (hist[i].total / maxW) * H2;
    rect(im, L + px, y2 + H2 - hgt, 1, hgt, [200, 170, 90]);
  }
  rect(im, L - 2, y2, 2, H2, FG); rect(im, L - 2, y2 + H2, xw + 2, 2, FG);
  text(im, 'TOTAL WEALTH', L + 8, y2 + 4, 2);
  text(im, fmt(maxW), 4, y2 - 12, 2);
  // year ticks
  const step = n > 600 ? 100 : n > 250 ? 50 : n > 100 ? 25 : 10;
  for (let yv = 0; yv < n; yv += step) {
    rect(im, X(yv), y2 + H2 + 2, 1, 6, FG);
    text(im, String(yv), X(yv) - 4, y2 + H2 + 12, 2);
  }
  marks.forEach((m, i) => {
    rect(im, X(m.year), T, 1, H1 + G + H2, [255, 255, 255]);
    text(im, m.label, X(m.year) + 4, T + 24 + (i % 6) * 14, 2, [255, 255, 255]); // staggered so close marks stay readable
  });
  // legend
  let lx = L;
  for (let s = 1; s < NS; s++) {
    rect(im, lx, Hd - 22, 14, 14, COLORS[s]);
    text(im, NAMES[s], lx + 20, Hd - 20, 2); lx += 20 + textW(NAMES[s], 2) + 30;
  }
  return im;
}
export const fmt = (v: number) => v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(0) + 'K' : String(Math.round(v));
