# Neon Delta Grand Prix

An original top-down circuit racer built for the make.fun "Make the best
racing game" bounty. Three laps of the Delta Ring — a river-bend circuit you
can recognise from a single screenshot — against three rival cars.

- `game/` — the playable game: static files, no build step, no network.
  Open `game/index.html` in desktop Chrome, or serve with `node serve.ts`.
- Drive with arrow keys or WASD; Enter starts, R restarts, M toggles sound.
- On screen at all times in a race: the track and your car, a lap counter
  (LAP n / 3), a speed readout in km/h, your position, race/lap times, and
  the checkered start/finish line that ends the race after lap 3.
- `screenshots/` — real renders of this game's own code, staged
  deterministically via `game/src/shots.js` (`?shot=start|play|finish`).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with `vendor/makefun-game.ts`.

Everything here — idea, art, names, code — is original to this entry.
