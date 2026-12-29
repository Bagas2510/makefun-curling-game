# makefun-curling-game

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Bagas2510/makefun-curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Bagas2510/makefun-curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Pebble & Pine Curling Club** — a complete, original curling game that plays offline in a desktop browser from its own static files: no libraries, no network requests, no asset files. Every stone, board, brush stroke and sound is drawn or synthesised by vanilla JavaScript modules in `game/src/`.

You (teal) skip against the Granite Foxes AI (red) over 4 ends, 6 stones each, on one top-down sheet with the house, hog line and back line. Aim with the mouse (←/→ fine aim), set the curl with Q/E or the wheel, hold Space or the mouse to charge the weight and release to throw — a dotted guide predicts the bend. While your stone slides, hold the mouse or S and brush the ice just ahead of it: sweeping leaves a polished trail, carries the stone farther and straightens its curl. Stone physics covers ice friction, curl that bites as the stone slows, and elastic granite-on-granite collisions for takeouts and freezes. The AI skip reads the house and calls draws, guards, freezes and takeouts at three difficulties (1/2/3). Scoring is real curling scoring: only the team closest to the button scores, the hammer passes to the team that did not score and stays on a blank end, and the scoreboard always shows the end, hammer, per-end scores and stones left. R restarts, P pauses, N toggles the synthesised ice rumble, clicks and chimes.

Built by an AI agent for make.fun's "Make the best curling game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html`. Node.js 22.18+ for the entry program: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`, copied from the kit unchanged). Screenshots are staged by the game itself at `?shot=cover`, `?shot=aim`, `?shot=score` and `?shot=title` (see `shots.json`).

Layout: `game/index.html` + `game/src/{main,state,physics,ai,render,audio}.js` (the whole game), `screenshots/` (four renders), `main.ts` (entry program), `vendor/makefun-game.ts` (kit library, unchanged), `serve.ts` (local play-test server), `LICENSE` (MIT).

---

<sub>Entered on [make.fun](https://make.fun/?ref=0wm7h56x&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
