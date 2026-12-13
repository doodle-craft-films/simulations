// test-page.ts - the page as the viewer reads it: both plates' money and floors after every gust, against duel.ts run on its own
// and against the video's lives (lives.json, when the film folder is next to this repo); then the verdict bar (the video's
// number for a pair from the video, a finished count for any other pair).   node talent-vs-luck/test-page.ts
// Needs Google Chrome (headless, driven over the DevTools protocol; Node 22+ has WebSocket). Builds the page and serves it itself.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { build } from '../build.ts';
import { GU, floors, life, makePlanet, parseWorld } from './duel.ts';
import { CAST, setup, toLink } from './match.ts';
import type { Person } from './match.ts';
import { money } from './web.ts';

const HERE = import.meta.dirname, SITE = path.join(HERE, '..', '_site');
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const LIVES = path.join(HERE, '..', '..', 'talent-vs-luck', 'public', 'film', 'data', 'lives.json');
const world = parseWorld(fs.readFileSync(path.join(HERE, 'web', 'world19.bin')));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

await build();
const server = http.createServer((q, r) => {
  const p = path.normalize(decodeURIComponent(new URL(q.url!, 'http://x').pathname)), f = path.join(SITE, p === '/' ? 'index.html' : p);
  if (!f.startsWith(SITE) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream' }).end(fs.readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const port = (server.address() as { port: number }).port, dbg = 9300 + Math.floor(Math.random() * 500);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tvl-chrome-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${dbg}`, `--user-data-dir=${dir}`, '--window-size=1920,1080', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
let ws: WebSocket | null = null;
for (let i = 0; i < 60 && !ws; i++) { try { const p = ((await (await fetch(`http://127.0.0.1:${dbg}/json`)).json()) as { type: string; webSocketDebuggerUrl: string }[]).find((t) => t.type === 'page'); if (p) ws = new WebSocket(p.webSocketDebuggerUrl); } catch { /* not up yet */ } if (!ws) await sleep(200); }
await new Promise((r) => ws!.addEventListener('open', r));
let id = 0; const pend = new Map<number, (m: { result?: { result?: { value?: unknown } } }) => void>();
ws!.addEventListener('message', (e) => { const m = JSON.parse(String(e.data)); if (m.id && pend.has(m.id)) { pend.get(m.id)!(m); pend.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') console.log('page error:', m.params.exceptionDetails.exception?.description); });
const send = (method: string, params = {}) => new Promise<{ result?: { result?: { value?: unknown } } }>((r) => { const i = ++id; pend.set(i, r); ws!.send(JSON.stringify({ id: i, method, params })); });
const val = async <T>(expression: string) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value as T;
await send('Runtime.enable');

type Read = { A: string; B: string; result: string; towerA: number; towerB: number; two: boolean };
/** what the panels say: money and floors */
const panel = (t: string) => { const m = /(\$[\d,.]+[MB]?)/.exec(t), f = /(\d+) floors/.exec(t); return [m?.[1], Number(f?.[1])] as const; };

async function check(name: string, link: string, expect: { a: number[]; b: number[] }) {
  await val('delete globalThis.tvlTest');   // the last page's hook must not answer for this one
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/#talent-vs-luck?${link}&test=1` });
  for (let i = 0; i < 100 && !(await val<boolean>('!!globalThis.tvlTest?.ready()')); i++) await sleep(100);
  let first = '';
  for (let k = 0; k <= GU; k++) {
    const r = await val<Read>(`globalThis.tvlTest.at(${k})`);
    for (const [side, text, want, tower] of [['A', r.A, expect.a[k], r.towerA], ['B', r.B, expect.b[k], r.towerB]] as const) {
      const [m, f] = panel(text);
      assert.equal(m, money(want), `${name}, year ${2 * k}, ${side}'s plate: ${JSON.stringify(text)}, expected ${money(want)}`);
      assert.equal(f, floors(want), `${name}, year ${2 * k}, ${side}'s floors`);
      assert.ok(Math.abs(tower - Math.log2(want / 312.5)) < 1e-9, `${name}, year ${2 * k}, ${side}'s tower on the planet: ${tower} floors`);
    }
    if (k === GU) first = r.result.split('\n')[0];
  }
  const a = expect.a[GU], b = expect.b[GU];
  console.log(`ok  ${name}: both panels and both towers right after all 21 moments; year 40 ${money(a)} vs ${money(b)}; "${first}"`);
}

/** expected money after every gust (index 0 = day one), from duel.ts alone: the planet's builds, the player's index */
const track = (builds: string[], c: number, rot: number, future: number) => { const P = makePlanet(world, builds, rot), L = life(P, future), p = P.builds[c].person; return [P.m0[p], ...L.map((s) => s.m[p])]; };
const lives = fs.existsSync(LIVES) ? (JSON.parse(fs.readFileSync(LIVES, 'utf8')) as { lives: Record<string, { builds: string; future: number; rot: number; people: { build: string; start: number }[]; gusts: { builds: { m: number }[] }[] }> }).lives : null;
const fromLives = (scene: string, build: string) => { const L = lives![scene], i = L.people.findIndex((p) => p.build === build); return [L.people[i].start, ...L.gusts.map((g) => g.builds[i].m)]; };

const who = (n: string): Person => CAST.find((c) => c.name === n)!.p;
const linkOf = (A: Person, B: Person, f: number, rot: number, c = '') => `a=${toLink(A)}&b=${toLink(B)}&f=${f}&s=${rot + 1}${c ? `&c=${c}` : ''}`;
// 1. the video's lives (lives.json scenes): A, B, the future, the street, and the film's planet for the first ones (c=F)
const LIFE: [string, string, string, number, number, string][] = [
  ['maya_duel', 'The Lucky One', 'Maya', 695038, 0, 'F'], ['maya_duel_alt', 'The Lucky One', 'Maya', 695039, 0, 'F'], ['cold_old', 'The Lucky One', 'Maya', 771378, 0, 'F'],
  ['gambler', 'The Lucky One', 'The Gambler', 488108, 0, 'F'], ['gambler_best', 'The Lucky One', 'The Gambler', 12676, 2, ''], ['shield_comfy', 'The Lucky One', 'The Shield', 709968, 0, 'F'],
  ['hardworker_chase', 'The Lucky One', 'The Hard Worker', 999789, 0, 'F'], ['richkid_storms', 'The Lucky One', 'The Rich Kid', 58510, 0, ''], ['mover', 'The Lucky One', 'The Mover', 843023, 0, ''],
  ['maya_moves', 'The Lucky Rich Kid', '', 313191, 0, ''],
];
for (const [scene, an, bn, f, rot, c] of LIFE) {
  const A = who(an), B = bn ? who(bn) : { t: 'PHGM', lucky: false }, s = setup(A, B, c || undefined);
  const a = track(s.a.builds, s.a.c, rot, f), b = track(s.b.builds, s.b.c, rot, f);
  if (lives) {
    const L = lives[scene];
    assert.equal(L.future, f); assert.equal(L.rot, rot);
    assert.deepEqual(a, fromLives(scene, s.a.builds[s.a.c]), `${scene}: duel.ts against lives.json, A`);
    assert.deepEqual(b, fromLives(scene, s.b.builds[s.b.c]), `${scene}: duel.ts against lives.json, B`);
  }
  await check(`${scene}: ${an} vs ${bn || 'Talent + Hard work + Gamble + Moves'}${lives ? ' (= lives.json)' : ''}`, linkOf(A, B, f, rot, c), { a, b });
}
// 2. both on the lucky street: two planets over the same winds
{
  const f = 488108, A = who('The Lucky Rich Kid'), B: Person = { t: 'G', lucky: true }, s = setup(A, B);
  assert.notEqual(s.a.builds.join(), s.b.builds.join());
  await check('Gamble + Lucky street vs the Lucky Rich Kid (two planets, the same winds)', linkOf(A, B, f, 0), { a: track(s.a.builds, 0, 0, f), b: track(s.b.builds, 0, 0, f) });
}
// 3. a duel the video never ran, on an ordinary street
{
  const f = 123456, A = who('The Lucky One'), B: Person = { t: 'PHG', lucky: false }, s = setup(A, B);
  await check('Talent + Hard work + Gamble vs the Lucky One, street 4', linkOf(A, B, f, 3), { a: track(s.a.builds, s.a.c, 3, f), b: track(s.b.builds, s.b.c, 3, f) });
}
// 4. the verdict bar: the video's own number for a pair from the video; a finished count for a pair it never ran
type Verdict = { text: string; counting: boolean; done: boolean };
const verdict = async (link: string, wait: number) => {
  await val('delete globalThis.tvlTest');   // the last page's hook must not answer for this one
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/#talent-vs-luck?${link}&test=1` });
  for (let i = 0; i < 100 && !(await val<boolean>('!!globalThis.tvlTest?.ready()')); i++) await sleep(100);
  let v = await val<Verdict>('globalThis.tvlTest.verdict()');
  for (let i = 0; i < wait * 4 && !v.done; i++) { await sleep(250); v = await val<Verdict>('globalThis.tvlTest.verdict()'); }
  return v;
};
{
  const v = await verdict(linkOf(who('The Lucky One'), who('Maya'), 1, 0), 5);
  assert.ok(v.done && /Lucky One ends richer in 76\.1% of lives, Maya in 23\.9%/.test(v.text) && /From the video/.test(v.text), `the video's number: ${JSON.stringify(v.text)}`);
  console.log(`ok  verdict for a pair from the video: "${v.text.split('\n').slice(1).join(' ')}"`);
  const t0 = Date.now(), w = await verdict(linkOf(who('The Lucky Rich Kid'), { t: 'RG', lucky: true }, 1, 0), 120), m = /in (\d+)% of lives, the Lucky Rich Kid in (\d+)%/.exec(w.text);
  assert.ok(w.done && m && Number(m[1]) >= 90 && Number(m[1]) <= 99, `the secret combination's count: ${JSON.stringify(w.text)}`);
  console.log(`ok  verdict counted live in ${Math.round((Date.now() - t0) / 1000)} s: "${w.text.split('\n').slice(1).join(' ')}"`);
}
ws!.close(); chrome.kill(); server.close(); await sleep(300); fs.rmSync(dir, { recursive: true, force: true });
console.log(lives ? 'ok  every life from the video also equals lives.json, gust by gust' : '..  lives.json not found: checked against duel.ts only');
