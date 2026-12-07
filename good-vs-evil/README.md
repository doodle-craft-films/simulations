<a href="https://doodle-craft-films.github.io/simulations/#good-vs-evil"><img src="results/play-banner.png" alt="Good vs Evil: play it live" width="100%"></a>

The simulation behind my video "I Simulated Good vs Evil for 1,000 Years", on my channel **Doodle Craft Films**.

![1,100 years of the island](results/story/timelapse.gif)

Every plot of land is one family. Yellow = Saint, red = Thief, blue = Mirror, purple = Grudger, green = Forgiver.

## Check it yourself

You need [Node.js](https://nodejs.org) 22.18 or newer. There is nothing to install.

```bash
node check-video.ts
```

This simulates the whole history again from year 0 and compares it with the numbers I say in the video. It takes a few
seconds. To also run the 100-times replays and the 100,000-year run (about 4 minutes on a 10-core laptop):

```bash
node check-video.ts --full
```

The simulation is seeded: the same seed gives the same history every time, so you get the same Greg I got.

## The rules

1. **Farm.** Every year a family farms the free land around it (+3 for each free plot of the 8 around), pays 10 to live, and
   spends 40% of its savings.
2. **Share or don't.** Every year each family meets each of its 8 neighbours 10 times. Sharing costs you 2 and gives the
   neighbour 3. Not sharing costs nothing, and you still keep what they give you.
3. **Kids copy their parents.** Savings below zero: the family starves. Old age comes at 50 to 80.
4. **The house rule.** A free plot goes to the child of the richest neighbour.

| | what they do |
|---|---|
| **Saint** | always shares |
| **Thief** | never shares |
| **Mirror** | shares first, then copies what you did last time |
| **Grudger** | shares until you rob him once, then never again |
| **Forgiver** | a Mirror who lets one in three go |

This is the repeated Prisoner's Dilemma on a map. Mirror is "tit for tat" and Forgiver is "generous tit for tat".

From year 650 two more things are switched on: one move in 100 goes wrong, and one child in 500 grows up with a random
strategy.

## What happened (seed 1)

![Families by kind, and total wealth](results/story/chart.png)

| year | |
|---|---|
| 0 | 20 Saints land. By year 50 all 5,043 plots are taken. |
| 60 | I turn one child into a Thief: Greg. By year 70 he is the richest person in the island's history. |
| 84 | Greg starves, surrounded by his own family. |
| 327 | The last Saint dies. Replayed 100 times, paradise fell 100 times. |
| 430, 445, 460 | Three rescue teams of Saints. All dead within 4 years. |
| 490 | 10 Mirrors and 3 Grudgers land among about 2,900 Thieves. |
| 629 | The last Thief dies. |
| 650 | Mistakes are switched on. The island loses 60% of its wealth to feuds between good neighbours. |
| 669 | The first Forgiver is born, by mutation. |
| 1000 | Forgivers 2,558, Mirrors 2,186, Saints 292, Grudgers 7, Thieves 0. |

The main story is one run (seed 1). The turning points were replayed 100 times each from the same moment. From year 650 the
future is open: Mirrors finished first in 60 replays, Forgivers in 32, Saints in 8, Thieves in none.

## Where the video is a bit off

`check-video.ts` marks these as SLIP:

- **7:53, "two kids, twelve funerals".** The ten Saints had 9 children over three years, so it was 19 funerals. Two and twelve
  come from the count at the end of the first year, when 12 families were alive.
- **10:01, "every home is a tower or a town house".** It was 98% of them.
- **10:14, the lone Mirror is "dead in his first year" whenever he fails.** That was 29 of the 80 failed runs. In all 80 his
  family was gone within 6 years.

## What I tuned

The rules are simple, but I picked the numbers. With sharing at a cost of 1 instead of 2, one Thief barely hurts paradise in
900 years. With a different yearly spending rate, paradise falls faster or slower. The years in which I step in were chosen
after watching seed 1. All of this is written down in [DECISIONS.md](DECISIONS.md) and at the end of [RESULTS.md](RESULTS.md).

## Run your own

```bash
node run.ts list                          # every experiment
node run.ts story 2                       # the same story with another seed
node run.ts show E1 one-thief 1 cost=1    # change any rule
./batch.sh E4 all 1 100                   # 100 seeds at once, then the odds
```

Results go to `runs/`: pictures, a chart, a summary and, if you have [ffmpeg](https://ffmpeg.org), a timelapse video.

## Files

| | |
|---|---|
| `sim.ts` | the model: the island, the people, one year of history |
| `exp.ts` | the experiments, and the years in which I step in |
| `run.ts`, `state.ts` | the command line: runs, replays, odds |
| `gfx.ts` | pictures and charts, without libraries |
| `check-video.ts` | every number from the video, measured again |
| `web.ts` | the simulation on the [web page](../README.md#play-them); `test-web.ts` checks that it is the same history |
| `results/` | the main history, and the odds of every experiment over 100 seeds |
| `RESULTS.md` | everything I found, with the command that reproduces it |
| `DECISIONS.md` | every modelling choice and why |
| `BLOOPERS.md` | what went wrong on the way, including the island where nobody could afford a baby |
