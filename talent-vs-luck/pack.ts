// pack.ts - the full runs (results/*.json, made by full.ts) shrunk to what the page shows -> web/film-results.json
//   node talent-vs-luck/pack.ts
import fs from 'node:fs';
import path from 'node:path';
import { COMPANIES } from './film.ts';

const R = path.join(import.meta.dirname, 'results'), out: Record<string, unknown> = {};
for (const co of COMPANIES) {
  const f = path.join(R, `${co.id}.json`);
  if (!fs.existsSync(f)) continue;
  const res = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (res.builds !== co.builds) throw new Error(`${f} is for ${res.builds}, not ${co.builds}`);
  out[co.id] = { builds: res.builds, rot: res.rotations.map((r: { rot: number; n: number; beat: number[]; any: number }) => ({ rot: r.rot, n: r.n, beat: r.beat, any: r.any })) };
  console.log(`${co.id}: ${res.rotations.length} of 12 rotations`);
}
fs.writeFileSync(path.join(import.meta.dirname, 'web', 'film-results.json'), JSON.stringify(out));
