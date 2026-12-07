// state.ts - save / restore the full world in Node (for branching histories).
import { serialize, deserialize } from 'node:v8';
import { makeRng } from './sim.ts';
import type { World } from './sim.ts';

export function snapshot(w: World): Buffer {
  const { rnd, ...rest } = w;
  return serialize(rest);
}
export function restore(buf: Buffer, seed: number): World {
  const o = deserialize(buf) as World;
  o.rnd = makeRng(seed); o.seed = seed;
  return o;
}
