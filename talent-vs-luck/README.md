# Talent vs Luck

1,000 people on a small planet, each in the house they were born in, each holding a net (the more talent, the bigger the net).
The wind carries golden balls (catch one: money x2, one floor more) and storms (half your money, one floor less). Every 2 years
the wind over the whole planet blows one of two ways: 20 gusts in a 40-year life, 2^20 = 1,048,576 futures. The Lucky One has an
average net on one of the luckiest streets; can talent, gambling, a shield, hard work, money or moving house beat him?

| file | what |
|---|---|
| `duel.c` | the video's simulation, unchanged (its header explains every trait and mode) |
| `duel.ts` | the same simulation in TypeScript, line for line (the page, its workers and the tools run it) |
| `web/world19.bin` | day one, the same in every future: the houses, the nets, where every ball and storm starts |
| `jobs.ts` | the full run cut into 256 jobs, counted like duel.c |
| `web.ts`, `view.ts`, `match.ts` | the page: pick A and B (someone from the video, or any mix of traits and the lucky street), watch one life of both side by side, and who ends richer more often. Pairs from the video live on the video's own planet and show its exact number |
| `count.ts` (+ `count-worker.ts`) | "who ends richer more often" for any other pair: random lives on all 12 ordinary streets in Web Workers, in groups of 4 that share their first 18 winds; stops at give or take 0.35 points or 16,000 lives |
| `film.ts` | the numbers the video quotes, and which builds shared the planet for each |
| `full.ts` (+ `full-worker.ts`), `pack.ts` | every future in every house rotation on Node (4 threads) -> `results/`, then `web/film-results.json` |
| `test-page.ts` | the page in headless Chrome: both plates' money and floors and both towers after every gust, for the 10 lives from the video (= lives.json), a lucky-street pair and a new duel; the verdict bar (the video's number, a live count) |
| `test-count.ts` | count.ts against the video's full runs (Maya, the Gambler, the Rich Kid): within 3 standard errors of every life's number |
| `test-web.ts` | duel.ts against duel.c: every gust of many futures, part of the full run, and the full runs against the video's numbers |

```bash
node talent-vs-luck/test-web.ts            # needs clang (compiles duel.c)
node talent-vs-luck/test-page.ts           # needs Google Chrome
node talent-vs-luck/test-count.ts          # about 2 minutes on one thread
node talent-vs-luck/full.ts A "L@140,O,OM,P,PM,G,S,H,R" ANY=3,5,6,7    # ~5 min per rotation on 4 threads, 12 rotations
node talent-vs-luck/pack.ts
```
