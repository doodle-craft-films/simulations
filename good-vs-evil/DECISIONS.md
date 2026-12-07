# DECISIONS - every modelling choice, one line each, with the reason (code version v1)

## World
- Grid 120 x 80, island mask from seeded value noise (4 octaves) + radial falloff; largest land mass kept, lakes filled. Reason: one clean island, big enough for towns.
- ONE fixed map for every run (mapSeed 10, 5,043 land cells); run seeds change only the history. Reason: "one island, many futures"; every run can be compared plot by plot.
- One household per land cell; 8 neighbours (Moore).
- PRNG: sfc32, seeded; never Math.random. Same seed + same params + same code = same history bit for bit.

## The sharing game
- Each year every neighbouring pair plays R = 10 rounds; moves are simultaneous each round.
- SHARE costs the sharer c = 2 and gives the other b = 3; STEAL costs and gives nothing. Reason: tuned (see RESULTS honest notes). With c = 1 (b/c = 3) a rich saint town was almost immune to a thief (his family grew to ~30-100 households in 900 years); with c = 2 the thief's advantage is decisive and the story of every experiment stays clear. Explainable: "sharing costs you 2 coins and gives your neighbour 3".
- Mutual sharing = +1 each per round (+10 per neighbour per year); thief next to a sharer = +3 per round (+30/year); the sharer -2 per round (-20/year).
- Memory per neighbour, kept across years (one byte per neighbour slot): what that neighbour did last + a grudge flag. Reset when either household dies or a new one is born in the cell. Reason: people remember their neighbours; a newcomer is a stranger.
- SAINT always shares. THIEF always steals. MIRROR shares with strangers, then copies the neighbour's last move. GRUDGER shares until the neighbour steals once, then steals from that neighbour forever. FORGIVER = mirror that answers a theft by sharing anyway 1/3 of the time.
- No CON ARTIST: thieves already carry the "evil" role and the five-way story is already rich; a sixth colour would not add a new lesson.
- Mistakes: every single move flips with probability eps (a slip). Off (0) in E1-E3 and in the story before the "age of mistakes"; 1% in E4; 0-5% in E5. Reason: pure experiments first, noise only where it is the question.
- Mutation: a child's strategy becomes a random one of the five with probability mu (it may land on the parent's own). 0 in E1-E3; 0.2% in E4. A mutant founds a new dynasty.

## Economy
- Farming: +3 per free cell among the 8 around (water, coast or empty land). Reason: "farming needs space, trade needs neighbours" - thieves cannot live close together, so they cannot build towns.
- Living cost: 10 per year. A lone farmer with 8 free cells nets +14; with 3 or fewer free cells he goes hungry.
- Upkeep: every year a household spends 40% of its savings (wealth x 0.4). Reason: wealth follows current income instead of age, so buildings shrink when trade dies (visible collapses), and the richest neighbour is the one whose economy works now. Tuned from 0.1 -> 0.2 -> 0.4: the higher the upkeep, the faster a starving saint goes broke and the faster paradise falls (0.2: ~500 years after the first thief; 0.4: ~300). 0.4 leaves room for later eras in a 1000-year story.
- Hunger: a household dies when its wealth goes below 0. Old age: lifespan drawn uniformly 50-80 years at birth.
- Birth: every free land cell, in random order each year, goes to the RICHEST neighbour with wealth >= 10 who has not had a child this year and was not born this year; the child gets half the parent's wealth, the parent keeps half. Reason: competition for land must reward success; with random parents a dense rich town is pure drift (tested: everybody is above the threshold).
- Ties for the richest neighbour broken at random (seeded). Reason: in symmetric worlds exact ties are common; fixed direction order made families spread east first.
- Child inherits the parent's strategy (mutation aside) and dynasty.
- Dynasty = a family line that keeps the same strategy: founded by a settler, a household placed by the god, or a mutant child.
- Settlers start with wealth 20, ages 18-40 (landing) or 0-49 (random fill).

## Wealth tiers (buildings)
- hut < 40 <= house < 90 <= town house < 150 <= tower. Reason: a lone farmer peaks at 35 (hut); a fully cooperative town household settles at ~175 (tower); thieves next to several sharers reach 300-575 (towers).
- Replay stores the exact tier plus a wealth byte (16 x log2(1 + wealth)), so tiers can be re-cut later.

## Measures
- Biggest town = largest 4-connected block of households living in a house or better.
- Feud = two neighbours who are both "conditional" (mirror, grudger, forgiver) and both stole from each other at least once in the same year; its length = consecutive such years.
- Collapse = population falls 15%+ below its running peak. Golden age = a peak of total wealth (11-year smoothing) at least 80% of the run's best, peaks 60+ years apart.
- Thief surge = thief share of households rises above 30% after being under 10%.
- Representative seed = the seed whose key outcome is closest to the 100-seed median (key named per variant in exp.ts).

## Experiments and story (added during the run)
- Random starts settle a fifth of the land (density 0.2). Reason: at 0.5 most thieves starved in year 2 (an artifact
  of packing, BLOOPERS 6); at 0.2 only 78 do.
- E3 borders start from a settled selfish world (300 years), then the whole east half (column >= 65) becomes one town.
  Reason: filling every plot at year 0 made the west thieves starve from overcrowding, which is not a border.
- E3 mixes split the good share between mirrors and grudgers (odd shares round toward mirrors: 95% -> 3% + 2%).
- "One child becomes a thief": the household aged 5 or under nearest the island's centre of mass.
- God drops: households start with 20 coins, age 20; a cluster = the n land cells nearest the centre, one family line.
- STORY schedule: year 0 landing (20 saints), 60 Greg, 430 one saint, 445 ten scattered, 460 ten together, 490 ten
  mirrors + three grudgers (the 3 farthest of the 13 cells are grudgers), 650 mistakes 1% + mutation 0.2%; run to
  1100. Mutation came at 650, not ~500, because the mirror band needs ~140 years to clear the thieves (thieves gone in
  629) and the golden age needs a few decades.
- Story RNG reseeded at the setup (seed x 100) and at intervention i (seed x 100 + i + 1); full state saved before every
  intervention; branches restore it and use their own seed. Branch horizon = the next intervention (1000 for the last).
- Feud record: same pair of households, consecutive years of mutual theft; it ends with a peaceful year or a death.
- Long horizon: the story world from year 1000, mistakes + mutation on, per-century averages only.
- Saved states are V8-serialized. Two runs give files with different BYTES but identical VALUES (all typed arrays bit
  for bit, all records equal; checked): V8 sometimes stores the same whole number as an int, sometimes as a double.
