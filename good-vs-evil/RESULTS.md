# RESULTS - "Good vs Evil" island simulation (code v1, 2026-12-01)

Every number here comes from a real, seeded run of `sim.ts` (re-run any of them with the command shown).
"100 seeds" = the same setup run with seeds 1..100; odds are counts out of 100. One fixed island (5,043 land cells).
Parameters: DECISIONS.md. The model in 3 sentences:
1. Every year each family farms the free land around it, pays to live, and plays share-or-steal with its 8 neighbours:
   sharing costs you 2 coins and gives your neighbour 3.
2. A family whose savings fall below zero starves; a rich family has a child who settles the free plot next door,
   and when land frees up the richest neighbour's child gets it.
3. Children copy their parent's rule: SAINT (always shares), THIEF (always steals), MIRROR (copies what you did to
   them last time), GRUDGER (one theft and you are cut off forever), FORGIVER (a mirror who forgives a third of the time).

Note on ages: "age" counts years since the family set up its own farm (a grown child moving next door). Add ~18 for a
human age.

## HEADLINES
- E1 PARADISE: 20 saints fill the island in ~50 years and stay rich forever (100/100). ONE thief born in year 100
  destroys it in **100 of 100 futures**: thieves outnumber saints after ~167 years, the last saint dies ~259 years
  after the thief's birth (median; 248-276), and the island ends with 42% fewer families and **98% less wealth**.
- E2 SELFISH WORLD: an island of thieves survives forever but never builds a single house: 2,930 families, all huts,
  total wealth 16k vs 830k in paradise (52x poorer); in 1,000 years nobody ever owned more than 20 coins - the purse
  the settlers landed with (100/100 runs).
  Dropped-in saints are all dead within 1-6 years in 100/100 runs (1 saint: the same year; 10 scattered; 10 together).
  **10 mirrors together conquer the whole island in 100/100 runs** (thieves extinct ~141 years later).
  **A single mirror saves the world 20 times out of 100** (in the other 80 his whole family is gone within 6 years).
- STORY (one 1,000-year history, seed 1): paradise -> "Greg" -> the fall -> three failed rescues -> the mirror
  band -> golden age -> the age of mistakes (wealth -60%, 75-year feud) -> forgivers lead at year 1000.
  Branching each intervention 100 times: paradise falls after Greg in 100/100; the saints die in 100/100; the mirror
  band wins in 100/100; at year 1000 mirrors lead in 60/100 futures, forgivers 32, saints 8 (ours is a forgiver one).
- E3 MEMORY: mirrors + grudgers beat thieves in 100/100 runs at every mix tried, down to 99% thieves (~10 mirrors
  on the island): thieves extinct by year ~80-110. A mirror town's border marches 3x faster than a thief front.
- E4 ALL FIVE, MISTAKES + MUTATION, 1000 YEARS: forgivers lead at year 1000 in **100/100** (98% of families).
  Every history: thief boom (year ~3) -> grudgers/mirrors avenge -> mistake wars -> forgivers take over (year ~114)
  for good. History does NOT repeat: no second thief age in 100 x 1,000 years, nor in 5 x 100,000 years of the story world.
- E5 MISTAKES: without mistakes mirrors and forgivers tie (51/49); with 1% mistakes forgivers win 100/100 and the
  mirrors all but vanish. Islands of one kind with 3% mistakes: saints 802k, forgivers 754k, mirrors 383k,
  grudgers 145k (82% poorer than saints).
- SURPRISES: (1) the richest person in history is a THIEF in 100/100 E1 runs and in 100/100 story futures (Greg
  himself, aged 11, surrounded by 8 saints) - and Greg starved at 25, surrounded by his own children. (2) With
  mistakes on (E4), the richest person ever is usually a GRUDGER living among saints (64/100; 94/100 richest lived
  next to 5+ saints): every saint slips once, the grudger never shares with him again, and the saint keeps giving.
  (3) The year-1020 thief repeats Greg's life exactly: rich off 7 saints, the saints die, he starves at 19.
- Reproducible: the same seed gives the same history bit for bit (checked: E1 one-thief seed 1 run twice and
  against the original batch - identical; the story re-run to 1200 matches the story run to 1100).

## STORY FACTS (seed 1)
Check everything below with `node story-facts.ts 1 1201` (same history as `node run.ts story 1`, run on to year 1200;
writes `runs/STORY/facts-seed-1.json`) unless another command is named. "Families" = households.
- a) Paradise: 609 families in year 10, 1,940 in year 20, 5,043 (every plot) in year 50; in year 59, 4,675 of 5,043
  homes are towers = 92.7%. [facts a_paradise]
- b) Selfish era, years 330-429 (before the god drops anyone): the richest household ever had 20 coins; homes at
  house tier or better: 0, every year; 382 families starve per year on average. Over 330-489 (incl. the drops): the
  best was 161 coins (year 462, a thief robbing the dropped saint village) and at most 11 homes reached house tier
  (years 460-463 only: 2 saints of the village and up to 11 thieves robbing it; checked in the replay); 385 starve per year; 2,933 families on average; total wealth
  16k vs paradise's peak 863k = 1 : 54. [facts b_selfishEra_330_489]
- c) Thieves alive in 650-720: never more than 1 at a time (0 in 650, 1 in 660 and 670, 0 in 680-690, 1 in 700, 0 in
  710-720). 13 thieves were born by mutation in 650-1000; none of them ever had a child; the longest-lived lasted 7
  years (born 743 at (48,50), died 750). [facts c_thieves]
- d) The 75-year feud: the SAME two households all 75 years, two mirror neighbours at (51,16) and (51,17); every year
  from 690 to 764 each stole from the other at least once (sometimes taking turns, sometimes both stealing every round).
  (51,17) was founded in 686, (51,16) in 687; they shared for 3 years (687-689) before it began (their 3rd/4th year).
  It ended only with a death: (51,17) died of old age in year 764, aged 78. The survivor shared with the newcomer from
  the first year and died of old age himself in 767, aged 80. [facts d_feud.pairLog]
- e) Peak feuding: 14,170 of the island's 19,680 neighbour pairs (72%) were feuding in year 698 (0 in year 649, the
  year before mistakes; still 6,718 in year 1000). [facts e_feudPeak]
- f) The first forgiver: born year 669 at (98,51), a mutant child of a mirror family (8 mirror neighbours).
  Forgiver households: 4 in year 700, 176 in 800, 1,016 in 900 (2,573 in 1000). [facts f_forgivers]
- g) Greg had 4 children in total. In year 83 all 8 cells around him held his own line (dynasty 21, thieves); he had
  13 coins left and starved in year 84 aged 25. Check also: `node replay-read.ts runs/STORY/main/rep-seed-1/replay.bin.gz 83 65 35`. [facts g_greg]
- h) The year-1020 thief (born at (62,68), a mutant in a saint family: 7 saint neighbours, the sea on the 8th side): 87 coins at
  birth, 467 by 1025. All 7 saints next door died between 1027 and 1035 (1 of old age, 6 of hunger, ages 15-53). He
  had 3 children and starved in year 1039 aged 19, with 7 thieves of his own line around him (checked in the
  replay, year 1038) - Greg's story again.
  His line peaked at 37 households in 1058, had 309 members in total and was still alive in year 1200 (10 households).
  Saints on the island: 296 in year 1000, 422 in 1100, 425 in 1200. [facts h_firstThiefAfter1000, h_saints]
- i) The long horizon (`node run.ts long 1 years=100000`, the story world from year 1000 to 100,000, mistakes and
  mutation on; `runs/STORY/long/long-seed-1.json` + .png): forgivers held the majority in all 990 centuries; thieves
  NEVER held it, never came close (the most thieves alive in any single year: 107 of 5,043, around year 32,300) and
  never died out again after the mutant of year 1020 (always 15-95 on average per century); the good side never fell below 4,936 households.
  Saints went extinct 34 times and mirrors 62 times, each time reborn by mutation. Evil never "came back" as a
  majority, so its longest reign after year 1000 is 0 years.
  Four more whole story histories (seeds 2-5, `node run.ts long N years=100000`) say the same: forgivers led 988-990 of
  990 centuries (seed 2: mirrors led the first 2), thieves never held a majority (most in any year: 111-268, at most
  5.3% of the island), the good side never fell below 4,775 households, thieves never died out, saints died out
  28-38 times and mirrors 61-74 times (always reborn by mutation).

---

## STORY - one island, one history, a meddling god   (`node run.ts story 1`, branches: `./branches.sh`)

Setup: the island starts empty. Mistakes and mutation are OFF until year 650. The RNG is reseeded at every
intervention (seed*100 + i), and the full state is saved just before each one (`runs/STORY/states/`), so each
intervention was replayed from that exact state with seeds 1..100 (`runs/STORY/branch-<i>/odds.json`).
Our history is seed 1; it is literally branch #1 of every intervention.

| year | the god does | what happened in OUR history (seed 1) | 100 futures from the same moment |
|---|---|---|---|
| 0 | 20 saints land at the centre (65,36) | paradise: full island (5,043 families) by year ~50, total wealth 860k (golden age, year 56); biggest town = the whole island (year 51) | - |
| 60 | Greg: the 1-year-old family nearest the centre, (65,35), is born a THIEF | Greg is the richest person ever by year 70 (573 coins, earning 240/yr off 8 saint neighbours). His 4 children surround him; with no saint left to rob he starves in year 84 aged 25. His family line: peak 3,011 households (year 425), 141,164 members in total. Thieves become the majority ~year 232; the last saint of paradise dies in year 327. Population 5,043 -> 2,860 (-43%), wealth -98% (bottom year 333-361). | paradise fell in **100/100**; saints extinct in year 317-331 (median 324); thieves outnumber saints year 229-236. Greg dies of hunger in year 84 with 4 children in 100/100 (his early life is fixed by his neighbours' lifespans) |
| 430 | 1 saint dropped at the centre | dead within the year | dead within the year in **100/100** |
| 445 | 10 saints dropped at random places | all dead within the year | all dead in the first year in 94/100, by year 447 in 100/100 (at most 2 alive at a year-end) |
| 460 | 10 saints dropped side by side at the centre | 9 children were born over three years, but never more than 12 families were alive at a year-end; all 19 were dead by year 463 | peak 10-12 households, all dead in year 463 in 91/100 (462-464 in 100/100) |
| 490 | 10 mirrors + 3 grudgers dropped side by side at the centre | they take over the island; Greg's family line ends in year 629; the last thief dies the same year; mirror golden age 565-625 (total wealth back to 843k, 98% of homes are towers or town houses) | the band wins in **100/100**; thieves extinct year 612-645 (median 633); at year 650 mirrors lead in 73, grudgers in 27 |
| 650 | the age of mistakes: every move has a 1% slip chance, children mutate 0.2% | total wealth crashes 60% within ~70 years (843k -> 338k, bottom year 675) with no thieves to blame: one slip starts a revenge loop between two mirrors. The feuding also costs lives: 3,882 families starve in 650-720 (about 60 a year from 660). The longest feud in history: two mirror neighbours at (51,16)/(51,17), 75 years (690-764). Forgivers rise from mutants; saints drift back in | wealth drop 59-60% in **100/100**; longest feud ~76 years (max 80), between two mirrors in 96/100 |
| 1000 | (none: standings) | **forgivers 2,558, mirrors 2,186, saints 292, grudgers 7, thieves 0** (full island 5,043; wealth 662k). Leader changes: saints (0-231) -> thieves (232-529) -> mirrors (530-988) -> forgivers (989-) | leader at 1000: **mirrors 60, forgivers 32, saints 8**, thieves 0 |
| 1020 | (none) | first thief born after year 1000: a mutant at (62,68), next to 7 saints | - |

ERAS of the story (seed 1; total wealth = sum of all savings; "towers" = homes at the top tier):
- 0-56 FOUNDING + GOLDEN AGE I: 20 saints -> 5,043 families by year 50; peak wealth 862k in year 55-56; 4,705 towers.
- 60-231 GREG'S RISE: a red ring of rich thieves spreads from the centre; behind it a wasteland of huts.
- 231 TAKEOVER: thieves outnumber saints for the first time (1,987 vs 1,979; 1,999 vs 1,945 in 232). 327: the last saint of paradise dies.
- 327-489 THE DARK AGE (selfish world): ~2,930 families, 0 houses, ~385 starve a year, wealth 16k (1:54).
- 430-463 THREE FAILED RESCUES (1 saint, 10 scattered, a village of 10): gone in the same year, the same year, and 3 years.
- 490-629 THE COMEBACK: the mirror band; mirrors+grudgers outnumber thieves by 530; the last thief (and Greg's line) dies in 629.
- 565-649 GOLDEN AGE II: every plot filled again, wealth 843k (year 625), 4,448 towers; zero feuds.
- 650-718 THE AGE OF MISTAKES: wealth -60% (843k -> 338k, bottom 675); towers 4,283 -> 3 by year 698;
  3,882 families starved in 650-720; 14,170 of 19,680 neighbour pairs feuding (year 698). Grudgers start their decline (2,232 -> 7 by 999).
- 719-988 THE FORGIVERS' RISE: first forgiver born 669; 4 (700) -> 176 (800) -> 1,016 (900); wealth recovers to 639k.
- 989-1000 FORGIVERS LEAD: 2,558 forgivers vs 2,186 mirrors, 292 saints, 7 grudgers, 0 thieves; 2,495 towers.

Other records of the story run: the oldest person was a saint who reached 80 and died in year 58 in cell (65,35) -
Greg was born into his empty house the next year. The family with the most children: a thief of Greg's line with
43 children (year 522, cell (37,9)), breeding into the empty land of the selfish era.
Files: `runs/STORY/main/rep-seed-1/` (timelapse.mp4 1,100 frames, year-*.png at every intervention, chart.png,
replay.bin.gz, summary.json - its `drops[k].sizes` give, year by year, the size of each group the god placed:
Greg's line, the saints, the mirror band), `runs/STORY/states/`, `runs/STORY/branch-0..5/` (100 summaries + odds.json each).

---

## E1 PARADISE   (`node run.ts batch E1 paradise 1 100`, `... E1 one-thief ...`)
Setup: 20 saints land at the island centre; no mistakes, no mutation. Variant one-thief: in year 100 the youngest
child near the centre is born a thief.

- Paradise alone (300 years, 100 seeds): stable in 100/100. Full island by year ~50 (rep seed 1: 607 families at year
  10, 1,929 at 20, 3,694 at 30, 5,042 at 50); total wealth ~830k (p10-p90 828k-832k); 85-92% of homes are towers (rep seed 1, years 60-299).
- One thief (1,000 years, 100 seeds): paradise falls in **100/100**.
  - thieves outnumber saints: median year 267 (258-276) = 167 years after his birth;
  - last saint dies: median year 359 (348-376) = 259 years after his birth;
  - end state: 2,929 families (-42%), total wealth 16k (-98%), every home a hut;
  - the richest person ever was a thief in 100/100 runs.
- Representative seed 1 (its saint-extinction year, 359, is exactly the median): the first thief (born year 96,
  cell (67,36)) is the richest person ever at year 104 (543 coins, 8 saint neighbours); he starves in year 117 aged 21,
  surrounded by his own children. The thief front is a red ring of rich thieves (towers) eating a golden city, with
  a grey-brown wasteland of poor huts behind it (year-0200 / 0300.png). Last saint: (23,60), dies of hunger in year 359.
- In short: "one bad apple" really is enough; it is not even close (100/100); the thieves' wealth is borrowed: when
  the saints are gone, so is the money; the first thief is killed by his own success.

## E2 THE SELFISH WORLD   (`E2 selfish`, `one-saint`, `ten-scattered`, `saint-cluster`, `mirror-cluster`, `one-mirror`)
Setup: 20 thieves land at the centre. The drop variants add sharers in year 300 and run to year 600.

- Thieves only (1,000 years, 100 seeds): survives in 100/100, never grows rich: 2,930 families (p10-p90 2,893-2,965),
  58% of the land; 42% of the plots stay empty because thieves cannot live close together (no farmland, no trade);
  total wealth ~16k; **not one house in 1,000 years in 100/100** (biggest town: none). Rep seed 2: the richest family
  ever had 20 coins (year 42) - the same purse the settlers landed with. ~400 families starve every year.
- 1 saint dropped: dead in the year he arrives, 100/100.
- 10 saints scattered: all dead in their first year in 80/100, by the second in 98/100; the longest survivor lasted
  until the 5th year (year 304). At most 3 alive at any year-end.
- 10 saints side by side: they even have children (peak 5-20 households), then all are dead by the 3rd-4th year in
  91/100 (latest: year 305). Rep seed 1: 13 -> 7 -> 2 -> 0 (gone in year 303).
- 10 mirrors side by side: **win in 100/100**: the whole island turns mirror, thieves extinct median year 441
  (141 years after the drop); wealth returns to paradise level (830k). Rep seed 1: 10 -> 626 families after 20 years
  -> 3,571 after 50 -> 5,014 after 100; last thief dies in year 436.
- 1 mirror alone: survives in **20/100** and then always takes the whole island (thieves extinct median ~449);
  in the other 80 his family is gone within 6 years (29 in the first year). Shown: seed 1 (dies) and seed 33 (wins: 2,2,1,1,2,2,3,5,8,12,18,27 families in
  the first 12 years - the knife edge - then 185 after 20 years, full island ~150 years later).
- In short: goodness without memory is food for thieves; memory turns it into a fortress; the mirror needs only
  one partner (his own child) to start a town.

## E3 MEMORY: mirrors and grudgers vs thieves   (`E3 thieves-50/80/90/95/99`, `E3 border-mirror/grudger/saint`)
No mistakes, no mutation, 400 years (mixes) / 700 years (borders).
- Mixes (a fifth of the land settled at random; e.g. thieves-95 = 95% thieves, 3% mirrors, 2% grudgers, ~1,000
  families): memory wins in **100/100 at every mix tried** - 50, 80, 90 and even 95% thieves. Thieves are extinct by
  year ~81 (50%), ~83 (80%), ~86 (90%), ~88 (95%) (medians), and the island ends full (5,043) and rich (~828k).
  Mirrors and grudgers split the island about evenly (who leads at the end just follows who started bigger:
  without mistakes the two rules behave identically). The richest person ever was a mirror or a grudger in 100/100.
  Even **99% thieves** (about 10 mirrors among ~1,000 thieves on an empty-ish island): mirrors win 100/100, thieves
  extinct by year ~109. Why a lone mirror wins only 20/100 in E2 but ten scattered ones always win here: this island
  starts four-fifths empty, so a mirror can have children before the thieves crowd it; in E2 the thieves are settled.
- Borders (a settled selfish world; in year 300 every plot of the east half becomes one town of a single kind):
  - mirror town: wins in **100/100**; its border marches west and the last thief dies in year ~436 (median), 136 years
    after the split; final island all mirrors, wealth 834k. A grudger town does EXACTLY the same, number for number
    (same seeds give identical histories: against thieves a mirror and a grudger never act differently).
  - saint town: loses in **100/100**: the thieves' front marches east and the last saint dies in year ~533 (233 years).
    Its richest person ever is always a thief (100/100), living on the front.
  - Border behaviour (see the rep timelapses): the saint front is a thin red line of rich thieves (towers) eating
    into the gold, with poor thief huts behind it; the mirror front is a clean blue wall that fills every plot the
    thieves leave empty (thieves next to mirrors get nothing after the first year).
  - Front speed (median over 100 seeds, island column where the front stands; split at column 65; `node tools-front.ts`):
    mirror wall 65 -> 59 -> 49 -> 32 -> 15 at years 300/310/325/350/400 = about **0.66 columns a year** (then the
    west coast); thief front against saints 65 -> 68 -> 71 -> 76 -> 87 -> 99 -> 110 at years 300/310/325/350/400/450/500
    = about **0.22 columns a year**. Memory advances three times faster than theft.
- Representative seeds: seed 1 everywhere (every mix ends with a full island of mirrors+grudgers in all 100 runs, so
  the first seed is as typical as any; border-saint seed 1 ends with 0 saints like all 100).
- In short: memory is the immune system; a grudger and a mirror are the same person until someone makes a mistake.

## E4 GOOD VS EVIL FOR 1000 YEARS   (`E4 all`; long horizon: `node run.ts long 1 years=100000`)
A fifth of the land settled at random with all five rules equally (~1,000 families); mistakes 1% per move;
mutation 0.2% per child; 1,000 years, 100 seeds.
- Who leads at year 1000: **forgivers in 100/100** (median 4,923 of 5,043 families = 98%; the rest: ~54 grudgers,
  ~42 thieves, ~19 saints, ~6 mirrors). Thieves never die out (mutants keep appearing) but never hold more than a
  sliver after the start.
- The eras, every time: (1) a thief boom in the first years (thieves peak at ~1,036 families in year ~3, eating
  the saints); (2) the avengers: grudgers lead first (75/100) or mirrors directly (25/100); (3) the mistake wars:
  mirrors and grudgers feud with each other (longest feud median 78 years); (4) the forgivers take the lead in year
  ~114 (median) and never lose it.
- Does history repeat? **No** - not in 100 runs of 1,000 years (median 2 leader changes, zero thief surges after the
  start, zero population collapses), and not in the story world run for 100,000 years, 5 histories (forgivers led
  988-990 of 990 centuries; thieves never above 268 households, 5.3%). The cycle classic papers find (forgivers -> saints -> thieves)
  needs saints to drift up among forgivers; here they stay rare (median 19 families at year 1000, under 1%) because
  every saint next to a thief or a grudger is robbed (see the surprise).
- Rep seed 30 (its final "good" count, 5,001, is the median): mirrors lead years 0-114, forgivers from 115; wealth
  32k (year 0) -> 437k (year 5) -> 377k (year 50, the mistake wars) -> 527k (100) -> 778k (999); feuding pairs peak
  10,101 in year 50 and fall to 2,874 by 999.
- **SURPRISE: the richest person ever is almost never the cleverest - it is whoever lives next to saints.** In 94/100
  runs the richest person in history had 5+ saint neighbours: a THIEF in 36, and in 64 a GRUDGER. A grudger next to
  saints: each saint makes one honest slip (1% a move), the grudger never shares with him again - and the saint keeps
  sharing. Rep seed 30: a grudger with 7 saint neighbours, 444 coins, earning 194 a year (year 77).
- In short: in a world with mistakes the winner is not the toughest but the one who forgives; "kind but not naive".

## E5 MISTAKES: revenge feuds vs forgiveness   (`E5 mix-eps0/0.01/0.03/0.05`, `E5 only-mirror/forgiver/grudger/saint`)
- Mirrors vs forgivers (a fifth of the land, 50/50 at random, 500 years):
  - no mistakes: a coin flip (mirrors lead 51, forgivers 49): without mistakes they are the same person;
  - 1% mistakes: **forgivers win 100/100**; they pass 60% by year ~53 and 90% by year ~77; mirrors end at a median of
    1 household (extinct in 42/100); island wealth 807k;
  - 3%: forgivers 100/100 (90% by year ~80), wealth 759k; 5%: forgivers 100/100 (90% by ~125), wealth 715k.
  - longest feud between two neighbours: ~70-75 years (median), always mirror pairs.
- Islands of one kind with 3% mistakes (20 settlers, 300 years) - how rich can each rule get?
  saints 802k (mistakes cost them nothing among themselves) > forgivers 754k > mirrors 383k > grudgers 145k.
  A mirror island ends with ZERO towers and 16,162 of 19,680 neighbour pairs feuding; a grudger island is 82% poorer
  than a saint island (16,300 pairs feuding, zero towers) - one slip and the two families never share again.
- Representative seeds (closest to the median forgiver count): mix-eps0 seed 97, eps0.01 seed 4, eps0.03 seed 11,
  eps0.05 seed 1; one-kind islands seed 1 (grudgers seed 3).
- In short: one mistake between two mirrors becomes a family feud that outlives the mistake by 75 years; the
  forgiver's 1-in-3 kindness is what breaks the loop (forgivers' longest feud: ~16 years vs ~75 for mirrors).

---

## Honest notes (what was tuned and why; what did not work)
- **Cost of sharing c = 2 (first tried: c = 1).** With b = 3, c = 1 a rich saint town was nearly immune: the thief
  family grew to only 33-100 households in 900 years (tested, code v0 with upkeep 0.1). The outcome of E1 depends on
  this choice: the more sharing pays, the safer paradise is. With c = 2 a saint on a straight front with 3 thief
  neighbours loses money, so the front moves.
- **Upkeep 40% of savings per year** (added later). Without it wealth grew with age forever and the
  richest-neighbour rule mostly rewarded old age. Tuned 0.1 -> 0.2 -> 0.3 -> 0.4: E1's fall took ~500 / ~340 / ~260
  years after the thief at 0.2 / 0.3 / 0.4 (4 seeds each). 0.4 was chosen so the story has room after the fall.
- **Birth threshold 10 coins** (scaled with the upkeep so a lone farmer can still have children).
- **Farming 3 per free neighbouring cell, living cost 10**: makes thieves unable to live densely (the "no towns" rule).
- Lifespan 50-80. Mistakes and mutation off in E1-E3 (pure experiments).
- The story's god years (60, 430, 445, 460, 490, 650) were picked after watching seed 1, so each era has room; the
  branches show the outcome of each intervention does not depend on that choice of seed (except the year-1000 leader).
- Branch caveat: many story outcomes are almost deterministic once the state is fixed (e.g. Greg's death year): the
  randomness in this model is small (order of free plots, ties, newborn lifespans) until mistakes/mutation switch on.
- Re-run after design fixes (the earlier numbers were discarded, not reported): E3/E4/E5 random starts first used half
  the land and lost most thieves to a year-2 famine (BLOOPERS 6) -> now a fifth; the E3 border first packed every
  plot at year 0 (the thief half starved from overcrowding) -> now starts from a settled selfish world.
- Determinism checked: E1/E2 were re-run in full with the final code; every odds number came out identical (only the
  "gone" year of dropped groups changed, from an off-by-one fix: it now names the year the last one died).
- The story's mutation switch is at 650, not ~500 as first planned: the mirror band needs until 629 to clear the
  thieves, and the second golden age needs a few decades.
- Did NOT work / dropped: random-parent births (everyone in a rich town qualifies -> pure drift, no selection);
  a CON ARTIST strategy (not needed for the story, see DECISIONS).

---

## Files and how to re-run
`runs/` is not in the repo (366 MB); the commands below create it again. The odds of every experiment are saved in
`results/odds/`, the main history in `results/story/`.
- Code: `sim.ts` (model), `exp.ts` (experiments + the STORY schedule), `run.ts` (CLI), `gfx.ts` (PNG/MP4/chart, no
  libraries), `replay-read.ts` (reads the saved replays), `story-facts.ts` (the STORY FACTS), `check-video.ts` (every number said in the video),
  `batch.sh` / `branches.sh` / `shows.sh` (100 seeds on 5 processes), `tools-front.ts`, `tools-density.ts`.
- `node run.ts list` lists every variant. `./batch.sh E1 one-thief 1 100` -> `runs/E1/one-thief/seeds/seed-N.json`
  + `odds.json`; `node run.ts show E1 one-thief 1` -> `runs/E1/one-thief/rep-seed-1/`; add `out=TAG` to keep test
  runs apart; any parameter can be overridden (`eps=0.02 cost=1 ...`).
- Every `rep-seed-N/` folder: `timelapse.mp4` (one frame per year, 30 fps, 960x688, year + share bar),
  `year-*.png` (key years and every intervention), `chart.png` (households by rule, stacked; total wealth below),
  `replay.bin.gz` (per year, per land cell: rule, building tier, age, wealth byte, family line - see the header and
  `replay-read.ts`), `summary.json` (yearly series, records with cells as [x,y], dynasties, eras, events).
- Seed summaries: `runs/<EXP>/<variant>/seeds/seed-N.json` (yearly counts per rule, population, total wealth,
  homes per tier, births, deaths by hunger / old age, biggest town, richest, feuding pairs, mutants; records;
  dynasties; eras). Odds: `runs/<EXP>/<variant>/odds.json`.
- Story: `runs/STORY/main/rep-seed-1/` (1,100 years), `runs/STORY/states/state-<i>-year-<Y>.bin` (full saved states),
  `runs/STORY/branch-<i>/` (100 futures per intervention), `runs/STORY/facts-seed-1.json`, `runs/STORY/long/`.
- Building tiers: hut < 40 coins <= house < 90 <= town house < 150 <= tower.
