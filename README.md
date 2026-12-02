# Neon Delta Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/benniklaus878-glitch/neon-delta-grand-prix/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/benniklaus878-glitch/neon-delta-grand-prix/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A top-down circuit racer written for the make.fun "Make the best racing
game" bounty. You drive the cyan car: three laps of the Delta Ring against
three rivals, with a lap counter, position, race clock and a km/h speed
readout on screen the whole race, and a checkered start/finish line that
decides it.

## Play it

- `game/` holds the whole game as static files — no build step, no network.
  Open `game/index.html` in desktop Chrome, or run `node serve.ts` and visit
  http://localhost:8080.
- Arrow keys or WASD drive. Enter starts the race, R restarts, M mutes the
  engine note. The grass is slow: the fast line is the black line.

## How it is put together

- `game/src/world.js` — the simulation: a Catmull-Rom centreline, fixed-step
  car physics, progress-based lap counting and timing. No DOM in here.
- `game/src/render.js` — canvas drawing: stroked asphalt with kerbs and a
  checkered line, the cars, and the HUD and title/finish screens.
- `game/src/shots.js` — stages the screenshots by driving the real
  simulation with the autopilot (`?shot=start|play|finish&seed=1`).
- `screenshots/` — those staged renders, 1280x720.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.

The idea, art, names and code are all original to this entry.
