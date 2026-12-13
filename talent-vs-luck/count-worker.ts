// count-worker.ts - a Web Worker of the page's "who wins more often?": builds the duel's planets for its streets, then counts
// groups of lives on request (count.ts). web.ts imports this file only so the build ships it; it does nothing outside a worker.
import { parseWorld } from './duel.ts';
import { countJob, counter } from './count.ts';
import type { Counter } from './count.ts';
import type { Side } from './match.ts';

export const COUNT_WORKER = 'count-worker.js';
type Msg = { init: { world: ArrayBuffer; a: Side; b: Side; rots: number[] } } | { rot: number; from: number; count: number };

const scope = globalThis as unknown as { WorkerGlobalScope?: unknown; onmessage: ((e: MessageEvent<Msg>) => void) | null; postMessage: (m: unknown) => void };
if (typeof scope.WorkerGlobalScope !== 'undefined') {
  const ks = new Map<number, Counter>();
  let init: Extract<Msg, { init: unknown }>['init'] | null = null, w: ReturnType<typeof parseWorld> | null = null;
  scope.onmessage = (e) => {
    const m = e.data;
    if ('init' in m) { init = m.init; w = parseWorld(m.init.world); scope.postMessage({ ready: true }); return; }
    let k = ks.get(m.rot);
    if (!k) { k = counter(w!, init!.a, init!.b, m.rot); ks.set(m.rot, k); }
    scope.postMessage({ tally: countJob(k, m.from, m.count) });
  };
}
