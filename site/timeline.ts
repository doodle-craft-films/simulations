// timeline.ts - a history you can rewind, change and share.
// Every year is recorded. The full state is kept every SAVE years, so any year can be restored and simulated on from there.
import type { Edit, Frame, Model, World } from './types.ts';

export const SAVE = 50, MAX_YEAR = 3000;

export class Timeline<S> {
  frames: Frame[] = [];
  edits: Edit[] = [];
  off = new Set<number>();              // scripted events the viewer switched off
  model: Model<S>;
  world: World;
  private saves: unknown[] = [];        // saves[k] = the state before year k * SAVE
  private s: S;
  private next = 0;                     // the year `s` simulates next

  constructor(model: Model<S>, world: World) {
    this.model = model; this.world = world;
    this.s = model.start();
    this.saves[0] = model.save(this.s);
  }
  /** the last recorded year, -1 = nothing yet */
  get last() { return this.frames.length - 1; }

  private advance() {
    const y = this.next;
    this.world.acts.forEach((a, i) => { if (a.year === y && !this.off.has(i)) this.model.act(this.s, i); });
    this.model.step(this.s);
    for (const e of this.edits) if (e.y === y) this.model.edit(this.s, e);
    this.next++;
    if (y === this.frames.length) this.frames.push(this.model.record(this.s));
    const k = this.next / SAVE;
    if (Number.isInteger(k) && this.saves[k] === undefined) this.saves[k] = this.model.save(this.s);
  }
  /** put the state at the end of year y (y = -1: before the start) */
  private seek(y: number) {
    let k = Math.min(Math.floor((y + 1) / SAVE), this.saves.length - 1);
    while (this.saves[k] === undefined) k--;
    if (this.next > y + 1 || this.next < k * SAVE) { this.s = this.model.load(this.saves[k]); this.next = k * SAVE; }
    while (this.next <= y) this.advance();
  }
  /** simulate up to year y, for at most `ms`; true when it is there */
  reach(y: number, ms = Infinity): boolean {
    const t = performance.now();
    while (this.last < y) {
      if (this.next !== this.frames.length) this.seek(this.last);
      this.advance();
      if (performance.now() - t > ms) return this.last >= y;
    }
    return true;
  }
  inspect(y: number, cell: number) { this.seek(Math.min(y, this.last)); return this.model.inspect(this.s, cell); }

  /** history is no longer valid from year y on */
  private cut(y: number) {
    this.frames.length = Math.min(this.frames.length, y);
    this.saves.length = Math.min(this.saves.length, Math.floor(y / SAVE) + 1);
    if (this.next > y) { this.next = Infinity; this.seek(y - 1); }
  }
  addEdit(e: Edit) {
    // a rule moved twice in the same year is one change
    const same = e.t === 'rule' ? this.edits.findIndex((o) => o.t === 'rule' && o.y === e.y && o.key === e.key) : -1;
    if (same >= 0) this.edits.splice(same, 1);
    const at = this.edits.findIndex((o) => o.y > e.y);
    this.edits.splice(at < 0 ? this.edits.length : at, 0, e);
    this.cut(e.y);
  }
  removeEdit(i: number) { const [e] = this.edits.splice(i, 1); this.cut(e.y); }
  toggleAct(i: number) { if (!this.off.delete(i)) this.off.add(i); this.cut(this.world.acts[i].year); }
  /** the first year that differs from the untouched history */
  get changedFrom() { return Math.min(Infinity, ...this.edits.map((e) => e.y), ...[...this.off].map((i) => this.world.acts[i].year)); }
}
