# BLOOPERS - real things that went wrong or weird while building it (with how to reproduce)

## 1. The island where nobody could afford a baby  (code v1, any seed)
While testing settings from a shell loop, the shell passed "upkeep=0.2 birthAt=20" as ONE argument, so the cost of
upkeep became "0.2 birthAt" = Not-a-Number. Every family's savings turned into NaN. NaN is never below zero, so nobody
ever starved - but NaN is also never above the 10 coins a child costs, so nobody ever had a child either.
The 20 founding saints of paradise lived out their lives, alone, on an empty island and the last one died of old age
in year 55 (aged 78). Every island in that test - saints, thieves, everyone - quietly died out the same way.
Reproduce: `node run.ts show E1 paradise 1 upkeep=NaN out=nan`  (final population 0, maximum ever 20).

## 2. "Paradise doesn't care"  (old settings: benefit 3, cost 1, upkeep 10%, farm 2, living 8, birth at 40)
The first version of the one-thief experiment: the thief was born, got rich, had children... and 900 years later his
whole family was about a hundred households on an island of 5,043. Sharing paid so well that the saints barely felt
the theft. Reproduce with today's code: `node run.ts batch E1 one-thief 1 3 cost=1 upkeep=0.1 birthAt=40 farm=2 living=8 tiers=100,400,1200 out=v0`
-> thieves at year 1000: 114, 158, 62 (seeds 1-3) next to ~4,900 saints. This is why the cost of sharing became 2.

## 3. The thief who was born on the wrong side of the island  (code v1 before the fix)
"One newborn near the centre becomes a thief" first picked the youngest household anywhere and only then the one
nearest the centre - so the "central" thief was born on the north coast (E1 seed 1, first render). He conquered the
island anyway, just from the top down. Fixed: now any child aged 5 or under nearest the centre.

## 4. Greg starves surrounded by his own children  (real result, not a bug: `node run.ts story 1`)
Greg is the richest person in the island's history at 11 (573 coins). Then his own children fill every plot around
him - thieves, like him - and there is nobody left to steal from. He dies of hunger at 25, in year 84, with 4
children living next door. Check it: `node replay-read.ts runs/STORY/main/rep-seed-1/replay.bin.gz 83 65 35`
prints his 3x3 neighbourhood in year 83: eight thieves of his own family line (dynasty 21) around him.
Same in all 100 replays of his birth, and the E1 first thief does it too (dies at 21, seed 1).

## 5. The pinwheel  (real result: `node run.ts story 1`, year 540 png)
When 10 mirrors and 3 grudgers land together in a sea of thieves, they spread out as a perfect pinwheel of blue and
purple slices: against thieves mirrors and grudgers behave identically, so each slice is just whichever family got
to that edge first, and the slices keep their shape as the city grows.

## 6. Baby boom, then the great famine of year 2  (code v1: `node tools-density.ts`)
The first E3/E4/E5 runs scattered families over HALF the island at once. Thieves packed that tight have almost no
free land to farm - but in year 1 they still had their savings, so they all had children first. Then came year 2:
2,850 thieves starved in a single year - more than the 2,431 the island started with. Every random start now uses
a fifth of the land (78 starve in year 2 instead).

## 7. Identical twins  (real result: compare `runs/E3/border-mirror/odds.json` and `runs/E3/border-grudger/odds.json`)
The "east half mirrors" and "east half grudgers" experiments produced the exact same 100 histories, down to the
last coin (total wealth 833,655 in both medians). Without mistakes a mirror and a grudger never once act
differently: neither steals first, and both answer a thief by never sharing with him again. It took the age of
mistakes to tell them apart - and then the grudgers lost everything (2,232 -> 7 in the story).
