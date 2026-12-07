// test-web.ts - the web page's history must be the video's history, also after rewinding.   node test-web.ts
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { runVariant } from './run.ts';
import { tierOf } from './sim.ts';
import type { World as Island } from './sim.ts';
import sim from './web.ts';
import { Timeline } from '../site/timeline.ts';

const hash = (t: Timeline<Island>, upto: number) => { const h = createHash('sha1'); for (let y = 0; y <= upto; y++) h.update(t.frames[y].cells); return h.digest('hex'); };
for (const [id, exp, name, seed] of [['story', 'STORY', 'main', 1], ['story', 'STORY', 'main', 7], ['five', 'E4', 'all', 3], ['mirror', 'E2', 'one-mirror', 8]] as const) {
  const world = sim.worlds.find((w) => w.id === id)!;
  const t = new Timeline(sim.open(world, seed), world);
  t.reach(world.until);
  let years = 0;
  await runVariant(exp, name, seed, { years: String(world.until + 1) }, { onYear: (w) => {
    const y = w.year - 1, f = t.frames[y];
    for (let i = 0; i < w.landCells.length; i++) {
      const c = w.landCells[i], want = w.strat[c] ? w.strat[c] | (tierOf(w.P, w.wealth[c]) << 4) : 0;
      if (f.cells[i] !== want) assert.fail(`${id} seed ${seed}: year ${y}, plot ${c} differs`);
    }
    years++;
  } });
  assert.equal(years, world.until + 1);
  console.log(`ok  ${id} seed ${seed}: ${years} years, every plot equal to run.ts`);
}

const world = sim.worlds[0], fresh = () => new Timeline(sim.open(world, 1), world);
const a = fresh(); a.reach(1099); const original = hash(a, 1099);
// look around in the past, then carry on
a.inspect(83, 65 + 35 * 120); a.inspect(540, 60 + 40 * 120); a.reach(1150); assert.equal(hash(a, 1099), original);
console.log('ok  looking into the past changes nothing; Greg in year 83:', JSON.stringify(a.inspect(83, 4265)!.rows));
// change something and take it back
a.addEdit({ y: 333, t: 'drop', kind: 3, cell: 4265, n: 10 }); a.reach(1099); const changed = hash(a, 1099); assert.notEqual(changed, original);
a.addEdit({ y: 77, t: 'rule', key: 'cost', v: 1 }); a.reach(400); a.removeEdit(0); a.reach(1099); assert.equal(hash(a, 1099), changed);
a.removeEdit(0); a.reach(1099); assert.equal(hash(a, 1099), original);
a.toggleAct(0); a.reach(1099); console.log('ok  without Greg, year 400:', a.frames[400].count.slice(1).join(' ')); a.toggleAct(0); a.reach(1099); assert.equal(hash(a, 1099), original);
console.log('ok  every change can be undone exactly');
// the same changes made in another order (a shared link) give the same history
const b = fresh(), c = fresh();
b.reach(700); b.addEdit({ y: 600, t: 'drop', kind: 2, cell: 4265, n: 10 }); b.reach(900); b.addEdit({ y: 100, t: 'drop', kind: 0, cell: 4265, n: 100 }); b.reach(1099);
c.addEdit({ y: 100, t: 'drop', kind: 0, cell: 4265, n: 100 }); c.addEdit({ y: 600, t: 'drop', kind: 2, cell: 4265, n: 10 }); c.reach(1099);
assert.equal(hash(b, 1099), hash(c, 1099));
console.log('ok  a shared link replays the same history');
// nobody left, everything switched on
const e = new Timeline(sim.open(sim.worlds[3], 1), sim.worlds[3]); e.reach(20); e.addEdit({ y: 20, t: 'drop', kind: 1, cell: 4265, n: 1 }); e.reach(80);
const k = fresh(); k.addEdit({ y: 0, t: 'drop', kind: 0, cell: 4265, n: 5043 }); k.reach(1099);
console.log('ok  empty island then one Saint:', e.frames[80].count[1], 'families after 60 years; everyone killed in year 0:', k.frames[100].count.slice(1).join(' '));
console.log('original history', original);
