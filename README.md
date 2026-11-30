# survival-game-castaway

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/qiu1213888/survival-game-castaway/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/qiu1213888/survival-game-castaway/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Castaway 荒岛余生 — a 2D canvas survival game: shipwrecked on a procedural island, gather wood, stone, berries and fiber, build a campfire and a shelter, and survive three days and nights while wolves hunt in the dark. No build step, no network requests, plain Canvas 2D.

## Run it

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080 in a desktop browser
```

## How to play

- Move with WASD or arrow keys; click or press E to interact with the nearest tree, rock or berry bush.
- Chop trees for wood, mine rocks for stone, pick berries for food, gather fiber from bushes.
- Press B to open crafting: campfire (wood + stone, light that repels wolves), shelter (wood, restores health), torch and spear.
- Hotbar 1–4: select axe, torch, spear, or berries to eat. Hunger drains over time; health drops when starving or attacked.
- Survive 3 days to win. Wolves spawn at night — stay near the campfire light.

## Layout

- `game/index.html` + `game/src/*.js` — the game (config, world, render, input, entities, shots, main)
- `screenshots/` — real renders of the game (first by name is the cover)
- `main.ts` — the make.fun entry program (Node 22, stdlib only), copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=mp4enkb5&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
