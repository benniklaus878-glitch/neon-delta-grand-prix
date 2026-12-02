// Staged screenshot scenes behind ?shot=start|play|finish&seed=N.
// Each scene runs the real fixed-step simulation forward: start shows the title
// over the grid; play runs ~38 s of autopilot racing; finish places the player
// on the last lap near the line and lets the autopilot cross it for real.
import { STEP, TOTAL_LAPS } from './config.js';
import { SCREEN_FINISH, SCREEN_RACE } from './world.js';

export function stageShot(name, world) {
  if (name === 'play') {
    world.startRace(); world.countdown = 0;
    for (let i = 0; i < 38 / STEP; i += 1) world.step(STEP, world.playerAuto());
    return;
  }
  if (name === 'finish') {
    world.startRace(); world.countdown = 0;
    // Run most of a race, then put the player on the final lap just before the
    // line with a genuine checkpoint pass, and drive the crossing for real.
    for (let i = 0; i < 30 / STEP; i += 1) world.step(STEP, world.playerAuto());
    const s = world.centre.samples; const n = s.length;
    const mid = s[Math.floor(n * 0.5)];
    world.player.x = mid.x; world.player.y = mid.y; world.player.near = Math.floor(n * 0.5);
    world.step(STEP, world.playerAuto());
    const near = s[Math.floor(n * 0.93)];
    world.player.x = near.x; world.player.y = near.y;
    world.player.angle = Math.atan2(near.ty, near.tx);
    world.player.near = Math.floor(n * 0.93); world.player.lastNear = Math.floor(n * 0.93);
    world.player.checkpoint = true;
    world.player.lap = TOTAL_LAPS; world.player.speed = 330;
    world.player.lastCross = 0;
    // Present a coherent race clock: two ~63 s laps already done.
    world.time = 126.8; world.lapStart = 126.8 - 61.5; world.bestLap = 62.7; world.lastLap = 63.9;
    for (let i = 0; i < 40 / STEP && world.screen !== SCREEN_FINISH; i += 1) {
      world.step(STEP, world.playerAuto());
    }
    return;
  }
  // start: title screen over the staged grid (default).
  world.screen = 'title';
}
export { SCREEN_RACE };
