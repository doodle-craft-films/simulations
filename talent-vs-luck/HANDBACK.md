# Talent vs Luck: hand-back (SIM, 2026-12-13)

**Status: recordable.** `node build.ts --serve` (in projects/simulations) -> http://localhost:4173/#talent-vs-luck. While the film
renders, add `&t=2` to the link (or `?t=2` after `#talent-vs-luck`) so "Run all" uses 2 worker threads instead of 4.

## How to run it
```bash
cd projects/simulations
node build.ts --serve          # http://localhost:4173, then "Talent vs Luck" (or http://localhost:4173/#talent-vs-luck)
node talent-vs-luck/test-web.ts            # the port against duel.c (needs clang); --quick for a short version
node good-vs-evil/test-web.ts              # still passes
```
For the recording: a 1920x1080 browser window, the page fits without scrolling. Space = play / pause. The mouse wheel or the
+ / − buttons zoom the planet (1 = the whole half facing us, default 2 = the street level; remembered).

## What is on the page
- **Play** (the default): one future. Two views of the same planet, each centred on one house: THE LUCKY ONE (left, gold) VS the
  challenger (right, in the build's colour). Houses grow and shrink one floor per doubling of money, every person's net is a
  circle (talent = its size; the two players' nets are filled), golden balls glow, storms are dark clouds with a bolt, the wind is
  drawn as white streaks with arrowheads that flow with the gust (the balls follow the same field). Catches and storms flash on
  the houses (big "+$10,000" / "−$5,000" on the two players). The top bar: the year (0-40), the gust and its way (across →,
  down ↓), the 20 winds of this future (click one to turn it: the future changes from that gust on), the future number and a
  dice. The bottom: the money race of the two over 40 years (log scale, a dot per catch and storm), play / year 0 / speed ½×-8×.
  Year 40 shows who ends richer and by how much.
- The side panel: the six builds (TALENT, THE GAMBLER, THE SHIELD, THE HARD WORKER, THE RICH KID, THE MOVER), the six trait
  toggles for combos (P G S H R M; G and S exclude each other, as in duel.c where S overrides G), the opponent (THE LUCKY ONE /
  THE LUCKY RICH KID), the video's number for this duel, the ordinary street (1-12) and **lives from the video** (10 presets:
  Maya's duel 695038 ends $320,000 / $160,000 as in lives.json, the other last gust, the Gambler's ride and best life, the Shield,
  the Hard Worker, the Rich Kid's three storms, the Mover, PHGM vs the Lucky Rich Kid; checked: same end money as lives.json).
- **All futures**: "Run all 1,048,576 futures" runs every future of this street live in Web Workers (min(4, cores − 1) threads),
  painting the million-futures map one pixel a future (gust 1 = left/right half, gust 2 = top/bottom, ...) in the winner's colour,
  with the share counting up, progress and time left. Hover a pixel to see its future number, click it to watch that future. The
  12 ordinary streets are listed (and drawn as bars at the bottom) with their shares and the average over all 12 = the video's
  number. About 4 minutes per street on the M4 (measured 240-270 s in headless Chrome while nothing else ran).
- **Lucky street** (LEAD, 2026-12-13): a 7th trait toggle "★ Lucky street" (house 140, duel.c's `@140`), combinable with
  every other trait, against either opponent. Both the challenger and the opponent then live in house 140, which duel.c can't
  hold in one run (a second `@140` just overwrites person 140), so the page runs **two planets over the same winds**: the
  opponent's (the video's company: A's tail against the Lucky One, B's tail `P,G,S,H,R,HS,HG,PH,PHS,PHG` against the Lucky Rich
  Kid) and a copy where the challenger takes house 140 with the same tail, compared future by future (money, then duel.c's floor
  tie-break). Both views then show house 140, each in its own copy, with the line "Both live in house 140: they can't share a
  house, so each lives it in its own copy of the same 40 years." Run all does the same per future (twice the work: ~8 min a
  street at 4 threads). Against the Lucky Rich Kid the All futures tab shows "The challenge: find a build that beats the Lucky
  Rich Kid in 95% of futures or more", and a "★ The 95% club" badge when a finished street gets there. No preset, label or
  text names the answer.
- **Rules**: the rules as the narrator says them, every trait, and why the numbers equal the video's.
- The home list gets a moving poster (the whole planet turning its gold and storms).
- Links: the address bar always holds the exact life (`#talent-vs-luck?b=PHGM&o=LRK&f=313191&s=1&c=C`).

## Live vs precomputed (point 3 of the brief)
The video's numbers are an average over **12 house rotations** x 1,048,576 futures (12,582,912 lives, duelrun.py), and each was
counted with the video's **company** on the planet (final_A: `L@140,O,OM,P,PM,G,S,H,R`, final_C, final_B: the other challengers'
nets catch balls too, which changes the numbers). One street (one rotation) takes ~4 min in the browser, so all 12 would take
~50 min. So:
- **live**: any build, one street at a time (the duel is always run in the video's company for that opponent; a build the video
  never ran joins the company at the end);
- **precomputed**: the video's companies, all 12 streets, by this same TypeScript code on Node (`full.ts`, 4 worker threads) ->
  `results/*.json` -> `web/film-results.json` (1-2 KB). The page marks those rows "video" and the ones run in the browser
  "live ✓"; a live street replaces the precomputed row.
- Checked: the browser's live run of the Gambler vs the Lucky One, street 1, gave 147,648 of 1,048,576 (14.08%) = the Node run's
  rotation 0, = the video's maps/gambler_vs_lucky rotation-0 share (14.08%).
- The Play tab's "lives from the video" use the company of lives.json (`L@140,P,G,S,H` for most), so they replay the video's
  lives exactly; anything you pick yourself uses the numbers' company.

## Test output (`node talent-vs-luck/test-web.ts --quick`, exit 0; the full version replays 6 random futures per company instead of 2)
Bit-exact: money is compared to all 17 digits after every gust, no tolerance needed (duel.c's own polynomial sine, the same
operation order, -ffp-contract=off). `node good-vs-evil/test-web.ts` still passes.
```
ok  L@140,O,OM,P,PM,G,S,H,R: 5 futures, every gust equal to duel.c (money to the last bit, golds, storms, houses, the richest)
ok  L@140,P,G,S,H: 6 futures, every gust equal to duel.c (money to the last bit, golds, storms, houses, the richest)
ok  R,O,P,G,S,H: 3 futures, every gust equal to duel.c (money to the last bit, golds, storms, houses, the richest)
ok  R@140,P,G,S,H,R,HS,HG,PH,PHS,PHG: 3 futures, every gust equal to duel.c (money to the last bit, golds, storms, houses, the richest)
ok  R@140,PR,PRH,PRHG,P,PM,PHGM: 3 futures, every gust equal to duel.c (money to the last bit, golds, storms, houses, the richest)
ok  R,P@140: 3 futures, every gust equal to duel.c (money to the last bit, golds, storms, houses, the richest)
ok  L@140,PHGM: 2 futures, every gust equal to duel.c (money to the last bit, golds, storms, houses, the richest)
ok  R@140,GS,HM,PRSM: 2 futures, every gust equal to duel.c (money to the last bit, golds, storms, houses, the richest)
ok  L@140,O: 2 futures, every gust equal to duel.c (money to the last bit, golds, storms, houses, the richest)
ok  PG@140,P,G,S,H,R,HS,HG,PH,PHS,PHG: 2 futures, every gust equal to duel.c (money to the last bit, golds, storms, houses, the richest)
ok  RG@140,P,G,S,H,R,HS,HG,PH,PHS,PHG: 2 futures, every gust equal to duel.c (money to the last bit, golds, storms, houses, the richest)
ok  L@140,O,OM,P,PM,G,S,H,R rot 0, 16384 futures: beats 437 59 4686 3444 3093 17 565 9014, at least one 6190, all 5: equal to duel.c
ok  PG@140 vs R@140 (two planets, the same winds), 16384 futures: wins 15172, equal to comparing duel.c's two runs future by future
ok  15 of 26 quoted numbers checked against full runs (results/*.json): all equal to 2 decimals
ok  33 lives replayed
```

## Full-run shares vs numbers.json
Every future, all 12 rotations (12,582,912 lives), by this TypeScript code on Node (`full.ts`, 4 threads, ~5 min a rotation):
| key | build (company) | page / full.ts | numbers.json |
|---|---|---|---|
| maya_vs_lucky | P (A) | 23.92% | 23.92 |
| gambler_vs_lucky | G (A) | 10.41% | 10.41 |
| shield_vs_lucky | S (A) | 3.00% | 3.0 |
| hardworker_vs_lucky | H (A) | 6.85% | 6.85 |
| richkid_vs_lucky | R (A) | 55.68% | 55.68 |
| average_vs_lucky | O (A) | 4.37% | 4.37 |
| mover_vs_lucky | OM (A) | 6.08% | 6.08 |
| maya_mover_vs_lucky | PM (A) | 28.59% | 28.59 |
| allfour_vs_lucky | any of P,G,S,H (A) | 34.19% | 34.19 |
| rich_maya_vs_lrk | PR (C) | 24.48% | 24.48 |
| rich_maya_work_vs_lrk | PRH (C) | 50.79% | 50.79 |
| rich_maya_all_vs_lrk | PRHG (C) | 64.07% | 64.07 |
| maya_mover_vs_lrk | PM (C) | 3.97% | 3.97 |
| maya_work_gamble_mover_vs_lrk | PHGM (C) | 40.59% | 40.59 |
| maya_vs_lrk_C | P (C) | 1.62% | 1.62 |
The medians equal final_A / final_C too (Lucky One $162,797, Maya $40,699, LRK $1,603,410, PHGM $510,911). The rotation-0 shares
equal the film's maps (Maya 11.15%, Gambler 14.08%, Shield 1.05%, Hard Worker 4.17%, Rich Kid 62.21%, Mover 4.36%).

## Lucky street vs LEAD's numbers (`pair.ts`, ROT=0, SAMPLE=16 = 65,536 futures, the same method and sample as LEAD's first check)
| build on house 140 | beats the Lucky Rich Kid | LEAD (rot 0, 1/16) | typical (median bin) |
|---|---|---|---|
| G@140 | 1.86% | 1.9% | $607,579 (LEAD $607,500) |
| PG@140 | 72.97% | 73.0% | $2,430,316 |
| HG@140 | 27.63% | 27.6% | $400,853 |
| PHG@140 | 39.93% | 39.9% | $400,853 |
| P@140 | 3.85% | 3.9% | $325,594 |
| PH@140 | 11.40% | 11.4% | $107,406 |
| RG@140 | 96.70% | 96.7% | $5,984,140 bin (LEAD $6,075,000, inside that bin) |
| L@140 | 0.00% | 0.0% | $162,797 |
| PRG@140 | 99.55% | (12 rotations, sampled: 99.57%) | $23,936,558 |
R@140's median here: $1,603,410 bin ($1,600,000). LEAD's final 12-rotation sampled numbers (RG@140 95.49%, G@140 2.07%,
PRG@140 99.57%, R@140 median $800,000) are another sample (rotation 0 at 1/16, 1-11 at 1/32), so they differ from these
rotation-0 numbers by rotation and sampling, as expected; the page's street 1 (rotation 0, every future) will land near 96-97%
for rich + gamble + lucky street, above the 95% badge. I did not run the 12-rotation version (THREADS=2 during the render: ~3 h).

## Bug fixed after the first hand-back (LEAD, 2026-12-13)
- What: in every one-planet duel, THE LUCKY ONE's panel showed the challenger's money and floors (his golds / storms were right),
  and the money race and the year-40 verdict read the challenger twice. Cause: `match.ts` `sides()` (added for the lucky street)
  gave the opponent's side the challenger's build index (`c: d.c` instead of `c: 0`). The towers on the planet were never wrong
  (they draw each house's own money), now also checked. Fix: one line in `sides()`.
- New UI-level check `node talent-vs-luck/test-page.ts` (headless Chrome, builds and serves the page itself; `&test=1` exposes a
  hook that puts the page at the end of any gust): reads both panels' money and floors and both towers after every gust (day one
  to year 40) and the verdict, for the 10 presets (each also checked against lives.json, both builds, gust by gust), G@140 vs the
  Lucky Rich Kid in two-planet mode, and PHG vs the Lucky One on street 4. With the bug put back it fails at once.
```
ok  Maya’s duel (= lives.json maya_duel): both panels and both towers right after all 21 moments; year 40 $320,000 vs $160,000; "The Lucky One ends richer"
ok  The other last gust (= lives.json maya_duel_alt): ... year 40 $160,000 vs $320,000; "Maya ends richer"
ok  His house towers (= lives.json cold_old): ... year 40 $1.28M vs $5,000; "The Lucky One ends richer"
ok  The Gambler’s ride (= lives.json gambler): ... year 40 $160,000 vs $3,164; "The Lucky One ends richer"
ok  The Gambler’s best life (= lives.json gambler_best): ... year 40 $20,000 vs $65.6M; "The Gambler ends richer"
ok  The Shield’s calm life (= lives.json shield_comfy): ... year 40 $160,000 vs $14,400; "The Lucky One ends richer"
ok  The Hard Worker’s chase (= lives.json hardworker_chase): ... year 40 $1.28M vs $53,518; "The Lucky One ends richer"
ok  Three storms (= lives.json richkid_storms): ... year 40 $40,000 vs $12,500; "The Lucky One ends richer"
ok  The Mover (= lives.json mover): ... year 40 $80,000 vs $10,000; "The Lucky One ends richer"
ok  Talent + Hard work + Gamble + Moves (= lives.json maya_moves): ... year 40 $400,000 vs $514,350; "Talent + Hard work + Gamble + Moves ends richer"
ok  G@140 vs the Lucky Rich Kid (two planets, the same winds): ... year 40 $1.60M vs $810,000; "The Lucky Rich Kid ends richer"
ok  PHG vs the Lucky One, street 4: ... year 40 $80,000 vs $914,401; "Talent + Hard work + Gamble ends richer"
ok  every preset also equals lives.json, gust by gust
```

## Known gaps
- Company B (`R@140,P,G,S,H,R,HS,HG,PH,PHS,PHG`: G, S, H, R, HS, HG, PH, PHS, PHG vs the Lucky Rich Kid) has no full run yet, so
  those duels show the video's number in the side panel but no precomputed street rows (each street can still be run live). To add
  it: `THREADS=2 node talent-vs-luck/full.ts B "R@140,P,G,S,H,R,HS,HG,PH,PHS,PHG" ANY=1,2,3,4 && node talent-vs-luck/pack.ts`
  (~1 h at 4 threads), then `node talent-vs-luck/test-web.ts` checks its 11 numbers too.
- The duel.ts port lifts duel.c's 7-character name limit for pinned names only (`PRHGM@140` would be cut to `PRHGM@1` by
  duel.c's strncpy); every name duel.c can read is read the same way.
- The build server caches imported modules other than web.ts: after editing match.ts / duel.ts etc., restart `node build.ts --serve`.
- final_E (vs the Rich Kid on an ordinary street) and final_D (the swap) are not on the page: the brief's opponents are the
  Lucky One and the Lucky Rich Kid.
- Ties: duel.c breaks equal money by `area` (sum of log2 per gust). JS Math.log2 and macOS log2 could differ in the last bit; it
  never showed (every full-run count equals duel.c's), but the test would catch it.
- The page is laid out for desktop (1920x1080 first); below 1100 px wide it stacks, not polished for phones.
- `.github/workflows/page.yml` does not run this test (it needs clang; the shared workflow was left untouched).
- Engine/skill/film folders were not read beyond the brief's list; nothing outside `projects/simulations/talent-vs-luck/` and the
  README row was changed.
