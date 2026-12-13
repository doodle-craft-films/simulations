<a href="https://doodle-craft-films.github.io/simulations/"><img src="site/play-banner.png" alt="Simulations: play it live" width="100%"></a>

The code behind the simulations on my channel, **Doodle Craft Films**. One folder per video, each runs on its own.

| | |
|---|---|
| [good-vs-evil](good-vs-evil) | 5,000 families share or don't share with their neighbours for 1,000 years. Does being good win? |
| [talent-vs-luck](talent-vs-luck) | 1,000 people catch golden balls on the wind, in every one of 1,048,576 futures. Build two people, mix their talent, money and luck, and see who ends richer. |

## Play them

[The page](https://doodle-craft-films.github.io/simulations/) runs every simulation here in your browser: watch it, jump to any year, change the rules, drop people in, and share
the history you made. To run it on your computer you need [Node.js](https://nodejs.org) 22.18 or newer, and nothing else:

```bash
node build.ts --serve
```

Then open http://localhost:4173.

It is the same code as the one behind the video. `node good-vs-evil/test-web.ts` compares the two, plot by plot, for every year;
`node talent-vs-luck/test-web.ts` compares Talent vs Luck with the video's C program, gust by gust, to the last digit.

## Adding a simulation

Make a folder with a `web.ts` whose default export follows [`site/types.ts`](site/types.ts):
- its title, its kinds and its rules;
- how to start it and how to simulate one year;
- how to save and restore it, and how to draw it.

The build finds the folder by itself and puts it on the page. [`good-vs-evil/web.ts`](good-vs-evil/web.ts) is the example, and
`site/grid.ts` draws any world made of plots.

A simulation that isn't a map brings its own page instead (`Page` in `site/types.ts`); [`talent-vs-luck/web.ts`](talent-vs-luck/web.ts) is the example.
