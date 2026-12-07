// tools-front.ts - E3 border: where the front stands (median over 100 seeds). First: ./batch.sh E3 border-mirror and ./batch.sh E3 border-saint
import fs from 'node:fs';
import { makeIsland, DEFAULTS } from './sim.ts';
const land = makeIsland(120, 80, DEFAULTS.mapSeed);
const col = new Array(120).fill(0); for (let i = 0; i < land.length; i++) if (land[i]) col[i % 120]++;
const frontX = (n: number) => { let acc = 0; for (let x = 119; x >= 0; x--) { acc += col[x]; if (acc >= n) return x; } return 0; };
for (const [v, k] of [['border-mirror', 'MIRROR'], ['border-saint', 'SAINT']]) {
  const xs: number[][] = [];
  for (let s = 1; s <= 100; s++) { const d = JSON.parse(fs.readFileSync(`./runs/E3/${v}/seeds/seed-${s}.json`, 'utf8')); xs.push([300, 310, 325, 350, 400, 450, 500].map((y) => frontX(d.series[k][y]))); }
  const med = (a: number[]) => a.slice().sort((p, q) => p - q)[Math.floor(a.length / 2)];
  console.log(v, 'front column (median over 100 seeds) at years 300,310,325,350,400,450,500:', [0, 1, 2, 3, 4, 5, 6].map((i) => med(xs.map((r) => r[i]))).join(', '));
}
