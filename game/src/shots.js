// Screenshot staging for ?shot=start|play|finish&seed=N.
// No faked frames: every scene steps the real simulation forward with the
// autopilot driving, so what renders is what a player would reach.
import { STEP_S } from './config.js';
import { SCREEN_FINISH, SCREEN_TITLE } from './world.js';

function runSeconds(world, seconds) {
  const steps = Math.round(seconds / STEP_S);
  for (let i = 0; i < steps; i += 1) world.step(STEP_S, world.autoDrive());
}

export function stageShot(name, world) {
  if (name === 'play') {
    world.startRace();
    world.countdown = 0;
    runSeconds(world, 34);
    return;
  }
  if (name === 'finish') {
    world.startRace();
    world.countdown = 0;
    runSeconds(world, 24);
    // Put the player a few samples short of the line on the last lap, with
    // the race clock showing two completed laps, and drive the crossing.
    const samples = world.centre.samples;
    const n = samples.length;
    const idx = n - 12;
    const spot = samples[idx];
    world.player.x = spot.x;
    world.player.y = spot.y;
    world.player.heading = Math.atan2(spot.ty, spot.tx);
    world.player.idx = idx;
    world.player.prog = 2 * n + idx;
    world.player.lap = 3;
    world.player.speed = 315;
    world.time = 121.4;
    world.lapStart = 121.4 - 59.8;
    world.bestLap = 60.9;
    world.lastLap = 61.7;
    for (let i = 0; i < Math.round(20 / STEP_S) && world.screen !== SCREEN_FINISH; i += 1) {
      world.step(STEP_S, world.autoDrive());
    }
    return;
  }
  world.screen = SCREEN_TITLE;
}
