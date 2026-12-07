// replay-read.ts - reference reader for replay.bin.gz (every plot, every year), plus a tiny inspector.
//   node replay-read.ts <replay.bin.gz> [year] [x y]     -> header summary, counts that year, the 3x3 around (x, y)
import fs from 'node:fs';
import zlib from 'node:zlib';

export type Replay = {
  header: { W: number; H: number; years: number; land: number[]; strategies: string[]; tiers: number[]; [k: string]: unknown };
  // per year, per land cell (in header.land order)
  at: (year: number, i: number) => { strat: number; tier: number; age: number; wealthByte: number; dyn: number };
};

export function readReplay(file: string): Replay {
  const buf = zlib.gunzipSync(fs.readFileSync(file));
  if (buf.subarray(0, 4).toString() !== 'GVE1') throw new Error('not a GVE1 replay');
  const hl = buf.readUInt32LE(4);
  const header = JSON.parse(buf.subarray(8, 8 + hl).toString());
  const L = header.land.length, wide = String(header.planes[3]).includes('u32');
  const frame = L * 3 + L * (wide ? 4 : 2);
  const base = 8 + hl;
  return {
    header,
    at: (y, i) => {
      const o = base + y * frame;
      const st = buf[o + i];
      return { strat: st & 15, tier: st >> 4, age: buf[o + L + i], wealthByte: buf[o + 2 * L + i], dyn: wide ? buf.readUInt32LE(o + 3 * L + i * 4) : buf.readUInt16LE(o + 3 * L + i * 2) };
    },
  };
}
// wealth from the byte: 2^(byte/16) - 1 (about 4% resolution)
export const wealthOf = (b: number) => Math.pow(2, b / 16) - 1;

const isMain = process.argv[1] && process.argv[1].endsWith('replay-read.ts');
if (isMain) {
  const [file, ys, xs, yys] = process.argv.slice(2);
  const r = readReplay(file);
  const h = r.header, L = h.land.length;
  console.log(`replay ${h.W}x${h.H}, ${L} land cells, ${h.years} years`);
  const y = Number(ys ?? h.years - 1);
  const counts = new Array(6).fill(0);
  for (let i = 0; i < L; i++) counts[r.at(y, i).strat]++;
  console.log(`year ${y}:`, h.strategies.map((n, k) => `${n} ${counts[k]}`).join(', '));
  if (xs !== undefined) {
    const idx = new Map(h.land.map((c, i) => [c, i]));
    for (let dy = -1; dy <= 1; dy++) {
      const row: string[] = [];
      for (let dx = -1; dx <= 1; dx++) {
        const c = (Number(yys) + dy) * h.W + Number(xs) + dx, i = idx.get(c);
        if (i === undefined) { row.push('sea'.padEnd(26)); continue; }
        const a = r.at(y, i);
        row.push(`${h.strategies[a.strat]} t${a.tier} age${a.age} w${Math.round(wealthOf(a.wealthByte))} d${a.dyn}`.padEnd(26));
      }
      console.log(row.join(' | '));
    }
  }
}
