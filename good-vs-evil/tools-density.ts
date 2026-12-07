// tools-density.ts - why random fills use 20% density: thieves scattered at 20-50% density, first two years (seed 1)
import { DEFAULTS, makeWorld, step, THIEF } from './sim.ts';
import { fill, ALL } from './exp.ts';
for (const dens of [0.2, 0.3, 0.4, 0.5]) {
  const w = makeWorld({ ...DEFAULTS }, 1);
  fill(w, dens, [THIEF]);
  const p0 = w.count[THIEF]; step(w); step(w);
  console.log('dens', dens, 'start', p0, 'year1 hunger', w.hist[0].hunger, 'year2 hunger', w.hist[1].hunger, 'pop2', w.hist[1].pop);
}
